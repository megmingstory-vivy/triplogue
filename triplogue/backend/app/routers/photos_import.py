# app/routers/photos_import.py
from __future__ import annotations

import logging
import uuid
from datetime import datetime, timezone
from io import BytesIO
from typing import Any, List, Optional, Tuple

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException
from PIL import ExifTags, Image
from pillow_heif import register_heif_opener
from pydantic import BaseModel, Field

# HEICファイルをPillowで開けるように登録
register_heif_opener()

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api", tags=["Photos"])

_sb = None


def set_supabase_client(sb) -> None:
    global _sb
    _sb = sb


def _require_sb():
    if _sb is None:
        raise RuntimeError(
            "Supabase client is not set. Call photos_import.set_supabase_client(sb) in main.py"
        )
    return _sb


# --- Auth / Utilities ---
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


# --- Request / Response Models ---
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


# --- EXIF Helpers ---
def _exif_get(img: Image.Image) -> dict:
    try:
        exif = img.getexif()
        if not exif:
            return {}
        named = {}
        for k, v in exif.items():
            name = ExifTags.TAGS.get(k, k)
            named[name] = v
        return named
    except Exception:
        return {}


def _parse_datetime_original(exif: dict) -> Optional[datetime]:
    v = exif.get("DateTimeOriginal") or exif.get("DateTime")
    if not v:
        return None
    try:
        dt = datetime.strptime(str(v).strip(), "%Y:%m:%d %H:%M:%S")
        return dt.replace(tzinfo=timezone.utc)
    except Exception:
        return None


def _convert_gps_to_deg(value) -> Optional[float]:
    try:
        d, m, s = value

        def _rat(x):
            if isinstance(x, tuple) and len(x) == 2:
                return float(x[0]) / float(x[1]) if x[1] else 0.0
            return float(x)

        return _rat(d) + (_rat(m) / 60.0) + (_rat(s) / 3600.0)
    except Exception:
        return None


def _parse_gps(exif: dict) -> Tuple[Optional[float], Optional[float]]:
    gps = exif.get("GPSInfo")
    if not gps:
        return (None, None)
    try:
        gps_named = {ExifTags.GPSTAGS.get(k, k): v for k, v in gps.items()}
    except Exception:
        gps_named = gps if isinstance(gps, dict) else {}
    lat = _convert_gps_to_deg(gps_named.get("GPSLatitude"))
    if lat is not None and str(gps_named.get("GPSLatitudeRef")).upper() == "S":
        lat = -lat
    lng = _convert_gps_to_deg(gps_named.get("GPSLongitude"))
    if lng is not None and str(gps_named.get("GPSLongitudeRef")).upper() == "W":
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
    timeout = httpx.Timeout(30.0, connect=10.0)
    async with httpx.AsyncClient(timeout=timeout, follow_redirects=True) as client:
        r = await client.get(url)
        if r.status_code != 200:
            raise RuntimeError(f"download_failed status={r.status_code}")
        return r.content


# --- Main Logic ---
@router.post("/trips/{trip_id}/photos/import", response_model=PhotosImportResponse)
async def import_photos(
    trip_id: str,
    body: PhotosImportRequest,
    user_id: str = Depends(current_user_id),
) -> PhotosImportResponse:
    sb = _require_sb()
    _ = fetch_trip_owned(trip_id, user_id)

    created_pin_ids: List[str] = []
    failed: List[FailedItem] = []

    for p in body.photos:
        try:
            # 1) Download
            img_bytes = await _download_bytes(p.public_url)

            # 2) Open & Format Check
            img = Image.open(BytesIO(img_bytes))

            # ブラウザ表示用のURLを決定（デフォルトは元のURL）
            final_photo_url = p.public_url

            # HEIC判定
            url_lower = p.public_url.lower()
            is_heic = (
                (img.format and img.format.upper() in {"HEIF", "HEIC"})
                or ".heic" in url_lower
                or ".heif" in url_lower
            )

            print(f"--- [DEBUG] START: {url_lower} (HEIC={is_heic}) ---")

            if is_heic:
                try:
                    # JPGに変換
                    out_buf = BytesIO()
                    img.convert("RGB").save(out_buf, format="JPEG", quality=90)
                    out_buf.seek(0)

                    new_filename = f"{uuid.uuid4()}.jpg"
                    new_storage_path = f"converted/{new_filename}"

                    # Supabase Storage にアップロード
                    sb.storage.from_("photos").upload(
                        path=new_storage_path,
                        file=out_buf.read(),
                        file_options={"content-type": "image/jpeg"},
                    )

                    # 公開URLを取得
                    res_url_obj = sb.storage.from_("photos").get_public_url(
                        new_storage_path
                    )

                    if hasattr(res_url_obj, "public_url"):
                        final_photo_url = res_url_obj.public_url
                    else:
                        final_photo_url = str(res_url_obj)

                    print(f"--- [DEBUG] CONVERTED URL: {final_photo_url} ---")

                except Exception as e:
                    logger.error("HEIC conversion failed: %s", e)
                    raise RuntimeError("heic_conversion_failed")

            # 3) EXIF解析
            exif = _exif_get(img)
            occurred_at = _parse_datetime_original(exif)
            lat, lng = _parse_gps(exif)

            # EXIF GPSがないときだけ fallback を使う
            if lat is None and lng is None:
                lat = body.fallback_lat
                lng = body.fallback_lng

            # 4) Metadata 計算
            day_index = None
            bucket = None
            occurred_iso = None
            if occurred_at is not None:
                day_index = _calc_day_index(sb, trip_id, occurred_at)
                bucket = _time_bucket(occurred_at)
                occurred_iso = occurred_at.isoformat()

            # 5) Insert pin (HEIC対応URLと一言コメントを両方保存)
            one_liner = (body.one_liner or "").strip() or None

            print(f"--- [DEBUG] SAVING TO DB: {final_photo_url} ---")

            payload = {
                "trip_id": trip_id,
                "photo_url": str(final_photo_url),
                "one_liner": one_liner,
                "occurred_at": occurred_iso,
                "lat": lat,
                "lng": lng,
                "day_index": day_index,
                "time_bucket": bucket,
            }

            ins = sb.table("pins").insert(payload).execute()
            if not ins.data:
                raise RuntimeError("db_insert_failed")

            created_pin_ids.append(ins.data[0]["id"])

        except RuntimeError as e:
            failed.append(
                FailedItem(
                    storage_path=p.storage_path, public_url=p.public_url, reason=str(e)
                )
            )
            continue
        except Exception:
            logger.exception("photos/import unexpected_error")
            failed.append(
                FailedItem(
                    storage_path=p.storage_path,
                    public_url=p.public_url,
                    reason="unexpected_error",
                )
            )
            continue

    # 素材更新
    try:
        sb.table("trips").update({"last_material_at": "now()"}).eq(
            "id", trip_id
        ).execute()
    except Exception:
        logger.exception("failed to update trips.last_material_at")

    return PhotosImportResponse(
        created_pin_ids=created_pin_ids,
        failed=failed,
        success_count=len(created_pin_ids),
        failed_count=len(failed),
    )
