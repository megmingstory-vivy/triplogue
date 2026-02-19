import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

# ★ここをあなたの実際のファイルパスに合わせて修正
# 例: from app.routers import stripe as stripe_router
import app.routers.stripe_webhook as stripe_router


@pytest.fixture
def app(monkeypatch):
    """
    FastAPI app をテスト用に組み立てる。
    - router を include
    - Supabase の Depends を差し替え
    - env をセット
    """
    # 必須ENV（_require_envが参照）
    monkeypatch.setenv("STRIPE_WEBHOOK_SECRET", "whsec_test")
    monkeypatch.setenv("STRIPE_SECRET_KEY", "sk_test_123")
    monkeypatch.setenv("SUPABASE_URL", "http://example.supabase.co")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "service_role_dummy")

    # Supabase admin client 依存の差し替え（本物の create_client を呼ばない）
    dummy_sb = object()

    def _fake_get_sb_admin():
        return dummy_sb

    monkeypatch.setattr(stripe_router, "_get_sb_admin", _fake_get_sb_admin)

    app = FastAPI()
    app.include_router(stripe_router.router)
    return app


@pytest.fixture
def client(app):
    return TestClient(app)


def _set_construct_event(monkeypatch, event_dict=None, exc=None):
    """
    stripe.Webhook.construct_event をモックするヘルパー
    """
    import stripe

    def _fake_construct_event(*args, **kwargs):
        if exc:
            raise exc
        return event_dict

    monkeypatch.setattr(stripe.Webhook, "construct_event", _fake_construct_event)


def _set_subscription_retrieve(monkeypatch, sub_dict):
    """
    stripe.Subscription.retrieve をモック
    """
    import stripe

    def _fake_retrieve(subscription_id):
        return sub_dict

    monkeypatch.setattr(stripe.Subscription, "retrieve", _fake_retrieve)


def test_missing_signature_header_returns_400(client):
    res = client.post("/api/stripe/webhook", data=b"{}")
    assert res.status_code == 400
    assert res.json()["detail"] == "Missing Stripe-Signature header"


def test_invalid_payload_returns_400(client, monkeypatch):
    # construct_event が ValueError を投げる = payload不正
    _set_construct_event(monkeypatch, exc=ValueError("bad payload"))

    res = client.post(
        "/api/stripe/webhook",
        data=b"not-json",
        headers={"stripe-signature": "t=1,v1=xxx"},
    )
    assert res.status_code == 400
    assert res.json()["detail"] == "Invalid payload"


def test_invalid_signature_returns_400(client, monkeypatch):
    import stripe

    _set_construct_event(
        monkeypatch, exc=stripe.error.SignatureVerificationError("msg", "sig")
    )

    res = client.post(
        "/api/stripe/webhook",
        data=b"{}",
        headers={"stripe-signature": "t=1,v1=bad"},
    )
    assert res.status_code == 400
    assert res.json()["detail"] == "Invalid signature"


def test_other_event_returns_200_and_no_upsert(client, monkeypatch):
    # upsert が呼ばれないことを確認
    called = {"n": 0}

    def _fake_upsert(*args, **kwargs):
        called["n"] += 1

    monkeypatch.setattr(
        stripe_router.subsvc, "upsert_from_stripe_subscription", _fake_upsert
    )

    # 対象外イベント
    event = {
        "type": "product.created",
        "data": {"object": {}},
    }
    _set_construct_event(monkeypatch, event_dict=event)

    res = client.post(
        "/api/stripe/webhook",
        data=b"{}",
        headers={"stripe-signature": "t=1,v1=ok"},
    )
    assert res.status_code == 200
    assert res.json()["received"] is True
    assert res.json()["type"] == "product.created"
    assert called["n"] == 0


def test_checkout_session_completed_calls_upsert(client, monkeypatch):
    # upsert 呼び出しを検証
    called = {"args": None, "kwargs": None}

    def _fake_upsert(*args, **kwargs):
        called["args"] = args
        called["kwargs"] = kwargs

    monkeypatch.setattr(
        stripe_router.subsvc, "upsert_from_stripe_subscription", _fake_upsert
    )

    # checkout.session.completed は subscription_id が入る想定
    event = {
        "type": "checkout.session.completed",
        "data": {
            "object": {
                "metadata": {"user_id": "user_123"},
                "customer": "cus_abc",
                "subscription": "sub_001",
            }
        },
    }
    _set_construct_event(monkeypatch, event_dict=event)

    # retrieve の戻り（Stripe subscription）
    _set_subscription_retrieve(
        monkeypatch,
        sub_dict={
            "id": "sub_001",
            "customer": "cus_abc",
            "status": "active",
            "current_period_start": 111,
            "current_period_end": 222,
            "cancel_at_period_end": False,
            "canceled_at": None,
        },
    )

    res = client.post(
        "/api/stripe/webhook",
        data=b"{}",
        headers={"stripe-signature": "t=1,v1=ok"},
    )
    assert res.status_code == 200

    assert called["kwargs"] is not None
    assert called["kwargs"]["user_id"] == "user_123"
    assert called["kwargs"]["customer_id"] == "cus_abc"
    assert called["kwargs"]["subscription_id"] == "sub_001"
    assert called["kwargs"]["status"] == "active"


def test_customer_subscription_updated_calls_upsert(client, monkeypatch):
    called = {"kwargs": None}

    def _fake_upsert(*args, **kwargs):
        called["kwargs"] = kwargs

    monkeypatch.setattr(
        stripe_router.subsvc, "upsert_from_stripe_subscription", _fake_upsert
    )

    event = {
        "type": "customer.subscription.updated",
        "data": {
            "object": {
                "id": "sub_999",
                "customer": "cus_z",
                "metadata": {"user_id": "user_z"},
                "status": "trialing",
                "current_period_start": 100,
                "current_period_end": 200,
                "cancel_at_period_end": True,
                "canceled_at": None,
            }
        },
    }
    _set_construct_event(monkeypatch, event_dict=event)

    res = client.post(
        "/api/stripe/webhook",
        data=b"{}",
        headers={"stripe-signature": "t=1,v1=ok"},
    )
    assert res.status_code == 200

    assert called["kwargs"]["user_id"] == "user_z"
    assert called["kwargs"]["subscription_id"] == "sub_999"
    assert called["kwargs"]["status"] == "trialing"


def test_invoice_payment_succeeded_calls_upsert(client, monkeypatch):
    called = {"kwargs": None}

    def _fake_upsert(*args, **kwargs):
        called["kwargs"] = kwargs

    monkeypatch.setattr(
        stripe_router.subsvc, "upsert_from_stripe_subscription", _fake_upsert
    )

    event = {
        "type": "invoice.payment_succeeded",
        "data": {"object": {"customer": "cus_1", "subscription": "sub_1"}},
    }
    _set_construct_event(monkeypatch, event_dict=event)

    _set_subscription_retrieve(
        monkeypatch,
        sub_dict={
            "id": "sub_1",
            "customer": "cus_1",
            "status": "active",
            "current_period_start": 10,
            "current_period_end": 20,
            "cancel_at_period_end": False,
            "canceled_at": None,
            "metadata": {"user_id": "user_1"},
        },
    )

    res = client.post(
        "/api/stripe/webhook",
        data=b"{}",
        headers={"stripe-signature": "t=1,v1=ok"},
    )
    assert res.status_code == 200

    assert called["kwargs"]["user_id"] == "user_1"
    assert called["kwargs"]["subscription_id"] == "sub_1"
