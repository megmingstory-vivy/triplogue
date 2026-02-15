# tests/test_photos_import.py
import httpx
import pytest

from app.main import app
from app.routers import photos_import


class _AuthUser:
    def __init__(self, user_id: str):
        self.id = user_id


class _AuthGetUserResult:
    def __init__(self, user_id: str):
        self.user = _AuthUser(user_id)


class _FakeAuth:
    def __init__(self, user_id: str):
        self._user_id = user_id

    def get_user(self, token: str):
        # tokenは内容チェックしない（テストなので）
        return _AuthGetUserResult(self._user_id)


class _FakeTable:
    """
    supabase-py の
      sb.table("pins").insert(...).execute()
      sb.table("trips").update(...).eq(...).execute()
      sb.table("trips").select(...).eq(...).limit(...).execute()
    の “チェーン” を再現するモック
    """

    def __init__(self, name: str, store: dict):
        self.name = name
        self.store = store
        self._eq = {}
        self._pending_insert = None
        self._pending_update = None

    def select(self, *_args, **_kwargs):
        return self

    def insert(self, payload):
        self._pending_insert = payload
        return self  # ← execute() までチェーンできるようにする

    def update(self, payload):
        self._pending_update = payload
        return self  # ← eq() -> execute() までチェーン

    def eq(self, k, v):
        self._eq[k] = v
        return self

    def limit(self, _n):
        return self

    def order(self, *_args, **_kwargs):
        return self

    @property
    def not_(self):
        return self

    def is_(self, *_args, **_kwargs):
        return self

    def execute(self):
        # trips 所有チェック（select...eq(id)...limit...execute）
        if self.name == "trips" and self._pending_update is None:
            trip_id = self._eq.get("id")
            if trip_id == "trip-1":
                return type("R", (), {"data": [{"id": "trip-1", "user_id": "user-1"}]})
            return type("R", (), {"data": []})

        # pins の min occurred_at 参照（select...execute）: 空でOK
        if self.name == "pins" and self._pending_insert is None:
            return type("R", (), {"data": []})

        # pins insert（insert...execute）
        if self.name == "pins" and self._pending_insert is not None:
            self.store.setdefault("pins_inserts", []).append(self._pending_insert)
            return type("R", (), {"data": [{"id": "pin-test-id"}]})

        # trips update（update...eq...execute）: 成功扱い
        if self.name == "trips" and self._pending_update is not None:
            self.store.setdefault("trips_updates", []).append(
                {"where": dict(self._eq), "payload": self._pending_update}
            )
            return type("R", (), {"data": [{"ok": True}]})

        return type("R", (), {"data": []})


class _FakeSB:
    def __init__(self):
        self._store = {}
        self.auth = _FakeAuth("user-1")

    def table(self, name: str):
        return _FakeTable(name, self._store)


@pytest.mark.asyncio
async def test_photos_import_success(monkeypatch):
    # 1) fake supabase を差し込む（service role相当）
    photos_import.set_supabase_client(_FakeSB())

    # 2) download をモック（Public URL からの取得をネット無しで再現）
    async def _fake_download_bytes(url: str) -> bytes:
        return b"fake-image-bytes"

    # 3) Pillow Image.open をモック（EXIF無し扱い）
    class _FakeImg:
        def getexif(self):
            return {}

    def _fake_image_open(_bio):
        return _FakeImg()

    monkeypatch.setattr(photos_import, "_download_bytes", _fake_download_bytes)
    monkeypatch.setattr(photos_import.Image, "open", _fake_image_open)

    # 4) ASGITransport でFastAPIを直接叩く（TestClient互換問題回避）
    transport = httpx.ASGITransport(app=app)

    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.post(
            "/api/trips/trip-1/photos/import",
            headers={"Authorization": "Bearer test-token"},
            json={
                "photos": [
                    {
                        "storage_path": "photos/a.jpg",
                        "public_url": "https://example.com/a.jpg",
                    }
                ]
            },
        )

    assert res.status_code == 200
    body = res.json()
    assert body["success_count"] == 1
    assert body["failed_count"] == 0
    assert len(body["created_pin_ids"]) == 1


@pytest.mark.asyncio
async def test_photos_import_partial_success(monkeypatch):
    photos_import.set_supabase_client(_FakeSB())

    # 1枚目は成功させる
    async def _fake_download_bytes(url: str) -> bytes:
        if "good.jpg" in url:
            return b"fake-image-bytes"
        raise RuntimeError("download_failed status=404")

    class _FakeImg:
        def getexif(self):
            return {}

    def _fake_image_open(_bio):
        return _FakeImg()

    monkeypatch.setattr(photos_import, "_download_bytes", _fake_download_bytes)
    monkeypatch.setattr(photos_import.Image, "open", _fake_image_open)

    transport = httpx.ASGITransport(app=app)

    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.post(
            "/api/trips/trip-1/photos/import",
            headers={"Authorization": "Bearer test-token"},
            json={
                "photos": [
                    {
                        "storage_path": "photos/good.jpg",
                        "public_url": "https://example.com/good.jpg",
                    },
                    {
                        "storage_path": "photos/bad.jpg",
                        "public_url": "https://example.com/bad.jpg",
                    },
                ]
            },
        )

    assert res.status_code == 200
    body = res.json()

    assert body["success_count"] == 1
    assert body["failed_count"] == 1
    assert len(body["created_pin_ids"]) == 1
    assert len(body["failed"]) == 1
