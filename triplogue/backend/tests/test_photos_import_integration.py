import base64
import json
import os

import httpx
import pytest
from supabase import create_client

from app.main import app
from app.routers import photos_import


# storageだけモック
class _NoopStorageBucket:
    def upload(self, path: str, file: bytes, file_options=None):
        return {"ok": True, "path": path}


class _NoopStorage:
    def from_(self, bucket_name: str):
        return _NoopStorageBucket()


class _SBWrapper:
    def __init__(self, real_sb):
        self._real = real_sb
        self.auth = real_sb.auth
        self.storage = _NoopStorage()

    def table(self, name: str):
        return self._real.table(name)


class _FakeImg:
    def __init__(self, exif: dict):
        self._exif = exif
        self.format = "JPEG"

    def load(self):
        return None

    def getexif(self):
        return self._exif


def _jwt_sub(token: str) -> str:
    parts = token.split(".")
    if len(parts) < 2:
        raise ValueError("invalid jwt")
    payload_b64 = parts[1]
    payload_b64 += "=" * (-len(payload_b64) % 4)
    payload = json.loads(base64.urlsafe_b64decode(payload_b64.encode("utf-8")))
    sub = payload.get("sub")
    if not sub:
        raise ValueError("jwt has no sub")
    return sub


@pytest.mark.asyncio
async def test_photos_import_integration_offsettimeoriginal_real_db(monkeypatch):
    supabase_url = os.environ.get("SUPABASE_URL")
    service_role_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or os.environ.get(
        "SERVICE_ROLE_KEY"
    )
    test_user_jwt = os.environ.get("TEST_USER_JWT")
    test_trip_id = os.environ.get("TEST_TRIP_ID")

    if not supabase_url or not service_role_key:
        pytest.skip(
            "SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY(SERVICE_ROLE_KEY) not set"
        )
    if not test_user_jwt:
        pytest.skip("TEST_USER_JWT not set")
    if not test_trip_id:
        pytest.skip("TEST_TRIP_ID not set (set an existing trip id owned by this user)")

    test_user_id = _jwt_sub(test_user_jwt)

    real_sb = create_client(supabase_url, service_role_key)
    sb = _SBWrapper(real_sb)
    photos_import.set_supabase_client(sb)

    # 事前に「そのtripが本当にこのユーザーのものか」チェック（安全）
    trip = (
        real_sb.table("trips")
        .select("id,user_id")
        .eq("id", test_trip_id)
        .limit(1)
        .execute()
        .data
    )
    assert trip and trip[0]["user_id"] == test_user_id, (
        "TEST_TRIP_ID is not owned by TEST_USER_JWT user"
    )

    # downloadモック
    async def _fake_download_bytes(url: str) -> bytes:
        return b"fake-image-bytes"

    monkeypatch.setattr(photos_import, "_download_bytes", _fake_download_bytes)

    # OffsetTimeOriginal付きEXIF
    exif = {
        "DateTimeOriginal": "2026:02:24 21:30:00",
        "OffsetTimeOriginal": "+09:00",
    }

    def _fake_image_open(_bio):
        return _FakeImg(exif)

    monkeypatch.setattr(photos_import.Image, "open", _fake_image_open)

    # w1200生成モック
    def _fake_make_w1200_jpeg(_img):
        return b"fake-w1200-jpeg"

    monkeypatch.setattr(photos_import, "_make_w1200_jpeg", _fake_make_w1200_jpeg)

    pin_id = None
    try:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(
            transport=transport, base_url="http://test"
        ) as client:
            res = await client.post(
                f"/api/trips/{test_trip_id}/photos/import",
                headers={"Authorization": f"Bearer {test_user_jwt}"},
                json={
                    "photos": [
                        {
                            "storage_path": "photos/offset.jpg",
                            "public_url": "https://example.com/offset.jpg",
                        }
                    ],
                    "one_liner": "test",
                },
            )

        assert res.status_code == 200, res.text
        body = res.json()
        assert body["success_count"] == 1
        assert body["failed_count"] == 0

        pin_id = body["created_pin_ids"][0]

        row = (
            real_sb.table("pins")
            .select("id,occurred_at,day_index,time_bucket")
            .eq("id", pin_id)
            .limit(1)
            .execute()
            .data[0]
        )

        occurred_at = row.get("occurred_at")
        assert occurred_at is not None
        s = str(occurred_at)
        assert s.endswith("+00:00") or s.endswith("Z")

        assert row.get("time_bucket") == "evening"
        assert (
            row.get("day_index") is not None
        )  # 既存tripに既にpinがある場合 1とは限らないので Noneでないを確認

    finally:
        if pin_id:
            try:
                real_sb.table("pins").delete().eq("id", pin_id).execute()
            except Exception:
                pass
