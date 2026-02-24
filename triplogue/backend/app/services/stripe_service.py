# backend/app/services/stripe_service.py

import os

import stripe


def _require_env(name: str) -> str:
    v = os.environ.get(name)
    if not v:
        raise RuntimeError(f"Missing env: {name}")
    return v


def init_stripe() -> None:
    stripe.api_key = _require_env("STRIPE_SECRET_KEY")


def create_subscription_checkout_session(
    *,
    user_id: str,
    user_email: str | None,
    customer_id: str | None,
) -> dict:
    """
    Stripe Checkout Session（subscriptionモード）を作成する。

    重要：
    - metadata に user_id を入れる
    - subscription_data.metadata にも user_id を入れる（←超重要）
    """

    init_stripe()

    price_id = _require_env("STRIPE_PRICE_ID")
    frontend_url = os.environ.get("FRONTEND_URL", "http://localhost:3000").rstrip("/")

    # 既存customerがなければ作成
    if not customer_id:
        customer = stripe.Customer.create(
            email=user_email,
            metadata={"user_id": user_id},
        )
        customer_id = customer["id"]

    session = stripe.checkout.Session.create(
        mode="subscription",
        customer=customer_id,
        line_items=[
            {
                "price": price_id,
                "quantity": 1,
            }
        ],
        success_url=f"{frontend_url}/billing/success?session_id={{CHECKOUT_SESSION_ID}}",
        cancel_url=f"{frontend_url}/billing/cancel",
        metadata={"user_id": user_id},  # checkout.session.completed で使う
        client_reference_id=user_id,
        # ✅ ここが最重要（subscriptionイベントでもuser_idを取れるようにする）
        subscription_data={
            "metadata": {
                "user_id": user_id,
            }
        },
    )

    return {
        "checkout_url": session["url"],
        "session_id": session["id"],
        "customer_id": customer_id,
    }
