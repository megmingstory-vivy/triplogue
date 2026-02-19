import traceback
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from supabase import Client

from app.dep.auth import get_current_user
from app.services.trip_service import generate_from_trip_data

router = APIRouter(prefix="/api/trips", tags=["Trips"])

# ----------------------------
# Supabase injection (main.py から注入)
# ----------------------------
_sb: Client | None = None


def set_supabase_client(sb: Client):
    """
    main.py から呼ばれる:
      trips.set_supabase_client(sb)
    """
    global _sb
    _sb = sb


def get_sb() -> Client:
    """
    FastAPI Depends 用:
      sb: Client = Depends(get_sb)
    """
    if _sb is None:
        raise RuntimeError(
            "Supabase client is not set. Call set_supabase_client(sb) in main.py before include_router."
        )
    return _sb


def _current_user_id(user) -> str:
    # get_current_user が返す型に合わせて調整
    # よくあるのは user.id / user["id"]
    return user.id if hasattr(user, "id") else user["id"]


# ----------------------------
# Utils
# ----------------------------


@router.get("/ping")
def ping():
    """サーバーが生きてるか確認用"""
    return {"ok": True}


@router.get("/test")
def test_supabase_connection(
    current_user=Depends(get_current_user),
    sb: Client = Depends(get_sb),
):
    """
    Supabase接続ができているかを軽く確認するテスト用API。
    - 認証が通るか（get_current_user）
    - DBにクエリが通るか（get_sb）
    """
    try:
        res = sb.table("trips").select("id,user_id").limit(1).execute()
    except Exception:
        raise HTTPException(status_code=500, detail="Supabase query failed")

    rows = getattr(res, "data", None) or []
    return {
        "ok": True,
        "user": {
            "id": current_user.get("id"),
            "email": current_user.get("email"),
        },
        "rows_count": len(rows),
        "sample": rows[0] if len(rows) > 0 else None,
    }


def _now_iso() -> str:
    """今の時間をISO形式で返す（UTC）"""
    return datetime.now(timezone.utc).isoformat()


def parse_iso(s):
    """ISO文字列をdatetimeにする（失敗したらNone）"""
    if not s:
        return None
    try:
        return datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    except ValueError:
        return None


# ----------------------------
# Subscription / Access Control
# ----------------------------


def subscription_is_active(sb: Client, user_id: str) -> bool:
    now_iso = _now_iso()
    res = (
        sb.table("subscriptions")
        .select("id")
        .eq("user_id", user_id)
        .in_("status", ["active", "trialing"])
        .gt("current_period_end", now_iso)
        .limit(1)
        .execute()
    )
    return len(getattr(res, "data", None) or []) > 0


def ensure_access_and_maybe_stamp(sb: Client, user_id: str, trip: dict):
    """
    許可条件:
      - trip.is_free_readable == True
      - または subscription 有効

    無料枠:
      - 実行時に先着2件だけ trips.is_free_readable=true を刻印
    """
    # 1) 既に無料解放されているならOK
    if trip.get("is_free_readable") is True:
        return True, trip

    # 2) サブスク有効ならOK
    if subscription_is_active(sb, user_id):
        return True, trip

    # 3) まだ無料枠が残ってるかカウント
    count_res = (
        sb.table("trips")
        .select("id", count="exact")
        .eq("user_id", user_id)
        .eq("is_free_readable", True)
        .execute()
    )
    free_count = getattr(count_res, "count", 0) or 0

    if free_count < 2:
        sb.table("trips").update({"is_free_readable": True}).eq("id", trip["id"]).eq(
            "user_id", user_id
        ).execute()

        # 取り直し（確実に dict を得る）
        refetch = (
            sb.table("trips")
            .select(
                "id,user_id,status,title,generated_text,generated_at,last_material_at,is_free_readable"
            )
            .eq("id", trip["id"])
            .maybe_single()
            .execute()
        )
        trip2 = getattr(refetch, "data", None) or trip
        return True, trip2

    # 4) 無料枠もなく、サブスクもない
    return False, trip


# ----------------------------
# Read
# ----------------------------


