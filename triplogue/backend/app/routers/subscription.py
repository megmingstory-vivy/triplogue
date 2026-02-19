import os
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Header, HTTPException
from supabase import create_client

from app.dep.auth import get_current_user

router = APIRouter(prefix="/api/subscription", tags=["subscription"])

ACTIVE_STATUSES = {"active", "trialing"}


def _extract_bearer_token(authorization: str | None) -> str:
    if not authorization:
        raise HTTPException(status_code=401, detail="Missing Authorization header")
    parts = authorization.split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1].strip():
        raise HTTPException(status_code=401, detail="Invalid Authorization header")
    return parts[1].strip()


def _sb_user(token: str):
    """
    ユーザーJWTでSupabaseを叩くクライアント（RLSを効かせる）。
    options を使うと supabase-py の版によって落ちるので、
    create_client() 後に postgrest の auth をセットする。
    """
    url = os.environ["SUPABASE_URL"]
    anon_key = os.environ["SUPABASE_ANON_KEY"]

    sb = create_client(url, anon_key)
    sb.postgrest.auth(token)  # ←ここでBearerを設定#
    return sb


def _is_premium(status: str | None, current_period_end: str | None) -> bool:
    if status not in ACTIVE_STATUSES:
        return False

    if not current_period_end:
        return False

    try:
        dt = datetime.fromisoformat(current_period_end.replace("Z", "+00:00"))
    except Exception:
        return False

    return dt > datetime.now(timezone.utc)


@router.get("/status")
def get_subscription_status(
    authorization: str | None = Header(default=None),
    current_user=Depends(get_current_user),
):
    token = _extract_bearer_token(authorization)
    sb = _sb_user(token)

    # RLSにより「自分の行だけ」返る想定なので filter は不要（1行運用）
    res = (
        sb.table("subscriptions")
        .select("status,current_period_end,cancel_at_period_end")
        .limit(1)
        .execute()
    )

    row = (res.data or [None])[0]
    if not row:
        return {"subscription_is_active": False}

    status = row.get("status")
    current_period_end = row.get("current_period_end")

    return {
        "subscription_is_active": _is_premium(status, current_period_end),
        "status": status,
        "current_period_end": current_period_end,
        "cancel_at_period_end": row.get("cancel_at_period_end"),
    }
