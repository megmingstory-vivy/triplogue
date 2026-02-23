import os

import stripe


# 環境変数の確認コード
def _require_env(name: str) -> str:
    v = os.environ.get(name)
    if not v:
        raise RuntimeError(f"Missing env: {name}")
    return v


# Stripe初期化
def init_stripe() -> None:
    stripe.api_key = _require_env("STRIPE_SECRET_KEY")


# メイン関数
def create_subscription_checkout_session(
    *,
    user_id: str,  # user_id	SupabaseのユーザーID
    user_email: str | None,  # user_email	Stripe顧客作る時に使う
    customer_id: str | None,  # customer_id	既存顧客がいれば再利用
) -> dict:
    init_stripe()

    price_id = _require_env("STRIPE_PRICE_ID")
    frontend_url = os.environ.get("FRONTEND_URL", "http://localhost:3000").rstrip("/")

    # customerが無いならStripe側で作る（戻り値でcustomer_idを返す）
    if not customer_id:
        customer = stripe.Customer.create(
            email=user_email,
            metadata={"user_id": user_id},
        )
        customer_id = customer["id"]

    session = stripe.checkout.Session.create(
        mode="subscription",
        customer=customer_id,
        line_items=[{"price": price_id, "quantity": 1}],
        success_url=f"{frontend_url}/billing/success?session_id={{CHECKOUT_SESSION_ID}}",
        cancel_url=f"{frontend_url}/billing/cancel",
        metadata={"user_id": user_id},
        client_reference_id=user_id,
    )

    return {
        "checkout_url": session["url"],
        "session_id": session["id"],
        "customer_id": customer_id,
    }