@router.get("/{trip_id}/read")
def read_trip(
    trip_id: str,
    current_user=Depends(get_current_user),
    sb: Client = Depends(get_sb),
):
    # 0) current_user の型差を吸収して user_id を統一
    user_id = _current_user_id(current_user)
    if not user_id:
        raise HTTPException(status_code=401, detail="Unauthorized")

    # 1) trip取得
    try:
        res = (
            sb.table("trips")
            .select(
                "id,user_id,status,title,generated_text,generated_at,"
                "last_material_at,is_free_readable"
            )
            .eq("id", trip_id)
            .maybe_single()
            .execute()
        )
    except Exception:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail="Failed to fetch trip")

    trip = getattr(res, "data", None)
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    # 2) ownerチェック（generate/regenerate と同じ）
    if trip.get("user_id") != user_id:
        raise HTTPException(status_code=403, detail="Forbidden")

    # 3) 課金チェック + 無料枠刻印（generate/regenerate と同じ）
    try:
        allowed, trip = ensure_access_and_maybe_stamp(sb, user_id, trip)
    except Exception:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail="Failed to evaluate access control")

    # 4) stale判定（素材更新が生成後に入ってたら True）
    g = parse_iso(trip.get("generated_at"))
    m = parse_iso(trip.get("last_material_at"))
    has_updates_since_generated = bool(g and m and m > g)

    # 5) read は「見れるかどうか」を返すだけ。ロック中は 200 で返す（現状踏襲）
    if not allowed:
        return {
            "trip_id": trip.get("id"),
            "status": trip.get("status"),
            "title": trip.get("title"),
            "is_locked": True,
            "text": "",
            "has_updates_since_generated": has_updates_since_generated,
            "lock_reason": "subscription_required",
        }

    # 6) ロック解除
    return {
        "trip_id": trip.get("id"),
        "status": trip.get("status"),
        "title": trip.get("title"),
        "is_locked": False,
        "text": trip.get("generated_text") or "",
        "generated_at": trip.get("generated_at"),
        "has_updates_since_generated": has_updates_since_generated,
    }


# ----------------------------
# Generate
# ----------------------------


@router.post("/{trip_id}/generate")
def generate_trip(
    trip_id: str,
    current_user=Depends(get_current_user),
    sb: Client = Depends(get_sb),
):
    user_id = (
        current_user.get("id") if isinstance(current_user, dict) else current_user.id
    )

    # 1) trip取得
    try:
        res = (
            sb.table("trips")
            .select(
                "id,user_id,status,title,generated_text,generated_at,last_material_at,is_free_readable"
            )
            .eq("id", trip_id)
            .maybe_single()
            .execute()
        )
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to fetch trip")

    trip = getattr(res, "data", None)
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    # 2) ownerチェック
    if trip.get("user_id") != current_user.get("id"):
        raise HTTPException(status_code=403, detail="Forbidden")

    # 3) 課金チェック + 無料枠刻印
    try:
        allowed, trip = ensure_access_and_maybe_stamp(sb, current_user["id"], trip)
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to evaluate access control")

    if not allowed:
        raise HTTPException(status_code=402, detail="Subscription required")

    # 4) MVP: archivedのみ
    if trip.get("status") != "archived":
        raise HTTPException(
            status_code=409, detail="Trip must be archived to generate (MVP policy)"
        )

    # 5) pins取得
    try:
        pins_res = (
            sb.table("pins")
            .select("day_index,time_bucket,one_liner")
            .eq("trip_id", trip_id)
            .order("day_index", desc=False)
            .order("time_bucket", desc=False)
            .execute()
        )
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to fetch pins")

    pins = getattr(pins_res, "data", None) or []
    generated_text = generate_from_trip_data(trip, pins)
    # 下記、上記へ差しかえ2/18さいとみ
    # generated_text = f"Dummy summary for trip {trip_id} ({len(pins)} pins)"
    generated_at = _now_iso()

    # 6) 保存
    import traceback

    try:
        sb.table("trips").update(
            {"generated_text": generated_text, "generated_at": generated_at}
        ).eq("id", trip_id).eq("user_id", user_id).execute()
    except Exception:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail="Failed to save generated text")

    return {
        "trip_id": trip_id,
        "generated_at": generated_at,
        "generated_text": generated_text,
    }
    # 下記、上記へ差し替え2/18さいとみ
    # try:
    #     upd = (
    #         sb.table("trips")
    #         .update({"generated_text": generated_text, "generated_at": generated_at})
    #         .eq("id", trip_id)
    #         .eq("user_id", current_user["id"])
    #         .select("id,generated_text,generated_at")
    #         .maybe_single()
    #         .execute()
    #     )
    # except Exception:
    #     raise HTTPException(status_code=500, detail="Failed to save generated text")

    # saved = getattr(upd, "data", None) or {}
    # return {
    #     "trip_id": saved.get("id") or trip_id,
    #     "generated_at": saved.get("generated_at") or generated_at,
    #     "generated_text": saved.get("generated_text") or generated_text,
    # }


