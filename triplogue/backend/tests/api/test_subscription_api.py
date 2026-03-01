import pytest


@pytest.mark.asyncio
async def test_subscription_status_returns_401_when_unauthenticated(api_client):
    res = await api_client.get("/api/subscription/status")
    assert res.status_code == 401


def _mock_auth_ok(monkeypatch):
    """app.dep.auth.get_current_user が通るように sb_anon.auth.get_user をモック"""
    import app.dep.auth as auth

    class DummyUser:
        id = "test-user-id"
        email = "test@example.com"

    monkeypatch.setattr(
        auth.sb_anon.auth,
        "get_user",
        lambda jwt: type("Res", (), {"user": DummyUser()})(),
    )


def _mock_subscription_sb(monkeypatch, *, is_active: bool):
    """app.routers.subscription の _sb_user を差し替えてDBアクセスを止める"""
    import app.routers.subscription as subrouter

    class DummyQuery:
        def select(self, *args, **kwargs):  # sb.table(...).select(...)
            return self

        def limit(self, *args, **kwargs):  # ...limit(1)
            return self

        def execute(self):  # ...execute()
            if is_active:
                # ✅ “確実にactive扱い”される形で返す
                return type(
                    "Res",
                    (),
                    {
                        "data": [
                            {
                                "status": "active",
                                "current_period_end": "2999-01-01T00:00:00Z",
                                "cancel_at_period_end": False,
                            }
                        ]
                    },
                )()

            # ❌ inactive扱い（期限切れ・canceled想定）
            return type(
                "Res",
                (),
                {
                    "data": [
                        {
                            "status": "canceled",
                            "current_period_end": "2000-01-01T00:00:00Z",
                            "cancel_at_period_end": True,
                        }
                    ]
                },
            )()

    class DummySB:
        def table(self, name: str):
            return DummyQuery()

    # ✅ token -> sb を返す関数を丸ごと差し替える
    monkeypatch.setattr(subrouter, "_sb_user", lambda token: DummySB())


@pytest.mark.asyncio
async def test_subscription_status_returns_active_false_when_authenticated(
    api_client, monkeypatch
):
    _mock_auth_ok(monkeypatch)
    _mock_subscription_sb(monkeypatch, is_active=False)

    headers = {"Authorization": "Bearer test-token"}
    res = await api_client.get("/api/subscription/status", headers=headers)

    assert res.status_code == 200
    assert res.json()["subscription_is_active"] is False


@pytest.mark.asyncio
async def test_subscription_status_returns_active_true_when_authenticated(
    api_client, monkeypatch
):
    _mock_auth_ok(monkeypatch)
    _mock_subscription_sb(monkeypatch, is_active=True)

    headers = {"Authorization": "Bearer test-token"}
    res = await api_client.get("/api/subscription/status", headers=headers)

    assert res.status_code == 200
    assert res.json()["subscription_is_active"] is True
