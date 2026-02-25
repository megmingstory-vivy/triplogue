# backend/app/routers/stripe_webhook.py

import os

import stripe
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, HTTPException, Request
from supabase import Client, create_client

import app.services.subscription as subsvc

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
    stripe.api_key = _require_env("STRIPE_SECRET_KEY")


def _get_period_ts_from_subscription_obj(obj: dict) -> tuple[int | None, int | None]:
    """
    Stripeのイベントによって subscription直下の current_period_* が無いことがあるので救済する。
    優先順位:
      1) obj.current_period_start/end
      2) obj.items.data[0].current_period_start/end
    """
    cps = obj.get("current_period_start")
    cpe = obj.get("current_period_end")

    if cps is not None and cpe is not None:
        return cps, cpe

    items = (obj.get("items") or {}).get("data") or []
    first = items[0] if items else {}
    return first.get("current_period_start"), first.get("current_period_end")


def _extract_user_id_from_any(obj: dict) -> str | None:
    """
    user_id を可能な限り拾う。
    - checkout.session.completed: obj.metadata.user_id がある想定
    - subscription系イベント: obj.metadata.user_id（stripe_service.py の subscription_data.metadata）
    - それでも無ければ client_reference_id を拾う
    """
    md = obj.get("metadata") or {}
    user_id = md.get("user_id")
    if user_id:
        return user_id

    # checkout session では client_reference_id に user_id を入れている
    cr = obj.get("client_reference_id")
    if cr:
        return cr

    return None


@router.post("/webhook")
async def handle_stripe_webhook(
    request: Request,
    sb: Client = Depends(_get_sb_admin),
):
    print("あああ")
    payload = await request.body()
    sig_header = request.headers.get("stripe-signature")
    if not sig_header:
        raise HTTPException(status_code=400, detail="Missing Stripe-Signature header")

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
    print("いいい")
    print(event_type)
    obj = (event.get("data") or {}).get("object") or {}

    try:
        # Stripe API を呼ぶ可能性があるので先にセット
        _set_stripe_api_key()

        # A) Checkout完了（初回決済）
        if event_type == "checkout.session.completed":
            user_id = _extract_user_id_from_any(obj)
            customer_id = obj.get("customer")
            subscription_id = obj.get("subscription")

            if subscription_id:
                sub = stripe.Subscription.retrieve(subscription_id)

                # subscription から user_id を補完（checkoutに無い場合）
                if not user_id:
                    user_id = _extract_user_id_from_any(sub)

                cps, cpe = _get_period_ts_from_subscription_obj(sub)

                subsvc.upsert_from_stripe_subscription(
                    sb,
                    user_id=user_id,
                    customer_id=customer_id or sub.get("customer"),
                    subscription_id=sub.get("id"),
                    status=sub.get("status"),
                    current_period_start=cps,
                    current_period_end=cpe,
                    cancel_at_period_end=sub.get("cancel_at_period_end"),
                    canceled_at=sub.get("canceled_at"),
                )

        # B) サブスク状態変化（作成/更新/削除）

        elif event_type in (
            "customer.subscription.created",
            "customer.subscription.updated",
            "customer.subscription.deleted",
        ):
            print("ううう", event_type)
            user_id = _extract_user_id_from_any(obj)
            customer_id = obj.get("customer")
            subscription_id = obj.get("id")

            cps, cpe = _get_period_ts_from_subscription_obj(obj)

            subsvc.upsert_from_stripe_subscription(
                sb,
                user_id=user_id,
                customer_id=customer_id,
                subscription_id=subscription_id,
                status=obj.get("status"),
                current_period_start=cps,
                current_period_end=cpe,
                cancel_at_period_end=obj.get("cancel_at_period_end"),
                canceled_at=obj.get("canceled_at"),
            )

        # C) 請求結果（任意）
        elif event_type in ("invoice.payment_succeeded", "invoice.payment_failed"):
            customer_id = obj.get("customer")
            subscription_id = obj.get("subscription")

            if subscription_id:
                sub = stripe.Subscription.retrieve(subscription_id)
                user_id = _extract_user_id_from_any(sub)

                cps, cpe = _get_period_ts_from_subscription_obj(sub)

                subsvc.upsert_from_stripe_subscription(
                    sb,
                    user_id=user_id,
                    customer_id=customer_id or sub.get("customer"),
                    subscription_id=sub.get("id"),
                    status=sub.get("status"),
                    current_period_start=cps,
                    current_period_end=cpe,
                    cancel_at_period_end=sub.get("cancel_at_period_end"),
                    canceled_at=sub.get("canceled_at"),
                )

        else:
            pass

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Webhook handler failed: {e}")

    return {"received": True, "type": event_type}
