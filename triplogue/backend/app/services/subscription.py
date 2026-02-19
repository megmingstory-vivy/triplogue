from __future__ import annotations

from supabase import Client


def upsert_from_stripe_subscription(
    sb: Client,
    *,
    user_id: str | None,
    customer_id: str | None,
    subscription_id: str | None,
    status: str | None,
    current_period_start: int | None,
    current_period_end: int | None,
    cancel_at_period_end: bool | None,
    canceled_at: int | None,
) -> None:
    # TODO: subscriptions テーブルへ upsert 実装
    # ひとまず import エラー回避＆テスト用に pass
    return
