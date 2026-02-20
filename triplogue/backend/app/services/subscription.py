import logging
from datetime import datetime, timezone

from supabase import Client

logger = logging.getLogger(__name__)


def upsert_from_stripe_subscription(
    sb: Client,
    *,
    user_id: str | None,
    customer_id: str,
    subscription_id: str,
    status: str,
    current_period_start: int,
    current_period_end: int,
    cancel_at_period_end: bool = False,
    canceled_at: int | None = None,
):
    try:
        start_dt = datetime.fromtimestamp(
            current_period_start, tz=timezone.utc
        ).isoformat()

        end_dt = datetime.fromtimestamp(current_period_end, tz=timezone.utc).isoformat()

        data = {
            "stripe_customer_id": customer_id,
            "stripe_subscription_id": subscription_id,
            "stripe_subscription_status": status,
            "subscription_start_date": start_dt,
            "subscription_end_date": end_dt,
            "cancel_at_period_end": cancel_at_period_end,
        }

        if user_id:
            query = sb.table("profiles").upsert({**data, "id": user_id}).execute()
        else:
            query = (
                sb.table("profiles")
                .update(data)
                .eq("stripe_customer_id", customer_id)
                .execute()
            )

        return query

    except Exception as e:
        logger.error(f"Error: {e}")
        raise e
