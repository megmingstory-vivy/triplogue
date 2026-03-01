from __future__ import annotations

import asyncio

import httpx
import pytest
import pytest_asyncio

from app.main import app


# =========================================
# asyncio event loop（pytest-asyncio安定用）
# =========================================
@pytest.fixture(scope="session")
def event_loop():
    """
    pytest-asyncio 用 event loop。
    Windows / Docker 環境での不安定回避。
    """
    loop = asyncio.new_event_loop()
    yield loop
    loop.close()


# =========================================
# FastAPI in-memory API client
# =========================================
@pytest_asyncio.fixture
async def api_client() -> httpx.AsyncClient:
    """
    FastAPIアプリをネットワーク無しで叩くAsyncClient。
    最新推奨の ASGITransport を使用。
    """
    transport = httpx.ASGITransport(app=app)

    async with httpx.AsyncClient(
        transport=transport,
        base_url="http://test",
        timeout=10.0,
        follow_redirects=True,
    ) as client:
        yield client


# =========================================
# 認証 override 用ユーティリティ
# =========================================
@pytest.fixture
def override_auth():
    """
    get_current_user を差し替えるためのfixture。
    APIテストでJWT検証をスキップする。
    """
    from app.dep.auth import get_current_user

    def _apply(fake_user: dict | None = None):
        if fake_user is None:
            fake_user = {
                "id": "test-user-id",
                "email": "test@example.com",
            }

        async def _fake_user():
            return fake_user

        app.dependency_overrides[get_current_user] = _fake_user

    yield _apply

    # テスト終了後に必ずリセット
    app.dependency_overrides.clear()
