# app/services/subscription.py

import logging
from datetime import datetime, timezone

from supabase import Client

logger = logging.getLogger(__name__)


def _to_iso(ts: int | None):
    if ts is None:
        return None
    return datetime.fromtimestamp(ts, tz=timezone.utc).isoformat()


def upsert_from_stripe_subscription(
    sb: Client,
    *,
    user_id: str | None,
    customer_id: str,
    subscription_id: str,
    status: str,
    current_period_start: int | None,
    current_period_end: int | None,
    cancel_at_period_end: bool = False,
    canceled_at: int | None = None,
):
    data = {
        "provider": "stripe",
        "provider_customer_id": customer_id,
        "provider_subscription_id": subscription_id,
        "status": status,
        "current_period_start": _to_iso(current_period_start),
        "current_period_end": _to_iso(current_period_end),
        "cancel_at_period_end": cancel_at_period_end,
    }

    try:
        if user_id:
            return (
                sb.table("subscriptions")
                .upsert({**data, "user_id": user_id}, on_conflict="user_id")
                .execute()
            )
        else:
            return (
                sb.table("subscriptions")
                .update(data)
                .eq("provider_customer_id", customer_id)
                .execute()
            )

    except Exception as e:
        logger.exception("Failed to upsert subscription")
        raise e
