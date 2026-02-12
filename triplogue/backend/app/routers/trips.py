# backend/app/routers/trips.py

from typing import Optional, List

from fastapi import APIRouter, HTTPException, Header, Depends
from pydantic import BaseModel, Field
from supabase import create_client
import os

# ===== Supabase client（service role）=====
sb = create_client(
    os.environ["SUPABASE_URL"],
    os.environ["SUPABASE_SERVICE_ROLE_KEY"],
)

router = APIRouter(prefix="/api", tags=["Trips"])


# ===== 認証（暫定：main.pyと同じロジックをここに持つ） =====
def get_user_id_from_bearer(authorization: str | None) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing Bearer token")

    token = authorization.removeprefix("Bearer ").strip()

    try:
        user = sb.auth.get_user(token).user
        if not user or not user.id:
            raise HTTPException(status_code=401, detail="Invalid token")
        return user.id
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid token")


def current_user_id(
    authorization: str | None = Header(default=None, alias="Authorization")
) -> str:
    return get_user_id_from_bearer(authorization)


# ===== Pydantic models =====
class TripCard(BaseModel):
    id: str
    status: str
    title: Optional[str] = None
    generated_at: Optional[str] = None
    has_generated_text: bool
    has_updates_since_generated: bool
    badge: Optional[str] = None
    cta: Optional[str] = None
    is_locked: bool


class TripsListResponse(BaseModel):
    trips: List[TripCard]


class TripDetail(BaseModel):
    id: str
    status: str
    title: Optional[str] = None
    generated_at: Optional[str] = None
    has_generated_text: bool
    has_updates_since_generated: bool


class TripDetailResponse(BaseModel):
    trip: TripDetail


class TripPatchRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)


class TripPatchResponse(BaseModel):
    trip: TripDetail


class ArchiveResponse(BaseModel):
    trip: TripDetail


# ===== ヘルパー =====
def subscription_is_active(user_id: str) -> bool:
    return False


def compute_cta(status: str, has_generated_text: bool, has_updates: bool) -> Optional[str]:
    if status == "active":
        return "記録する"
    if status == "archived" and not has_generated_text:
        return "まとめる"
    if status == "archived" and has_generated_text and has_updates:
        return "更新する"
    if status == "archived" and has_generated_text and not has_updates:
        return "読む"
    return None


def has_updates_since_generated(generated_at: Optional[str], last_material_at: Optional[str]) -> bool:
    if not generated_at or not last_material_at:
        return False
    return last_material_at > generated_at


def fetch_trip_owned(trip_id: str, user_id: str):
    res = (
        sb.table("trips")
        .select("id,user_id,status,title,generated_text,generated_at,last_material_at,is_free_readable")
        .eq("id", trip_id)
        .limit(1)
        .execute()
    )
    row = (res.data or [None])[0]
    if not row:
        raise HTTPException(status_code=404, detail="Trip not found")
    if row["user_id"] != user_id:
        raise HTTPException(status_code=403, detail="Forbidden")
    return row


# ===== GET /api/trips =====
@router.get("/trips", response_model=TripsListResponse)
def list_trips(user_id: str = Depends(current_user_id)):
    sub_active = subscription_is_active(user_id)

    res = (
        sb.table("trips")
        .select("id,status,title,generated_text,generated_at,last_material_at,is_free_readable")
        .eq("user_id", user_id)
        .execute()
    )
    rows = res.data or []

    trips: List[TripCard] = []
    for r in rows:
        has_generated_text = r.get("generated_text") is not None
        generated_at = r.get("generated_at")
        last_material_at = r.get("last_material_at")
        has_updates = has_updates_since_generated(generated_at, last_material_at)

        cta = compute_cta(r["status"], has_generated_text, has_updates)
        badge = "更新あり" if (r["status"] == "archived" and has_generated_text and has_updates) else None
        is_locked = not (r.get("is_free_readable", False) or sub_active)

        trips.append(
            TripCard(
                id=r["id"],
                status=r["status"],
                title=r.get("title"),
                generated_at=generated_at,
                has_generated_text=has_generated_text,
                has_updates_since_generated=has_updates,
                badge=badge,
                cta=cta,
                is_locked=is_locked,
            )
        )

    return TripsListResponse(trips=trips)


# ===== GET /api/trips/{trip_id} =====
@router.get("/trips/{trip_id}", response_model=TripDetailResponse)
def get_trip(trip_id: str, user_id: str = Depends(current_user_id)):
    r = fetch_trip_owned(trip_id, user_id)

    has_generated_text = r.get("generated_text") is not None
    generated_at = r.get("generated_at")
    last_material_at = r.get("last_material_at")
    has_updates = has_updates_since_generated(generated_at, last_material_at)

    return TripDetailResponse(
        trip=TripDetail(
            id=r["id"],
            status=r["status"],
            title=r.get("title"),
            generated_at=generated_at,
            has_generated_text=has_generated_text,
            has_updates_since_generated=has_updates,
        )
    )


# ===== PATCH /api/trips/{trip_id} =====
@router.patch("/trips/{trip_id}", response_model=TripPatchResponse)
def patch_trip(trip_id: str, body: TripPatchRequest, user_id: str = Depends(current_user_id)):
    _ = fetch_trip_owned(trip_id, user_id)

    if body.title is None:
        raise HTTPException(status_code=400, detail="Nothing to update")

    upd = sb.table("trips").update({"title": body.title}).eq("id", trip_id).execute()
    if not upd.data:
        raise HTTPException(status_code=500, detail="Update failed")

    r = fetch_trip_owned(trip_id, user_id)
    has_generated_text = r.get("generated_text") is not None
    generated_at = r.get("generated_at")
    last_material_at = r.get("last_material_at")
    has_updates = has_updates_since_generated(generated_at, last_material_at)

    return TripPatchResponse(
        trip=TripDetail(
            id=r["id"],
            status=r["status"],
            title=r.get("title"),
            generated_at=generated_at,
            has_generated_text=has_generated_text,
            has_updates_since_generated=has_updates,
        )
    )


# ===== POST /api/trips/{trip_id}/archive =====
@router.post("/trips/{trip_id}/archive", response_model=ArchiveResponse)
def archive_trip(trip_id: str, user_id: str = Depends(current_user_id)):
    r0 = fetch_trip_owned(trip_id, user_id)

    if r0["status"] != "archived":
        upd = sb.table("trips").update({"status": "archived"}).eq("id", trip_id).execute()
        if not upd.data:
            raise HTTPException(status_code=500, detail="Archive failed")

    r = fetch_trip_owned(trip_id, user_id)
    has_generated_text = r.get("generated_text") is not None
    generated_at = r.get("generated_at")
    last_material_at = r.get("last_material_at")
    has_updates = has_updates_since_generated(generated_at, last_material_at)

    return ArchiveResponse(
        trip=TripDetail(
            id=r["id"],
            status=r["status"],
            title=r.get("title"),
            generated_at=generated_at,
            has_generated_text=has_generated_text,
            has_updates_since_generated=has_updates,
        )
    )
