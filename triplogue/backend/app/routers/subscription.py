import os
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Header, HTTPException
from supabase import create_client

from app.dep.auth import get_current_user

# 追加：Stripe Checkout 開始
from app.services.stripe_service import create_subscription_checkout_session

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


# 2/20追加：Stripe Checkout セッション作成エンドポイント
@router.post("/checkout")
def create_checkout_session(
    authorization: str | None = Header(default=None),
    current_user=Depends(get_current_user),
):
    """
    フロントから呼ばれる：
    POST /api/subscription/checkout
    -> { checkout_url: "https://checkout.stripe.com/..." }
    """
    token = _extract_bearer_token(authorization)

    # current_user の形に合わせて user_id / email を取り出す
    # （dict型 / pydantic の両対応にする）
    user_id = None
    user_email = None

    if isinstance(current_user, dict):
        user_id = current_user.get("id") or current_user.get("user_id")
        user_email = current_user.get("email")
    else:
        user_id = getattr(current_user, "id", None) or getattr(
            current_user, "user_id", None
        )
        user_email = getattr(current_user, "email", None)

    if not user_id:
        raise HTTPException(status_code=401, detail="No user id")

    # 既存の Stripe customer_id をDBから取れれば再利用（無くてもOK）
    customer_id = None
    try:
        sb = _sb_user(token)  # ユーザーJWTで読む（RLS効く前提）

        # ✅ subscriptions テーブル運用の場合（おすすめ）
        # もしあなたのDBが profiles に customer_id を持っているなら、ここを profiles に変える
        res = sb.table("subscriptions").select("stripe_customer_id").limit(1).execute()
        row = (res.data or [None])[0]
        if row:
            customer_id = row.get("stripe_customer_id")
    except Exception:
        customer_id = None

    out = create_subscription_checkout_session(
        user_id=str(user_id),
        user_email=user_email,
        customer_id=customer_id,
    )

    return {"checkout_url": out["checkout_url"]}
