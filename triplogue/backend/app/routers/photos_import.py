# app/routers/photos_import.py
# --- 素材からピンを生成する工程 ---
# 1. public_url から画像ダウンロード
# 2. EXIF解析
# 3. lat / lng / occurred_at 抽出
# 4. day_index 計算
# 5. pins テーブルに INSERT
# 6. result を返す

from __future__ import annotations

import base64
import json
import logging
from datetime import datetime, timezone
from io import BytesIO
from typing import Any, List, Optional

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException
from PIL import ExifTags, Image
from pydantic import BaseModel, Field

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["Photos"])

# main.py から渡される Supabase client（service role）を保持
_sb = None


def set_supabase_client(sb):
    global _sb
    _sb = sb


def _require_sb():
    if _sb is None:
        raise RuntimeError(
            "Supabase client is not set. Call photos_import.set_supabase_client(sb) in main.py"
        )
    return _sb


def _jwt_payload(token: str) -> dict:
    try:
        payload_b64 = token.split(".")[1]
        pad = "=" * (-len(payload_b64) % 4)
        return json.loads(base64.urlsafe_b64decode(payload_b64 + pad))
    except Exception:
        return {}


# ===== 認証：Bearer JWT -> user_id =====
def get_user_id_from_bearer(authorization: str | None) -> str:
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


def fetch_trip_owned(trip_id: str, user_id: str) -> dict:
    sb = _require_sb()
    res = sb.table("trips").select("id,user_id").eq("id", trip_id).limit(1).execute()
    row = (res.data or [None])[0]
    if not row:
        raise HTTPException(status_code=404, detail="Trip not found")
    if row["user_id"] != user_id:
        raise HTTPException(status_code=403, detail="Forbidden")
    return row


# ===== Request / Response =====
class PhotoImportItem(BaseModel):
    storage_path: Optional[str] = None
    public_url: str = Field(min_length=1)


class PhotosImportRequest(BaseModel):
    photos: List[PhotoImportItem]
    one_liner: Optional[str] = None
    fallback_lat: Optional[float] = None  # 追加(写真にEXIFない場合、現在地を取得)
    fallback_lng: Optional[float] = None  # 追加


class FailedItem(BaseModel):
    storage_path: Optional[str]
    public_url: str
    reason: str


class PhotosImportResponse(BaseModel):
    created_pin_ids: List[str]
    failed: List[FailedItem]
    success_count: int
    failed_count: int


# ===== EXIF helpers =====
def _exif_get(img: Image.Image) -> dict:
    """
    Pillow: 画像にEXIFが無いときは空dictを返す
    """
    try:
        exif = img.getexif()
        if not exif:
            return {}
        # tag番号 -> tag名
        named = {}
        for k, v in exif.items():
            name = ExifTags.TAGS.get(k, k)
            named[name] = v
        return named
    except Exception:
        return {}


def _parse_datetime_original(exif: dict) -> Optional[datetime]:
    """
    EXIF DateTimeOriginal は "YYYY:MM:DD HH:MM:SS" のことが多い
    タイムゾーン情報は通常無いので UTC として扱う（MVP）
    """
    v = exif.get("DateTimeOriginal") or exif.get("DateTime")
    if not v:
        return None
    try:
        s = str(v).strip()
        # "2026:02:14 12:34:56"
        dt = datetime.strptime(s, "%Y:%m:%d %H:%M:%S")
        return dt.replace(tzinfo=timezone.utc)
    except Exception:
        return None


def _convert_gps_to_deg(value) -> Optional[float]:
    """
    GPSの (num,den) や Rational などを float にする
    """
    try:
        # value: [ (deg), (min), (sec) ] のことが多い
        d, m, s = value

        def _rat(x):
            # (num,den) / Rational / int / float 対応
            if isinstance(x, tuple) and len(x) == 2:
                return float(x[0]) / float(x[1]) if x[1] else 0.0
            return float(x)

        deg = _rat(d)
        minutes = _rat(m)
        seconds = _rat(s)
        return deg + (minutes / 60.0) + (seconds / 3600.0)
    except Exception:
        return None


