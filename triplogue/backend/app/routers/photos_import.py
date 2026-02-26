# app/routers/photos_import.py
from __future__ import annotations

import logging
import os
import uuid
from datetime import datetime, timedelta, timezone
from io import BytesIO
from typing import Any, List, Optional, Tuple

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException
from PIL import ExifTags, Image
from pillow_heif import register_heif_opener
from pydantic import BaseModel, Field

# --- ここ追加 2/22 ---


def _photos_public_base() -> str:
    supabase_url = os.environ.get("SUPABASE_URL")
    if not supabase_url:
        raise RuntimeError("SUPABASE_URL is not set")

    return f"{supabase_url.rstrip('/')}/storage/v1/object/public/photos"


# ------------------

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
    fallback_lat: Optional[float] = None  # 写真にEXIFない場合、現在地を取得
    fallback_lng: Optional[float] = None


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
        # 1) まず通常ルート
        exif = img.getexif()

        # 2) HEIC/一部形式で getexif() が空になることがあるので、生bytesがあればロードし直す
        if (not exif or len(exif) == 0) and isinstance(
            img.info.get("exif"), (bytes, bytearray)
        ):
            try:
                ex = Image.Exif()
                ex.load(img.info["exif"])
                exif = ex
            except Exception:
                pass

        if not exif:
            return {}

        named = {}
        for k, v in exif.items():
            name = ExifTags.TAGS.get(k, k)
            named[name] = v

        # 3) GPS IFD を明示的に拾う（HEICでitemsに出ないことがある）
        try:
            gps_ifd = exif.get_ifd(34853)  # 34853 = GPSInfo
            if gps_ifd:
                named["GPSInfo"] = gps_ifd
        except Exception:
            pass

        return named
    except Exception:
        return {}


def _as_str(v) -> Optional[str]:
    if v is None:
        return None
    try:
        if isinstance(v, bytes):
            return v.decode(errors="ignore")
        return str(v)
    except Exception:
        return None


def _parse_exif_offset_tzinfo(exif: dict):
    """
    iPhone等:
    - OffsetTimeOriginal
    - OffsetTime
    - OffsetTimeDigitized
    例: '+09:00', '-05:30'
    """
    off = (
        _as_str(exif.get("OffsetTimeOriginal"))
        or _as_str(exif.get("OffsetTime"))
        or _as_str(exif.get("OffsetTimeDigitized"))
    )
    if not off:
        return None
    off = off.strip()
    try:
        sign = 1
        if off[0] == "-":
            sign = -1
        hh = int(off[1:3])
        mm = int(off[4:6]) if len(off) >= 6 else 0
        return timezone(sign * timedelta(hours=hh, minutes=mm))
    except Exception:
        return None


def _parse_gps_utc_datetime(exif: dict) -> Optional[datetime]:
    """
    GPSDateStamp + GPSTimeStamp は基本UTC
    """
    date_s = _as_str(exif.get("GPSDateStamp"))
    time_v = exif.get("GPSTimeStamp")
    if not date_s or not time_v:
        return None
    try:
        y, m, d = [int(x) for x in date_s.replace("-", ":").split(":")[:3]]
    except Exception:
        return None

    def _rat(x):
        if isinstance(x, tuple) and len(x) == 2:
            return float(x[0]) / float(x[1]) if x[1] else 0.0
        return float(x)

    try:
        hh = int(_rat(time_v[0]))
        mm = int(_rat(time_v[1]))
        ss = int(_rat(time_v[2]))
        return datetime(y, m, d, hh, mm, ss, tzinfo=timezone.utc)
    except Exception:
        return None


def _tzinfo_from_latlng(lat: Optional[float], lng: Optional[float]):
    """
    timezonefinder が入っている時だけ撮影地TZを推定（入ってなければNone）
    """
    if lat is None or lng is None:
        return None
    try:
        from zoneinfo import ZoneInfo

        from timezonefinder import TimezoneFinder  # type: ignore

        tf = TimezoneFinder()
        tzname = tf.timezone_at(lat=lat, lng=lng) or tf.closest_timezone_at(
            lat=lat, lng=lng
        )
        if not tzname:
            return None
        return ZoneInfo(tzname)
    except Exception:
        return None


