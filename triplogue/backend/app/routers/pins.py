# ==================================
# PATCH / MOVE / DELETE 用
# Supabase sb 注入方式（main.py から set_supabase_client）
# ==================================

from __future__ import annotations

import os
import threading
from datetime import datetime, timezone
from typing import Any, Dict, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException
from fastapi.encoders import (
    jsonable_encoder,
)  # Supabaseに送る前は必ずJSON化できる形にする
from postgrest.exceptions import APIError
from pydantic import BaseModel, Field

from app.dep.auth import get_current_user

SUPABASE_URL = os.environ.get("SUPABASE_URL")
if not SUPABASE_URL:
    raise RuntimeError("SUPABASE_URL is not set in environment")

# 2/16追記:
PHOTOS_PUBLIC_BASE = f"{SUPABASE_URL.rstrip('/')}/storage/v1/object/public/photos"


def build_photo_url(key: Optional[str]) -> Optional[str]:
    if not key:
        return None
    return f"{PHOTOS_PUBLIC_BASE}/{key.lstrip('/')}"


router = APIRouter(prefix="/api/pins", tags=["pins"])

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
            "Supabase client is not set. Call pins.set_supabase_client(sb) in main.py"
        )
    return _sb


# =========================================
# Trip単位ロック（同一プロセス内）
# =========================================
_trip_locks: Dict[str, threading.Lock] = {}
_trip_locks_guard = threading.Lock()


def _trip_lock(trip_id: str) -> threading.Lock:
    with _trip_locks_guard:
        lock = _trip_locks.get(trip_id)
        if lock is None:
            lock = threading.Lock()
            _trip_locks[trip_id] = lock
        return lock


# =========================================
# Models
# =========================================
class PinUpdate(BaseModel):
    one_liner: Optional[str] = Field(default=None, max_length=5000)
    photo_url: Optional[str] = None
    # 2/16追記
    photo_key_w1200: Optional[str] = Field(default=None, max_length=1024)
    location_name: Optional[str] = Field(default=None, max_length=200)

    occurred_at: Optional[datetime] = None
    lat: Optional[float] = None
    lng: Optional[float] = None


class PinMoveRequest(BaseModel):
    direction: Optional[Literal["left", "right"]] = None
    delta: Optional[int] = Field(default=None, ge=-1000, le=1000)


# =========================================
# Helpers
# =========================================
def _parse_ts(v: Any) -> Optional[datetime]:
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


def _initial_sort_key(r: dict):
    oi = r.get("order_index")
    oa = _parse_ts(r.get("occurred_at"))
    ca = _parse_ts(r.get("created_at"))

    if oi is not None:
        return (0, int(oi))
    if oa is not None:
        return (1, oa)
    return (2, ca if ca is not None else datetime.max.replace(tzinfo=timezone.utc))


def _normalize_order_index_for_trip(sb, trip_id: str) -> list[dict]:
    res = (
        sb.table("pins")
        .select("id, order_index, occurred_at, created_at, updated_at")
        .eq("trip_id", trip_id)
        .execute()
    )
    pins = res.data or []
    if not pins:
        return []

    order_vals = [p.get("order_index") for p in pins]
    if all(v is not None for v in order_vals):
        try:
            ints = [int(v) for v in order_vals]
            if sorted(ints) == list(range(len(pins))):
                pins.sort(key=lambda x: int(x["order_index"]))
                return pins
        except Exception:
            pass

    pins.sort(key=_initial_sort_key)

    now_iso = datetime.now(timezone.utc).isoformat()
    for i, p in enumerate(pins):
        if p.get("order_index") == i:
            continue
        sb.table("pins").update(
            jsonable_encoder({"order_index": i, "updated_at": now_iso})
        ).eq("id", p["id"]).execute()
        p["order_index"] = i

    pins.sort(key=lambda x: int(x["order_index"]))
    return pins


def _reindex_range(sb, pins: list[dict], start: int, end: int) -> None:
    if not pins:
        return

    n = len(pins)
    start = max(0, min(start, n - 1))
    end = max(0, min(end, n - 1))
    if start > end:
        start, end = end, start

    now_iso = datetime.now(timezone.utc).isoformat()

    for idx in range(start, end + 1):
        p = pins[idx]
        expected = idx
        if int(p["order_index"]) == expected:
            continue

        sb.table("pins").update(
            jsonable_encoder({"order_index": expected, "updated_at": now_iso})
        ).eq("id", p["id"]).execute()

        p["order_index"] = expected


def _current_user_id(user: dict | str) -> str:
    if isinstance(user, dict):
        uid = user.get("id")
    else:
        uid = user

    if not isinstance(uid, str) or not uid:
        raise HTTPException(status_code=401, detail="Invalid user")

    return uid