def _parse_gps(exif: dict) -> tuple[Optional[float], Optional[float]]:
    gps = exif.get("GPSInfo")
    if not gps:
        return (None, None)

    # GPSInfo は tag番号のdictのことがあるので、まず tag名に寄せる
    gps_named = {}
    try:
        for k, v in gps.items():
            gps_named[ExifTags.GPSTAGS.get(k, k)] = v
    except Exception:
        gps_named = gps if isinstance(gps, dict) else {}

    lat = None
    lng = None

    lat_val = gps_named.get("GPSLatitude")
    lat_ref = gps_named.get("GPSLatitudeRef")
    lng_val = gps_named.get("GPSLongitude")
    lng_ref = gps_named.get("GPSLongitudeRef")

    if lat_val and lat_ref:
        lat = _convert_gps_to_deg(lat_val)
        if lat is not None and str(lat_ref).upper() == "S":
            lat = -lat

    if lng_val and lng_ref:
        lng = _convert_gps_to_deg(lng_val)
        if lng is not None and str(lng_ref).upper() == "W":
            lng = -lng

    return (lat, lng)


def _time_bucket(dt: datetime) -> str:
    h = dt.hour
    if 5 <= h < 11:
        return "morning"
    if 11 <= h < 17:
        return "afternoon"
    if 17 <= h < 22:
        return "evening"
    return "night"


def _parse_ts(v: Any) -> Optional[datetime]:
    if v is None:
        return None
    if isinstance(v, datetime):
        return v
    try:
        return datetime.fromisoformat(str(v))
    except Exception:
        return None


def _calc_day_index(sb, trip_id: str, occurred_at: datetime) -> int:
    """
    trip内の最小occurred_atをday1として差分日数+1（occurred_atがあるpinのみ参照）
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


async def _download_bytes(url: str) -> bytes:
    """
    Public URL からバイト列で取得
    """
    timeout = httpx.Timeout(30.0, connect=10.0)
    async with httpx.AsyncClient(timeout=timeout, follow_redirects=True) as client:
        r = await client.get(url)
        if r.status_code != 200:
            raise RuntimeError(f"download_failed status={r.status_code}")
        return r.content


@router.post(
    "/trips/{trip_id}/photos/import",
    response_model=PhotosImportResponse,
)
async def import_photos(
    trip_id: str,
    body: PhotosImportRequest,
    user_id: str = Depends(current_user_id),
):
    sb = _require_sb()

    # 所有チェック（他人のTripを触らせない）
    _ = fetch_trip_owned(trip_id, user_id)

    created_pin_ids: List[str] = []
    failed: List[FailedItem] = []

    for p in body.photos:
        try:
            # 1) download
            img_bytes = await _download_bytes(p.public_url)

            # 2) open + exif
            img = Image.open(BytesIO(img_bytes))
            exif = _exif_get(img)

            occurred_at = _parse_datetime_original(exif)
            lat, lng = _parse_gps(exif)
            # EXIF GPSがないときだけ fallback を使う
            if lat is None and lng is None:
                lat = body.fallback_lat
                lng = body.fallback_lng

            # 3) day_index / time_bucket
            day_index = None
            time_bucket = None
            occurred_iso = None
            if occurred_at is not None:
                day_index = _calc_day_index(sb, trip_id, occurred_at)
                time_bucket = _time_bucket(occurred_at)
                occurred_iso = occurred_at.isoformat()

            # 4) insert pin
            one_liner = (body.one_liner or "").strip() or None

            payload = {
                "trip_id": trip_id,
                "photo_url": p.public_url,
                "one_liner": one_liner,
                "occurred_at": occurred_iso,
                "lat": lat,
                "lng": lng,
                "day_index": day_index,
                "time_bucket": time_bucket,
                # order_index は NULL のまま（並べ替え時に付与）
            }

            ins = sb.table("pins").insert(payload).execute()
            if not ins.data:
                raise RuntimeError("db_insert_failed")

            created_pin_ids.append(ins.data[0]["id"])

        except RuntimeError as e:
            # 期待される失敗（DL失敗/DB失敗など）
            reason = str(e)
            failed.append(
                FailedItem(
                    storage_path=p.storage_path,
                    public_url=p.public_url,
                    reason=reason,
                )
            )
            continue

        except Exception:
            # 予期しない失敗：Traceback を必ずログに出す
            logger.exception("photos/import unexpected_error")
            failed.append(
                FailedItem(
                    storage_path=p.storage_path,
                    public_url=p.public_url,
                    reason="unexpected_error",
                )
            )
            continue

    # 素材更新（重要）
    # last_material_at を now() に更新（pins増えたので）
    try:
        sb.table("trips").update({"last_material_at": "now()"}).eq(
            "id", trip_id
        ).execute()
    except Exception:
        # 失敗しても import 自体は成功扱いのままにする
        logger.exception("failed to update trips.last_material_at")

    return PhotosImportResponse(
        created_pin_ids=created_pin_ids,
        failed=failed,
        success_count=len(created_pin_ids),
        failed_count=len(failed),
    )