def _parse_datetime_with_local_and_tz(
    exif: dict, lat: Optional[float], lng: Optional[float]
) -> Tuple[Optional[datetime], Optional[datetime], Optional[object]]:
    """
    returns: (occurred_utc, occurred_local, tzinfo)

    - occurred_utc: DB保存用（UTC timestamptz）
    - occurred_local: day_index/time_bucket計算用（現地時刻）
    - tzinfo: 現地TZ（Offsetが最優先。なければlat/lng推定）
    """
    dt_str = _as_str(exif.get("DateTimeOriginal") or exif.get("DateTime"))
    dt_naive = None
    if dt_str:
        try:
            dt_naive = datetime.strptime(dt_str.strip(), "%Y:%m:%d %H:%M:%S")
        except Exception:
            dt_naive = None

    # 1) OffsetTimeOriginal / OffsetTime がある → 現地TZ確定（最強）
    off_tz = _parse_exif_offset_tzinfo(exif)
    if dt_naive and off_tz:
        local_dt = dt_naive.replace(tzinfo=off_tz)
        return (local_dt.astimezone(timezone.utc), local_dt, off_tz)

    # 2) GPS UTC がある → UTC確定。TZ推定できれば現地も作る
    gps_utc = _parse_gps_utc_datetime(exif)
    if gps_utc:
        tzinfo = _tzinfo_from_latlng(lat, lng)
        local_dt = gps_utc.astimezone(tzinfo) if tzinfo else None
        return (gps_utc, local_dt, tzinfo)

    # 3) 日時だけある → TZ推定できれば現地→UTC。無理ならUTC扱い（ズレる可能性あり）
    if dt_naive:
        tzinfo = _tzinfo_from_latlng(lat, lng)
        if tzinfo:
            local_dt = dt_naive.replace(tzinfo=tzinfo)
            return (local_dt.astimezone(timezone.utc), local_dt, tzinfo)

        utc_dt = dt_naive.replace(tzinfo=timezone.utc)
        return (utc_dt, None, None)

    return (None, None, None)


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


