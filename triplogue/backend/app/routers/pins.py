# ==================================
# PATCH/DELETE用
# ===================================

import os
from datetime import datetime, timezone
from typing import Optional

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
