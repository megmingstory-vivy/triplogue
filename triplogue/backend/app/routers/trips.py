import base64
import json
import os
from datetime import datetime
from typing import List, Optional
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api", tags=["Trips"])

# main.py から渡される Supabase client を保持する
_sb = None


def set_supabase_client(sb):
    global _sb
    _sb = sb


def _require_sb():
    if _sb is None:
        raise RuntimeError(
            "Supabase client is not set. Call trips.set_supabase_client(sb) in main.py"
        )
    return _sb


def _jwt_payload(token: str) -> dict:
    try:
        payload_b64 = token.split(".")[1]
        pad = "=" * (-len(payload_b64) % 4)
        return json.loads(base64.urlsafe_b64decode(payload_b64 + pad))
    except Exception:
        return {}


# ===== 認証：Bearer JWT -> user_id（B方式のまま）=====
# ※チームのauth.pyに統一できたら、この関数を get_current_user に差し替えればOK
def get_user_id_from_bearer(authorization: str | None) -> str:
    print(
        "Authorization present:",
        bool(authorization),
        "head:",
        (authorization or "")[:30],
    )  # デバッグ
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing Bearer token")
    token = authorization.removeprefix("Bearer ").strip()

    sb = _require_sb()
    try:
        user = sb.auth.get_user(token).user
        if not user or not user.id:
            raise HTTPException(status_code=401, detail="Invalid token")
        return user.id
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid token")


def current_user_id(
    authorization: str | None = Header(default=None, alias="Authorization"),
) -> str:
    return get_user_id_from_bearer(authorization)


# ==== 2/22追記旅一覧サムネ用 ====
SUPABASE_URL = os.environ.get("SUPABASE_URL")
if not SUPABASE_URL:
    raise RuntimeError("SUPABASE_URL is not set in environment")

PHOTOS_PUBLIC_BASE = f"{SUPABASE_URL.rstrip('/')}/storage/v1/object/public/photos"


def build_photo_url(key: Optional[str]) -> Optional[str]:
    if not key:
        return None
    return f"{PHOTOS_PUBLIC_BASE}/{key.lstrip('/')}"


# ===== レスポンス用の型 =====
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
    # 追加: 旅一覧サムネ（w1200）
    thumbnail_url_w1200: Optional[str] = None
    created_at: Optional[datetime] = None


class TripsListResponse(BaseModel):
    trips: List[TripCard]


class TripDetail(BaseModel):
    id: str
    status: str
    title: Optional[str] = None
    generated_at: Optional[str] = None
    has_generated_text: bool
    has_updates_since_generated: bool
    thumbnail_url_w1200: Optional[str] = None


class TripCreateResponse(BaseModel):
    trip: TripDetail


class TripActiveResponse(BaseModel):
    trip: Optional[TripDetail]


class TripPatchRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)


class TripPatchResponse(BaseModel):
    trip: TripDetail


class TripDetailResponse(BaseModel):
    trip: TripDetail


class ArchiveResponse(BaseModel):
    trip: TripDetail


# ===== ヘルパー =====
def subscription_is_active(user_id: str) -> bool:
    # subscriptions運用が始まったら実装
    return False


def compute_cta(
    status: str, has_generated_text: bool, has_updates: bool
) -> Optional[str]:
    if status == "active":
        return "記録する"
    if status == "archived" and not has_generated_text:
        return "まとめる"
    if status == "archived" and has_generated_text and has_updates:
        return "更新する"
    if status == "archived" and has_generated_text and not has_updates:
        return "読む"
    return None


def has_updates_since_generated(
    generated_at: Optional[str], last_material_at: Optional[str]
) -> bool:
    if not generated_at or not last_material_at:
        return False
    return last_material_at > generated_at


