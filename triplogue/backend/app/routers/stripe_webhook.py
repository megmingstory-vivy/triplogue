import os

# おおちゃんさんのサブスクリクションファイルができたらオッケー
import stripe
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, HTTPException, Request
from supabase import Client, create_client

from services import subscription as subsvc

load_dotenv()

router = APIRouter(prefix="/api/stripe", tags=["Stripe"])


def _require_env(name: str) -> str:
    v = os.environ.get(name)
    if not v:
        raise RuntimeError(f"Missing env: {name}")
    return v


def _get_sb_admin() -> Client:
    return create_client(
        _require_env("SUPABASE_URL"),
        _require_env("SUPABASE_SERVICE_ROLE_KEY"),
    )


def _set_stripe_api_key() -> None:
    # Stripe SDKが参照するグローバルキーを毎回確実にセット
    stripe.api_key = _require_env("STRIPE_SECRET_KEY")


@router.post("/webhook")
async def stripe_webhook(
    request: Request,
    sb: Client = Depends(_get_sb_admin),
):
    """
    Stripe webhook:
    - 署名検証（Stripe-Signature + STRIPE_WEBHOOK_SECRET）
    - subscriptions テーブル更新
    """
    # Stripeが送ってきた「生データ」と「署名」を取る
    payload = await request.body()
    sig_header = request.headers.get("stripe-signature")
    if not sig_header:
        raise HTTPException(status_code=400, detail="Missing Stripe-Signature header")

    # 1) 署名検証してイベントを復元
    try:
        event = stripe.Webhook.construct_event(
            payload=payload,
            sig_header=sig_header,
            secret=_require_env("STRIPE_WEBHOOK_SECRET"),
        )
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid payload")
    except stripe.error.SignatureVerificationError:
        raise HTTPException(status_code=400, detail="Invalid signature")
    except Exception:
        raise HTTPException(status_code=500, detail="Webhook verification failed")

    event_type = event.get("type")
    obj = (event.get("data") or {}).get("object") or {}

    try:
        # A) 初回課金完了（Checkout）→ subscription を取得してDBへ（確実）
        if event_type == "checkout.session.completed":
            user_id = (obj.get("metadata") or {}).get("user_id")
            customer_id = obj.get("customer")
            subscription_id = obj.get("subscription")

            if subscription_id:
                _set_stripe_api_key()
                sub = stripe.Subscription.retrieve(subscription_id)

                subsvc.upsert_from_stripe_subscription(
                    sb,
                    user_id=user_id,
                    customer_id=customer_id or sub.get("customer"),
                    subscription_id=sub.get("id"),
                    status=sub.get("status"),
                    current_period_start=sub.get("current_period_start"),
                    current_period_end=sub.get("current_period_end"),
                    cancel_at_period_end=sub.get("cancel_at_period_end"),
                    canceled_at=sub.get("canceled_at"),
                )

        # B) サブスク作成/更新/解約
        elif event_type in {
            "customer.subscription.created",
            "customer.subscription.updated",
            "customer.subscription.deleted",
        }:
            user_id = (obj.get("metadata") or {}).get("user_id")
            customer_id = obj.get("customer")
            subscription_id = obj.get("id")

            subsvc.upsert_from_stripe_subscription(
                sb,
                user_id=user_id,
                customer_id=customer_id,
                subscription_id=subscription_id,
                status=obj.get("status"),
                current_period_start=obj.get("current_period_start"),
                current_period_end=obj.get("current_period_end"),
                cancel_at_period_end=obj.get("cancel_at_period_end"),
                canceled_at=obj.get("canceled_at"),
            )

        # C) 支払い成功/失敗（必要なら）
        elif event_type in {"invoice.payment_succeeded", "invoice.payment_failed"}:
            customer_id = obj.get("customer")
            subscription_id = obj.get("subscription")

            if subscription_id:
                _set_stripe_api_key()
                sub = stripe.Subscription.retrieve(subscription_id)
                user_id = (sub.get("metadata") or {}).get("user_id")

                subsvc.upsert_from_stripe_subscription(
                    sb,
                    user_id=user_id,
                    customer_id=customer_id or sub.get("customer"),
                    subscription_id=sub.get("id"),
                    status=sub.get("status"),
                    current_period_start=sub.get("current_period_start"),
                    current_period_end=sub.get("current_period_end"),
                    cancel_at_period_end=sub.get("cancel_at_period_end"),
                    canceled_at=sub.get("canceled_at"),
                )

        # D) それ以外は無視（200返すのが大事）
        else:
            pass

    except HTTPException:
        raise
    except Exception as e:
        # webhookはStripeがリトライするので、500を返すと再送される
        raise HTTPException(status_code=500, detail=f"Webhook handler failed: {e}")

    return {"received": True, "type": event_type}


# ko