# ----------------------------
# Regenerate
# ----------------------------


@router.post("/{trip_id}/regenerate")
def regenerate_trip(
    trip_id: str,
    current_user=Depends(get_current_user),
    sb: Client = Depends(get_sb),
):
    # current_user の型差を吸収して user_id を統一
    user_id = (
        current_user.get("id")
        if isinstance(current_user, dict)
        else getattr(current_user, "id", None)
    )
    if not user_id:
        raise HTTPException(status_code=401, detail="Unauthorized")

    # 1) trip取得
    try:
        res = (
            sb.table("trips")
            .select(
                "id,user_id,status,title,generated_text,generated_at,last_material_at,is_free_readable"
            )
            .eq("id", trip_id)
            .maybe_single()
            .execute()
        )
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to fetch trip")

    trip = getattr(res, "data", None)
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    # 2) ownerチェック
    if trip.get("user_id") != user_id:
        raise HTTPException(status_code=403, detail="Forbidden")

    # 3) 課金チェック + 無料枠刻印
    # try:
    #     allowed, trip = ensure_access_and_maybe_stamp(sb, user_id, trip)
    # except Exception:
    #     raise HTTPException(status_code=500, detail="Failed to evaluate access control")
    try:
        allowed, trip = ensure_access_and_maybe_stamp(sb, user_id, trip)
    except Exception:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail="Failed to evaluate access control")

    if not allowed:
        raise HTTPException(status_code=402, detail="Subscription required")

    # 4) MVP: archivedのみ
    if trip.get("status") != "archived":
        raise HTTPException(
            status_code=409, detail="Trip must be archived to regenerate (MVP policy)"
        )

    # 5) pins取得
    try:
        pins_res = (
            sb.table("pins")
            # 生成側が必要なものだけ + 並び順用カラム
            .select(
                "order_index,occurred_at,created_at,day_index,time_bucket,one_liner"
            )
            .eq("trip_id", trip_id)
            # 仕様: order_index優先 → occurred_at → created_at
            .order("order_index", desc=False, nullsfirst=False)
            .order("occurred_at", desc=False, nullsfirst=False)
            .order("created_at", desc=False, nullsfirst=False)
            .execute()
        )
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to fetch pins")

    pins = getattr(pins_res, "data", None) or []
    generated_text = generate_from_trip_data(trip, pins)
    generated_at = _now_iso()

    # 6) 保存
    try:
        upd = (
            sb.table("trips")
            .update({"generated_text": generated_text, "generated_at": generated_at})
            .eq("id", trip_id)
            .execute()
        )

        if not upd.data:
            raise HTTPException(status_code=500, detail="Update failed")

    except Exception:
        raise HTTPException(status_code=500, detail="Failed to save generated text")

    return {
        "trip_id": trip_id,
        "generated_at": generated_at,
        "generated_text": generated_text,
    }
    # 下記、上記へ差し替え2/18さいとみ(saved =は削除)
    # saved = getattr(upd, "data", None) or {}
    # return {
    #     "trip_id": saved.get("id") or trip_id,
    #     "generated_at": saved.get("generated_at") or generated_at,
    #     "generated_text": saved.get("generated_text") or generated_text,
    # }
