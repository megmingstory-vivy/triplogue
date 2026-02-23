# ==================================
# POST/GET用（サービスロールsb注入版）
# ==================================
# pins router に “Supabase接続 + 本物のINSERT/SELECT” を入れた形
# ※ sb は main.py などで create_client(SERVICE_ROLE) を作って注入する

import os
from datetime import datetime, timezone
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException
from fastapi.encoders import jsonable_encoder

# 2/16追記
from pydantic import BaseModel, Field

from app.dep.auth import get_current_user

# =========================================
# Router設定
# =========================================
router = APIRouter(prefix="/api/trips/{trip_id}/pins", tags=["pins"])

# =========================================
# Supabase client 注入
# =========================================
_sb = None


def set_supabase_client(sb):
    global _sb
    _sb = sb


def _require_sb():
    if _sb is None:
        raise RuntimeError(
            "Supabase client is not set. Call set_supabase_client(sb) in main.py"
        )
    return _sb


# =========================================
# Supabase接続情報（環境変数）
# =========================================
SUPABASE_URL = os.environ.get("SUPABASE_URL")
if not SUPABASE_URL:
    raise RuntimeError("SUPABASE_URL is not set in environment")


# =========================================================
# 追加: Public URL組み立て（GET/POSTでも photo_url_w1200 を返すため）
# =========================================================
PHOTOS_PUBLIC_BASE = f"{SUPABASE_URL.rstrip('/')}/storage/v1/object/public/photos"


def build_photo_url(key: Optional[str]) -> Optional[str]:  # 追加
    if not key:
        return None
    return f"{PHOTOS_PUBLIC_BASE}/{key.lstrip('/')}"


# =========================================
# Request Model
# =========================================
class PinCreate(BaseModel):
    one_liner: Optional[str] = None  # null可
    occurred_at: Optional[datetime] = None
    lat: Optional[float] = None
    lng: Optional[float] = None
    photo_url: Optional[str] = None
    location_name: Optional[str] = Field(default=None, max_length=200)
    # 追加: 場所名（nullable + バリデーション）


# =========================================
# Utility関数
# =========================================
def _parse_ts(v: Any) -> Optional[datetime]:
    """Supabaseから返るISO文字列をdatetimeに変換"""
    if v is None:
        return None
    if isinstance(v, datetime):
        return v
    try:
        s = str(v)
        if " " in s and "T" not in s:
            s = s.replace(" ", "T")
        return datetime.fromisoformat(s)
    except Exception:
        return None


def _time_bucket(dt: datetime) -> str:
    """時間帯分類"""
    h = dt.hour
    if 5 <= h < 11:
        return "morning"
    if 11 <= h < 17:
        return "afternoon"
    if 17 <= h < 22:
        return "evening"
    return "night"


def _current_user_id(user: dict | str) -> str:
    """get_current_user の戻りが dict / str 揺れても吸収"""
    if isinstance(user, dict):
        uid = user.get("id")
    else:
        uid = user
    if not isinstance(uid, str) or not uid:
        raise HTTPException(status_code=401, detail="Invalid user")
    return uid


def _calc_day_index(sb, trip_id: str, occurred_at: datetime) -> int:
    """
    trip内の最小occurred_atをday1として差分日数+1
    occurred_atがあるpinのみを基準にする
    """
    res = (
        sb.table("pins")
        .select("occurred_at")
        .eq("trip_id", trip_id)
        .not_.is_("occurred_at", "null")
        .order("occurred_at", desc=False)
        .limit(1)
        .execute()
    )
    data = res.data or []
    min_dt = _parse_ts(data[0]["occurred_at"]) if data else None

    if min_dt is None:
        min_dt = occurred_at

    return (occurred_at.date() - min_dt.date()).days + 1


def _next_order_index(sb, trip_id: str) -> int:
    """
    現在の最大order_index + 1 を返す
    order_index が NULL の行は除外して最大を取る
    pinがまだ無い場合は0
    """
    res = (
        sb.table("pins")
        .select("order_index")
        .eq("trip_id", trip_id)
        .not_.is_("order_index", "null")
        .order("order_index", desc=True)
        .limit(1)
        .execute()
    )

    data = res.data or []
    if not data or data[0].get("order_index") is None:
        return 0

    return int(data[0]["order_index"]) + 1


# =========================================
# POST /api/trips/{trip_id}/pins
# =========================================
@router.post("")
async def create_pin(
    trip_id: str,
    body: PinCreate,
    user: dict | str = Depends(get_current_user),
):
    sb = _require_sb()
    user_id = _current_user_id(user)

    # 0) trip所有チェック（サービスロールなので必須）
    trip = (
        sb.table("trips")
        .select("id")
        .eq("id", trip_id)
        .eq("user_id", user_id)
        .limit(1)
        .execute()
    )
    if not trip.data:
        raise HTTPException(status_code=403, detail="Forbidden")

    # 1) day_index / time_bucket（occurred_atがあるときだけ）
    day_index = None
    time_bucket = None
    occurred_iso = None

    if body.occurred_at is not None:
        if body.occurred_at.tzinfo is None:
            body_occurred = body.occurred_at.replace(tzinfo=timezone.utc)
        else:
            body_occurred = body.occurred_at

        day_index = _calc_day_index(sb, trip_id, body_occurred)
        time_bucket = _time_bucket(body_occurred)
        occurred_iso = body_occurred.isoformat()

    # 2) 新規ピンは末尾に追加するため order_index を採番
    order_index = _next_order_index(sb, trip_id)

    # 3) INSERT payload
    one_liner = (body.one_liner or "").strip() or None

    payload = {
        "trip_id": trip_id,
        "one_liner": one_liner,
        "photo_url": body.photo_url,
        # 追加: location_name を保存
        "location_name": body.location_name,  # 追加
        "occurred_at": occurred_iso,
        "lat": body.lat,
        "lng": body.lng,
        "order_index": order_index,
        "day_index": day_index,
        "time_bucket": time_bucket,
    }

    ins = sb.table("pins").insert(payload).execute()
    if ins.data:
        row = ins.data[0]

        # 追加: photo_url_w1200 を返す（keyがある時だけURLが入る）
        row["photo_url_w1200"] = build_photo_url(row.get("photo_key_w1200"))  # 追加

        return jsonable_encoder(row)

    raise HTTPException(status_code=400, detail="Insert failed")


# =========================================
# GET /api/trips/{trip_id}/pins
# =========================================
@router.get("")
async def list_pins(
    trip_id: str,
    user: dict | str = Depends(get_current_user),
):
    sb = _require_sb()
    user_id = _current_user_id(user)

    # trip所有チェック：サービスロールなので必須
    trip = (
        sb.table("trips")
        .select("id")
        .eq("id", trip_id)
        .eq("user_id", user_id)
        .limit(1)
        .execute()
    )
    if not trip.data:
        raise HTTPException(status_code=403, detail="Forbidden")

    res = (
        sb.table("pins")
        .select("*")
        .eq("trip_id", trip_id)
        .order("order_index", desc=False)
        .order("occurred_at", desc=False)
        .order("created_at", desc=False)
        .execute()
    )

    rows = res.data or []

    for row in rows:
        row["photo_url_w1200"] = build_photo_url(row.get("photo_key_w1200"))

    return jsonable_encoder(rows)
