# ==================================
# PATCH/MOVE/DELETE用
# ===================================

import os
from datetime import datetime, timezone
from typing import Any, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException
from fastapi.encoders import (
    jsonable_encoder,  # Supabaseに送る前は必ずJSON化できる形にする
)
from pydantic import BaseModel, Field
from supabase import create_client

from app.dep.auth import get_current_user

SUPABASE_URL = os.environ["SUPABASE_URL"]
SUPABASE_SERVICE_ROLE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]

sb = create_client(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

router = APIRouter(prefix="/api/pins", tags=["pins"])


class PinUpdate(BaseModel):
    one_liner: Optional[str] = Field(default=None, max_length=5000)
    photo_url: Optional[str] = None
    occurred_at: Optional[datetime] = None
    lat: Optional[float] = None
    lng: Optional[float] = None


class PinMoveRequest(BaseModel):
    direction: Literal["left", "right"]


@router.patch("/{pin_id}")
def update_pin(pin_id: str, body: PinUpdate, user=Depends(get_current_user)):
    patch = body.model_dump(exclude_unset=True)

    if not patch:
        raise HTTPException(status_code=400, detail="No fields to update")

    # ① pin取得
    pin_res = sb.table("pins").select("*").eq("id", pin_id).single().execute()

    if not pin_res.data:
        raise HTTPException(status_code=404, detail="Pin not found")

    pin = pin_res.data

    # ② trip取得（所有者チェック）
    trip_res = (
        sb.table("trips")
        .select("id,user_id")
        .eq("id", pin["trip_id"])
        .single()
        .execute()
    )

    if not trip_res.data:
        raise HTTPException(status_code=404, detail="Trip not found")

    if trip_res.data["user_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Forbidden")

    # ③ updated_at を手動更新（安全）
    patch["updated_at"] = datetime.now(timezone.utc)
    patch = jsonable_encoder(patch)
    # ↑ここでdatetime→文字列に変換される(upabaseに送る前はJSON化できる形にする)
    #  でないとテスト失敗した

    update_res = sb.table("pins").update(patch).eq("id", pin_id).execute()

    row = (update_res.data or [None])[0]
    if not row:
        raise HTTPException(status_code=500, detail="Update failed")

    return jsonable_encoder(row)  # 返す前もJSON化する


@router.post("/{pin_id}/move")
def move_pin(
    pin_id: str,
    body: PinMoveRequest,
    user_id: str = Depends(get_current_user),
):
    if isinstance(user_id, dict):
        user_id = user_id.get("id")
    if not isinstance(user_id, str) or not user_id:
        raise HTTPException(status_code=401, detail="Invalid user")

    # 1) 対象pin取得（trip_idを知る）
    pin_res = sb.table("pins").select("id, trip_id").eq("id", pin_id).limit(1).execute()
    pin = (pin_res.data or [None])[0]
    if not pin:
        raise HTTPException(status_code=404, detail="Pin not found")
    trip_id = pin["trip_id"]

    # 2) trip所有確認（サービスロールなので必須）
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

    # 3) 初期化（必要なら全pinに order_index を 0..n-1 で振る）
    pins = _normalize_order_index_for_trip(trip_id)
    if not pins:
        raise HTTPException(status_code=400, detail="No pins in trip")

    ids = [p["id"] for p in pins]
    if pin_id not in ids:
        raise HTTPException(status_code=404, detail="Pin not in trip")
    i = ids.index(pin_id)

    # 4) 端は何もしない（UI的に自然）
    if body.direction == "left":
        if i == 0:
            return {"status": "ok", "moved": False}
        j = i - 1
    else:  # right
        if i == len(pins) - 1:
            return {"status": "ok", "moved": False}
        j = i + 1

    a = pins[i]  # 動かす
    b = pins[j]  # 隣
    now_iso = datetime.now(timezone.utc).isoformat()

    a_oi = int(a["order_index"])
    b_oi = int(b["order_index"])

    # 5) swap（衝突回避のため必ず2件入れ替え）
    sb.table("pins").update(
        jsonable_encoder({"order_index": b_oi, "updated_at": now_iso})
    ).eq("id", a["id"]).execute()
    sb.table("pins").update(
        jsonable_encoder({"order_index": a_oi, "updated_at": now_iso})
    ).eq("id", b["id"]).execute()

    return {"status": "ok", "moved": True}


# helper 追加 order_index が NULL 混在でも 最初のmoveで全件が0..n-1に揃うように
def _parse_ts(v: Any) -> Optional[datetime]:
    if v is None:
        return None
    if isinstance(v, datetime):
        return v
    try:
        s = str(v)
        # "2026-02-14 16:18:04.681817+00" みたいな形式にも耐える
        if " " in s and "T" not in s:
            s = s.replace(" ", "T")
        return datetime.fromisoformat(s)
    except Exception:
        return None


def _initial_sort_key(r: dict):
    """
    B-1初期化時の「初期順」：
    既存の order_index があるならそれ優先、
    なければ occurred_at → created_at。
    """
    oi = r.get("order_index")
    oa = _parse_ts(r.get("occurred_at"))
    ca = _parse_ts(r.get("created_at"))

    if oi is not None:
        return (0, int(oi))
    if oa is not None:
        return (1, oa)
    # created_at が None の保険
    return (2, ca if ca is not None else datetime.max.replace(tzinfo=timezone.utc))


def _normalize_order_index_for_trip(trip_id: str) -> list[dict]:
    """
    trip内の全pinに order_index を 0..n-1 で振り直す（必要なときだけ）。
    返り値は order_index 昇順に並んだ pins（最低限の列）。
    """
    res = (
        sb.table("pins")
        .select("id, trip_id, order_index, occurred_at, created_at, updated_at")
        .eq("trip_id", trip_id)
        .execute()
    )
    pins = res.data or []
    if not pins:
        return []

    # 既に「0..n-1が全件入っている」なら何もしない
    order_vals = [p.get("order_index") for p in pins]
    if all(v is not None for v in order_vals):
        try:
            ints = [int(v) for v in order_vals]  # type: ignore[arg-type]
            if sorted(ints) == list(range(len(pins))):
                pins.sort(key=lambda x: int(x["order_index"]))  # type: ignore[index]
                return pins
        except Exception:
            # 壊れてたら振り直す
            pass

    # 初期順で並べて、0..n-1を付与
    pins.sort(key=_initial_sort_key)

    now_iso = datetime.now(timezone.utc).isoformat()
    for i, p in enumerate(pins):
        # すでに同じ値なら更新不要
        if p.get("order_index") == i:
            continue
        upd_payload = jsonable_encoder({"order_index": i, "updated_at": now_iso})
        sb.table("pins").update(upd_payload).eq("id", p["id"]).execute()
        p["order_index"] = i
        p["updated_at"] = now_iso

    pins.sort(key=lambda x: int(x["order_index"]))  # type: ignore[index]
    return pins