def fetch_trip_owned(trip_id: str, user_id: str):
    sb = _require_sb()
    res = (
        sb.table("trips")
        .select("*")  # ←列指定selectが使えないSDK対策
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


# ----------------------------
# POST /api/trips（新しい旅をはじめる）
# activeがあればそれを返し、なければ新規作成
# ----------------------------
@router.post("/trips", response_model=TripCreateResponse)
def create_trip(user_id: str = Depends(current_user_id)):
    sb = _require_sb()

    # 1) 既存activeがあればそれを返す
    existing = (
        sb.table("trips")
        .select("*")  # ←列指定selectが使えないSDK対策
        .eq("user_id", user_id)
        .eq("status", "active")
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )
    row = (existing.data or [None])[0]
    if row:
        has_generated_text = row.get("generated_text") is not None
        generated_at = row.get("generated_at")
        last_material_at = row.get("last_material_at")
        has_updates = has_updates_since_generated(generated_at, last_material_at)

        return TripCreateResponse(
            trip=TripDetail(
                id=row["id"],
                status=row["status"],
                title=row.get("title"),
                generated_at=generated_at,
                has_generated_text=has_generated_text,
                has_updates_since_generated=has_updates,
            )
        )

    # 2) 無ければ新規作成
    now = datetime.now(ZoneInfo("Asia/Tokyo"))
    month_title = f"{now.year}年{now.month}月の旅"

    ins = (
        sb.table("trips")
        .insert(
            {
                "user_id": user_id,
                "status": "active",
                "title": month_title,
            }
        )
        .execute()
    )

    created = (ins.data or [None])[0]
    if not created:
        raise HTTPException(status_code=500, detail="Create trip failed")

    # insert結果に必要列が無い場合があるので、確実に取り直す
    trip_id = created["id"]

    fetched = sb.table("trips").select("*").eq("id", trip_id).limit(1).execute()

    r = (fetched.data or [None])[0]
    if not r:
        raise HTTPException(status_code=500, detail="Create trip failed (fetch)")

    has_generated_text = r.get("generated_text") is not None
    generated_at = r.get("generated_at")
    last_material_at = r.get("last_material_at")
    has_updates = has_updates_since_generated(generated_at, last_material_at)

    return TripCreateResponse(
        trip=TripDetail(
            id=r["id"],
            status=r["status"],
            title=r.get("title"),
            generated_at=generated_at,
            has_generated_text=has_generated_text,
            has_updates_since_generated=has_updates,
        )
    )


# ----------------------------
# GET /api/trips（一覧）
# ----------------------------
@router.get("/trips", response_model=TripsListResponse)
def list_trips(user_id: str = Depends(current_user_id)):
    sb = _require_sb()
    sub_active = subscription_is_active(user_id)

    res = (
        sb.table("trips")
        .select("*")  # ←列指定selectが使えないSDK対策
        .eq("user_id", user_id)
        .order("status", desc=False)  # active を上に
        .order("created_at", desc=True)  # 新しい旅を上に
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
        badge = (
            "更新あり"
            if (r["status"] == "archived" and has_generated_text and has_updates)
            else None
        )
        is_locked = not (r.get("is_free_readable", False) or sub_active)

        # 2/22追記--- サムネ取得（w1200） ---
        # 写真があるpinだけから、trip内の並び順ルールに沿って先頭1件を拾う
        thumb_res = (
            sb.table("pins")
            .select("photo_key_w1200, order_index, occurred_at, created_at")
            .eq("trip_id", r["id"])
            .not_.is_("photo_key_w1200", "null")
            .order("order_index", desc=False)
            .order("occurred_at", desc=False)
            .order("created_at", desc=False)
            .limit(1)
            .execute()
        )
        thumb_pin = (thumb_res.data or [None])[0]
        thumbnail_url_w1200 = (
            build_photo_url(thumb_pin.get("photo_key_w1200")) if thumb_pin else None
        )

        trips.append(
            TripCard(
                id=r["id"],
                status=r["status"],
                title=r.get("title"),
                created_at=r.get("created_at"),
                generated_at=generated_at,
                has_generated_text=has_generated_text,
                has_updates_since_generated=has_updates,
                badge=badge,
                cta=cta,
                is_locked=is_locked,
                thumbnail_url_w1200=thumbnail_url_w1200,  # 2/22追加
            )
        )

    return TripsListResponse(trips=trips)


# ----------------------------
# GET /api/trips/active（進行中の旅を取得）
# 進行中があれば返す / 無ければ trip=None を返す（作らない）
# ----------------------------
@router.get("/trips/active", response_model=TripActiveResponse)
def get_active_trip(
    user_id: str = Depends(current_user_id),
):  # 「誰の旅を探すか」を確定させてから処理する
    sb = _require_sb()  # Supabase接続

    # --- 進行中の旅を検索 ---#
    # ・user_id が一致
    # ・status = "active"
    # ・新しい順
    # ・1件だけ.   つまり「最新の進行中の旅を1つだけ探す」
    existing = (
        sb.table("trips")
        .select("*")
        .eq("user_id", user_id)
        .eq("status", "active")
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )
    # 旅が無い場合（新規作成はしない）
    row = (existing.data or [None])[0]
    if not row:
        return TripActiveResponse(trip=None)

    # --- 生成状態のチェック ---#
    has_generated_text = row.get("generated_text") is not None  # 生成済みかどうか
    generated_at = row.get("generated_at")  # いつ文章を生成したか
    last_material_at = row.get(
        "last_material_at"
    )  # 素材（pinや写真）が最後に更新された時間
    has_updates = has_updates_since_generated(
        generated_at, last_material_at
    )  # 生成後に素材が変わっていないか？

    # --- サムネ取得（w1200） ---
    thumb_res = (
        sb.table("pins")
        .select("photo_key_w1200, order_index, occurred_at, created_at")
        .eq("trip_id", row["id"])
        .not_.is_("photo_key_w1200", "null")
        .order("order_index", desc=False)
        .order("occurred_at", desc=False)
        .order("created_at", desc=False)
        .limit(1)
        .execute()
    )
    thumb_pin = (thumb_res.data or [None])[0]
    thumbnail_url_w1200 = (
        build_photo_url(thumb_pin.get("photo_key_w1200")) if thumb_pin else None
    )

    # --- レスポンス構築 ---#
    return TripActiveResponse(
        trip=TripDetail(
            id=row["id"],
            status=row["status"],
            title=row.get("title"),
            generated_at=generated_at,
            has_generated_text=has_generated_text,
            has_updates_since_generated=has_updates,
            thumbnail_url_w1200=thumbnail_url_w1200,
        )
    )


# ----------------------------
# GET /api/trips/{trip_id}（詳細）
# ----------------------------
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


# ----------------------------
# PATCH /api/trips/{trip_id}（title更新だけ）
# ----------------------------
@router.patch("/trips/{trip_id}", response_model=TripPatchResponse)
def patch_trip(
    trip_id: str, body: TripPatchRequest, user_id: str = Depends(current_user_id)
):
    sb = _require_sb()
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


# ----------------------------
# POST /api/trips/{trip_id}/archive（旅終了：archivedにする）
# ----------------------------
@router.post("/trips/{trip_id}/archive", response_model=ArchiveResponse)
def archive_trip(trip_id: str, user_id: str = Depends(current_user_id)):
    sb = _require_sb()
    r0 = fetch_trip_owned(trip_id, user_id)

    if r0["status"] != "archived":
        upd = (
            sb.table("trips").update({"status": "archived"}).eq("id", trip_id).execute()
        )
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