def _calc_day_index(sb, trip_id: str, occurred_utc: datetime, tzinfo=None) -> int:
    """
    pins.occurred_at(UTC) を取得しつつ、比較は「tzinfoでローカル化した日付」で行う
    tzinfo が無ければUTCのまま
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
        min_dt = occurred_utc

    if tzinfo:
        occ_local = occurred_utc.astimezone(tzinfo)
        min_local = min_dt.astimezone(tzinfo)
        return (occ_local.date() - min_local.date()).days + 1

    return (occurred_utc.date() - min_dt.date()).days + 1


async def _download_bytes(url: str) -> bytes:
    timeout = httpx.Timeout(30.0, connect=10.0)
    async with httpx.AsyncClient(timeout=timeout, follow_redirects=True) as client:
        r = await client.get(url)
        if r.status_code != 200:
            raise RuntimeError(f"download_failed status={r.status_code}")
        return r.content


def _key_from_public_url(public_url: str) -> Optional[str]:
    base = _photos_public_base().rstrip("/") + "/"
    if public_url.startswith(base):
        return public_url[len(base) :]
    return None


def _make_w1200_jpeg(img: Image.Image) -> bytes:
    im = img.convert("RGB")
    w, h = im.size

    # 幅1200以下ならそのまま再エンコード（統一）
    if w <= 1200:
        out = BytesIO()
        im.save(out, format="JPEG", quality=88, optimize=True)
        return out.getvalue()

    new_w = 1200
    new_h = int(h * (new_w / w))
    im = im.resize((new_w, new_h), Image.LANCZOS)

    out = BytesIO()
    im.save(out, format="JPEG", quality=88, optimize=True)
    return out.getvalue()


# --- Main Logic ---
@router.post("/trips/{trip_id}/photos/import", response_model=PhotosImportResponse)
async def import_photos(
    trip_id: str,
    body: PhotosImportRequest,
    user_id: str = Depends(current_user_id),
) -> PhotosImportResponse:
    sb = _require_sb()
    logger.error("### HIT photos/import NEW CODE ###")
    _ = fetch_trip_owned(trip_id, user_id)

    created_pin_ids: List[str] = []
    failed: List[FailedItem] = []

    for p in body.photos:
        try:
            # 1) Download
            img_bytes = await _download_bytes(p.public_url)

            # 2) Open
            img = Image.open(BytesIO(img_bytes))
            img.load()  # 念のため先に読み切る

            # ブラウザ表示用のURL（デフォルトは元のURL）
            final_photo_url = p.public_url

            # 元画像のkey（storage_pathが来ないことがあるので public_url から補完）
            orig_key = (
                p.storage_path or _key_from_public_url(p.public_url) or ""
            ).strip() or None

            # HEIC判定
            url_lower = p.public_url.lower()
            path_lower = (p.storage_path or "").lower()
            is_heic = (
                (img.format and img.format.upper() in {"HEIF", "HEIC"})
                or ".heic" in url_lower
                or ".heif" in url_lower
                or path_lower.endswith(".heic")
                or path_lower.endswith(".heif")
            )

            print(f"--- [DEBUG] START: {url_lower} (HEIC={is_heic}) ---")

            # 2.5) HEICなら表示用JPEGを作って保存して、photo_urlを差し替える
            display_key: Optional[str] = orig_key
            if is_heic:
                try:
                    out_buf = BytesIO()
                    img.convert("RGB").save(out_buf, format="JPEG", quality=90)
                    jpeg_bytes = out_buf.getvalue()

                    display_key = f"converted/{uuid.uuid4()}.jpg"
                    sb.storage.from_("photos").upload(
                        path=display_key,
                        file=jpeg_bytes,
                        file_options={
                            "content-type": "image/jpeg",
                            "cache-control": "31536000",
                        },
                    )

                    # 変換後URLは自前で組む
                    final_photo_url = f"{_photos_public_base()}/{display_key}"

                except Exception as e:
                    logger.error("HEIC conversion failed: %s", e)
                    raise RuntimeError("heic_conversion_failed")

            # 3) w1200を生成して保存
            try:
                w1200_bytes = _make_w1200_jpeg(img)
                w1200_key = f"w1200/{uuid.uuid4()}.jpg"
                sb.storage.from_("photos").upload(
                    path=w1200_key,
                    file=w1200_bytes,
                    file_options={
                        "content-type": "image/jpeg",
                        "cache-control": "31536000",
                    },
                )
            except Exception as e:
                logger.error("w1200 generation/upload failed: %s", e)
                raise RuntimeError("w1200_failed")

            # 4) EXIF解析（GPS/日時）
            exif = _exif_get(img)

            # 先にGPS（緯度経度）
            lat, lng = _parse_gps(exif)

            # EXIFのGPSが“両方揃ってない”時だけ fallback（現在地）を使う
            # 片方だけ取れた中途半端な座標をDBに入れない
            if lat is None or lng is None:
                if body.fallback_lat is not None and body.fallback_lng is not None:
                    lat = body.fallback_lat
                    lng = body.fallback_lng
                else:
                    lat = None
                    lng = None

            # ★ 現地時刻/UTC/TZ を復元
            occurred_utc, occurred_local, tzinfo = _parse_datetime_with_local_and_tz(
                exif, lat, lng
            )

            # 5) Metadata 計算
            day_index = None
            bucket = None
            occurred_iso = None

            # DBにはUTCを保存（取れたら）
            if occurred_utc is not None:
                occurred_iso = occurred_utc.isoformat()

            # day_index / time_bucket は現地時刻優先（取れなければUTC）
            calc_base = occurred_local or occurred_utc
            if occurred_utc is not None and calc_base is not None:
                day_index = _calc_day_index(sb, trip_id, occurred_utc, tzinfo=tzinfo)
                bucket = _time_bucket(calc_base)

            print(f"--- [DEBUG] SAVING TO DB: {final_photo_url} ---")

            # 6) Insert pin
            one_liner = (body.one_liner or "").strip() or None

            payload = {
                "trip_id": trip_id,
                "photo_url": str(final_photo_url),
                "photo_key_w1200": w1200_key,  # w1200のkey
                "one_liner": one_liner,
                "occurred_at": occurred_iso,  # ★UTC ISO
                "lat": lat,
                "lng": lng,
                "day_index": day_index,  # ★現地基準で算出した結果
                "time_bucket": bucket,  # ★現地基準で算出した結果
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
        sb.table("trips").update(
            {"last_material_at": datetime.now(timezone.utc).isoformat()}
        ).eq("id", trip_id).execute()
    except Exception:
        logger.exception("failed to update trips.last_material_at")

    return PhotosImportResponse(
        created_pin_ids=created_pin_ids,
        failed=failed,
        success_count=len(created_pin_ids),
        failed_count=len(failed),
    )
