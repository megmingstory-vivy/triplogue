# ==================================
# POST/GET用
# ===================================
# pins router に “Supabase接続 + 本物のINSERT” を入れた形

# ===== pins router（RLS ON対応・JWT付きSupabaseクライアント版） =====

import os
from datetime import datetime, timezone
from typing import Any, Optional

from fastapi import APIRouter, Header, HTTPException

# 2/16追記
from postgrest.exceptions import APIError
from pydantic import BaseModel, Field
from supabase import create_client

# =========================================
# Router設定
# =========================================
router = APIRouter(prefix="/api/trips/{trip_id}/pins", tags=["pins"])


# =========================================
# Supabase接続情報（環境変数）
# =========================================
SUPABASE_URL = os.environ.get("SUPABASE_URL")
SUPABASE_ANON_KEY = os.environ.get("SUPABASE_ANON_KEY")

if not SUPABASE_URL or not SUPABASE_ANON_KEY:
    raise RuntimeError("SUPABASE_URL / SUPABASE_ANON_KEY is not set in environment")


# =========================================================
# 追加: Public URL組み立て（GET/POSTでも photo_url_w1200 を返すため）
# =========================================================
PHOTOS_PUBLIC_BASE = f"{SUPABASE_URL}/storage/v1/object/public/photos"  # 追加


def build_photo_url(key: Optional[str]) -> Optional[str]:  # 追加
    if not key:
        return None
    return f"{PHOTOS_PUBLIC_BASE}/{key.lstrip('/')}"


# =========================================
# Request Model
# =========================================
class PinCreate(BaseModel):
    one_liner: str
    occurred_at: Optional[datetime] = None
    lat: Optional[float] = None
    lng: Optional[float] = None
    photo_url: Optional[str] = None

    # 追加: 場所名（nullable + バリデーション）
    location_name: Optional[str] = Field(default=None, max_length=200)  # 追加


# =========================================
# PATCH用の入力モデル（※このファイルでは使っていないなら削除してもOK）
# =========================================
class PinUpdate(BaseModel):
    one_liner: Optional[str] = Field(default=None, max_length=5000)
    photo_url: Optional[str] = None
    occurred_at: Optional[datetime] = None
    lat: Optional[float] = None
    lng: Optional[float] = None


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
        return datetime.fromisoformat(str(v))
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


def _extract_jwt(authorization: str | None) -> str:
    """
    AuthorizationヘッダーからBearerトークンを取り出す
    例: "Bearer xxxxx"
    """
    if not authorization:
        raise HTTPException(status_code=401, detail="Missing Authorization header")

    if not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=401,
            detail="Authorization header must start with 'Bearer '",
        )

    return authorization.removeprefix("Bearer ").strip()


def _supabase_with_jwt(jwt: str):
    """
    JWT付きSupabaseクライアントを作成
    → RLSが「authenticated」向けに設定されているため必須
    """
    sb = create_client(SUPABASE_URL, SUPABASE_ANON_KEY)

    # ★このバージョンのsupabase-pyは options(dict) を create_client に渡せないので
    # ★生成後にヘッダーを差し込む
    try:
        sb.postgrest.auth(jwt)  # postgrest に Authorization: Bearer <jwt> を付ける
    except Exception:
        # バージョン差で auth() が無い場合の保険（後でログ見て分岐する）
        pass

    return sb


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
    pinがまだ無い場合は0
    """
    res = (
        sb.table("pins")
        .select("order_index")
        .eq("trip_id", trip_id)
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
    authorization: str | None = Header(default=None),
):
    # -----------------------------
    # JWT取得（RLS通過のため必須）
    # -----------------------------
    jwt = _extract_jwt(authorization)
    sb = _supabase_with_jwt(jwt)

    # -----------------------------
    # day_index / time_bucket 自動算出
    # occurred_at がある場合のみ計算
    # -----------------------------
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

    # -----------------------------
    # INSERT payload
    # -----------------------------
    payload = {
        "trip_id": trip_id,
        "one_liner": body.one_liner,
        "photo_url": body.photo_url,
        # 追加: location_name を保存
        "location_name": body.location_name,  # 追加
        "occurred_at": occurred_iso,
        "lat": body.lat,
        "lng": body.lng,
        # "order_index": order_index,←手動で触ったピンだけ付与するからここでは削除
        "day_index": day_index,
        "time_bucket": time_bucket,
        # pin_occurred_at は現在使用しない
    }

    ins = sb.table("pins").insert(payload).execute()

    if ins.data:
        row = ins.data[0]

        # 追加: photo_url_w1200 を返す（keyがある時だけURLが入る）
        row["photo_url_w1200"] = build_photo_url(row.get("photo_key_w1200"))  # 追加

        return row

    raise HTTPException(status_code=400, detail=str(ins))


# =========================================
# GET /api/trips/{trip_id}/pins
# =========================================
@router.get("")
async def list_pins(
    trip_id: str,
    authorization: str | None = Header(default=None),
):
    # -----------------------------
    # JWT付きクライアント作成
    # -----------------------------
    jwt = _extract_jwt(authorization)
    sb = _supabase_with_jwt(jwt)

    # 追加: JWT expired を 401 にする（500にしない）
    try:  # 追加
        res = sb.table("pins").select("*").eq("trip_id", trip_id).execute()
    except APIError as e:  # 追加
        msg = ""
        try:
            # supabase-py/postgrest は dict を args[0] に入れてくることが多い
            msg = e.args[0].get("message", "")
        except Exception:
            msg = str(e)

        if "JWT expired" in msg:
            raise HTTPException(status_code=401, detail="Invalid or expired token")
        raise

    rows = res.data or []

    # -----------------------------
    # 並び順:
    # 1.order_index not null(手動日時あり) を order_index昇順
    # 2.それ以外で occurred_at not null（写真に登録された日時あり） を occurred_at昇順
    # 3.それ以外を created_at昇順（アプリ登録順）
    # -----------------------------
    def sort_key(r: dict):
        oi = r.get("order_index")
        oa = _parse_ts(r.get("occurred_at"))
        ca = _parse_ts(r.get("created_at"))

        # 1) order_indexあり → 先頭グループ
        if oi is not None:
            return (0, oi)

        # 2) occurred_atあり → 次のグループ
        if oa is not None:
            return (1, oa)

        # 3) それ以外 → 末尾グループ　プラスcreated_at が万一 None のときだけ最下位に落とす保険
        return (2, ca if ca is not None else datetime.max.replace(tzinfo=timezone.utc))

    rows.sort(key=sort_key)

    # （もし前に追加した）photo_url_w1200 付与があるなら、ここより下に置いてOK
    # 例:
    # for r in rows:
    #     r["photo_url_w1200"] = build_photo_url(r.get("photo_key_w1200"))

    # 追加: photo_url_w1200 を付与（keyがある時だけURLが入る）
    for r in rows:  # 追加
        r["photo_url_w1200"] = build_photo_url(r.get("photo_key_w1200"))

    return rows