# =========================================
# PATCH /api/pins/{pin_id}
# =========================================
@router.patch("/{pin_id}")
def update_pin(pin_id: str, body: PinUpdate, user=Depends(get_current_user)):
    sb = _require_sb()
    user_id = _current_user_id(user)

    patch = body.model_dump(exclude_unset=True)
    if not patch:
        raise HTTPException(status_code=400, detail="No fields to update")

    # ① pin取得
    try:
        pin_res = sb.table("pins").select("*").eq("id", pin_id).single().execute()
    except APIError:
        # 0 rows のときにここに来る（= pinが無い）
        raise HTTPException(status_code=404, detail="Pin not found")

    pin = pin_res.data

    trip_res = (
        sb.table("trips")
        .select("id,user_id")
        .eq("id", pin["trip_id"])
        .single()
        .execute()
    )

    if not trip_res.data or trip_res.data["user_id"] != user_id:
        raise HTTPException(status_code=403, detail="Forbidden")

    patch["updated_at"] = datetime.now(timezone.utc)
    patch = jsonable_encoder(patch)

    update_res = sb.table("pins").update(patch).eq("id", pin_id).execute()
    row = (update_res.data or [None])[0]

    if not row:
        raise HTTPException(status_code=500, detail="Update failed")

    # 2/16追記
    row["photo_url_w1200"] = build_photo_url(row.get("photo_key_w1200"))
    return jsonable_encoder(row)  # 返す前もJSON化する


# =========================================
# POST /api/pins/{pin_id}/move
# =========================================
@router.post("/{pin_id}/move")
def move_pin(
    pin_id: str,
    body: PinMoveRequest,
    user: dict | str = Depends(get_current_user),
):
    sb = _require_sb()
    user_id = _current_user_id(user)

    # pin取得
    pin_res = sb.table("pins").select("id, trip_id").eq("id", pin_id).limit(1).execute()
    pin = (pin_res.data or [None])[0]
    if not pin:
        raise HTTPException(status_code=404, detail="Pin not found")

    trip_id = pin["trip_id"]

    # 所有確認
    trip_res = (
        sb.table("trips")
        .select("id")
        .eq("id", trip_id)
        .eq("user_id", user_id)
        .limit(1)
        .execute()
    )
    if not trip_res.data:
        raise HTTPException(status_code=403, detail="Forbidden")

    # delta決定
    if body.delta is None:
        if body.direction not in ("left", "right"):
            raise HTTPException(status_code=400, detail="direction or delta required")
        delta = -1 if body.direction == "left" else 1
    else:
        delta = int(body.delta)
        if delta == 0:
            return {"status": "ok", "moved": False, "delta": 0}

    lock = _trip_lock(trip_id)

    with lock:
        pins = _normalize_order_index_for_trip(sb, trip_id)
        if not pins:
            raise HTTPException(status_code=400, detail="No pins in trip")

        ids = [p["id"] for p in pins]
        if pin_id not in ids:
            raise HTTPException(status_code=404, detail="Pin not in trip")

        i = ids.index(pin_id)

        target = i + delta
        target = max(0, min(target, len(pins) - 1))

        if target == i:
            return {"status": "ok", "moved": False, "delta": delta}

        moved = pins.pop(i)
        pins.insert(target, moved)

        start = min(i, target)
        end = max(i, target)
        _reindex_range(sb, pins, start, end)

    return {"status": "ok", "moved": True, "delta": delta}


# =========================================
# DELETE /api/pins/{pin_id}
# =========================================
@router.delete("/{pin_id}")
def delete_pin(pin_id: str, user=Depends(get_current_user)):
    sb = _require_sb()
    user_id = _current_user_id(user)

    # ① pin取得
    pin_res = sb.table("pins").select("id, trip_id").eq("id", pin_id).limit(1).execute()
    pin = (pin_res.data or [None])[0]
    if not pin:
        raise HTTPException(status_code=404, detail="Pin not found")

    trip_id = pin["trip_id"]

    # ② 所有確認（tripのuser_idと一致するか）
    trip_res = (
        sb.table("trips")
        .select("id")
        .eq("id", trip_id)
        .eq("user_id", user_id)
        .limit(1)
        .execute()
    )
    if not trip_res.data:
        raise HTTPException(status_code=403, detail="Forbidden")

    # ③ 同一tripの操作はロックして、並び順を壊さない
    lock = _trip_lock(trip_id)

    with lock:
        # 念のため事前に正規化（order_indexが壊れてても直してから消す）
        pins = _normalize_order_index_for_trip(sb, trip_id)

        # ④ 削除
        del_res = sb.table("pins").delete().eq("id", pin_id).execute()
        deleted = del_res.data or []
        if not deleted:
            # 競合などで消えていた場合
            raise HTTPException(status_code=404, detail="Pin not found")

        # ⑤ 残りを詰め直し（0..n-1 にする）
        pins = [p for p in pins if p["id"] != pin_id]
        if pins:
            _reindex_range(sb, pins, 0, len(pins) - 1)

    return {"status": "ok", "deleted": True, "pin_id": pin_id}
