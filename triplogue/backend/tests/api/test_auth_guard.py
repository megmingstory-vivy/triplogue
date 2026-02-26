import pytest

import app.routers.trips as trips


@pytest.mark.asyncio
async def test_get_trips_returns_401_when_unauthenticated(api_client):
    res = await api_client.get("/api/trips")
    assert res.status_code == 401


@pytest.mark.asyncio
async def test_get_trips_returns_200_when_authenticated(api_client, monkeypatch):
    # --- ダミーのSupabase clientを作る ---
    class DummyUser:
        id = "test-user-id"

    class DummyAuth:
        def get_user(self, token: str):
            return type("Res", (), {"user": DummyUser()})()

    class DummyNot:
        def is_(self, *args, **kwargs):
            return DummyTable()

    class DummyTable:
        @property
        def not_(self):
            return DummyNot()

        def select(self, *args, **kwargs):
            return self

        def eq(self, *args, **kwargs):
            return self

        def order(self, *args, **kwargs):
            return self

        def limit(self, *args, **kwargs):
            return self

        def execute(self):
            return type("Res", (), {"data": []})()

    class DummySB:
        auth = DummyAuth()

        def table(self, name: str):
            return DummyTable()

    monkeypatch.setattr(trips, "_sb", DummySB())

    headers = {"Authorization": "Bearer test-token"}
    res = await api_client.get("/api/trips", headers=headers)
    assert res.status_code == 200


@pytest.mark.asyncio
async def test_get_trip_returns_403_when_not_owner(api_client, monkeypatch):
    class DummyUser:
        id = "test-user-id"

    class DummyAuth:
        def get_user(self, token: str):
            return type("Res", (), {"user": DummyUser()})()

    class DummyTable:
        def select(self, *args, **kwargs):
            return self

        def eq(self, *args, **kwargs):
            return self

        def limit(self, *args, **kwargs):
            return self

        def execute(self):
            # 👇 他人のtripを返す
            return type(
                "Res",
                (),
                {
                    "data": [
                        {"id": "trip-1", "user_id": "someone-else", "status": "active"}
                    ]
                },
            )()

    class DummySB:
        auth = DummyAuth()

        def table(self, name: str):
            return DummyTable()

    monkeypatch.setattr(trips, "_sb", DummySB())

    headers = {"Authorization": "Bearer test-token"}
    res = await api_client.get("/api/trips/trip-1", headers=headers)
    assert res.status_code == 403


@pytest.mark.asyncio
async def test_get_trip_returns_404_when_not_found(api_client, monkeypatch):
    class DummyUser:
        id = "test-user-id"

    class DummyAuth:
        def get_user(self, token: str):
            return type("Res", (), {"user": DummyUser()})()

    class DummyTable:
        def select(self, *args, **kwargs):
            return self

        def eq(self, *args, **kwargs):
            return self

        def limit(self, *args, **kwargs):
            return self

        def execute(self):
            # 👇 Tripが存在しないケース
            return type("Res", (), {"data": []})()

    class DummySB:
        auth = DummyAuth()

        def table(self, name: str):
            return DummyTable()

    monkeypatch.setattr(trips, "_sb", DummySB())

    headers = {"Authorization": "Bearer test-token"}
    res = await api_client.get("/api/trips/nonexistent", headers=headers)
    assert res.status_code == 404


@pytest.mark.asyncio
async def test_create_trip_returns_200(api_client, monkeypatch):
    class DummyUser:
        id = "test-user-id"

    class DummyAuth:
        def get_user(self, token: str):
            return type("Res", (), {"user": DummyUser()})()

    class DummyTable:
        def __init__(self):
            self._mode = "select"

        def select(self, *args, **kwargs):
            self._mode = "select"
            return self

        def eq(self, *args, **kwargs):
            return self

        def order(self, *args, **kwargs):
            return self

        def limit(self, *args, **kwargs):
            return self

        def insert(self, *args, **kwargs):
            self._mode = "insert"
            return self

        def execute(self):
            if self._mode == "insert":
                # insertの結果（idだけ返す）
                return type("Res", (), {"data": [{"id": "new-trip-id"}]})()

            # select/countの結果
            # create_tripは最後に trips を id で select して取り直すので、そこでは1件返してあげる
            return type(
                "Res",
                (),
                {
                    "data": [
                        {
                            "id": "new-trip-id",
                            "user_id": "test-user-id",
                            "status": "active",
                            "title": "旅 #1",
                            "generated_text": None,
                            "generated_at": None,
                            "last_material_at": None,
                        }
                    ],
                    "count": 0,
                },
            )()

    class DummySB:
        auth = DummyAuth()

        def table(self, name: str):
            return DummyTable()

    monkeypatch.setattr(trips, "_sb", DummySB())

    headers = {"Authorization": "Bearer test-token"}
    res = await api_client.post("/api/trips", headers=headers)

    assert res.status_code == 200
    data = res.json()
    assert "trip" in data
    assert data["trip"]["id"] == "new-trip-id"


@pytest.mark.asyncio
async def test_get_active_trip_returns_null_when_no_active(api_client, monkeypatch):
    import app.routers.trips as trips

    class DummyUser:
        id = "test-user-id"

    class DummyAuth:
        def get_user(self, token: str):
            return type("Res", (), {"user": DummyUser()})()

    class DummyTable:
        def select(self, *args, **kwargs):
            return self

        def eq(self, *args, **kwargs):
            return self

        def order(self, *args, **kwargs):
            return self

        def limit(self, *args, **kwargs):
            return self

        def execute(self):
            # active tripが無い
            return type("Res", (), {"data": []})()

    class DummySB:
        auth = DummyAuth()

        def table(self, name: str):
            return DummyTable()

    monkeypatch.setattr(trips, "_sb", DummySB())

    headers = {"Authorization": "Bearer test-token"}
    res = await api_client.get("/api/trips/active", headers=headers)
    assert res.status_code == 200
    assert res.json() == {"trip": None}


@pytest.mark.asyncio
async def test_get_active_trip_returns_trip_when_exists(api_client, monkeypatch):
    import app.routers.trips as trips

    class DummyUser:
        id = "test-user-id"

    class DummyAuth:
        def get_user(self, token: str):
            return type("Res", (), {"user": DummyUser()})()

    class DummyTable:
        def select(self, *args, **kwargs):
            return self

        def eq(self, *args, **kwargs):
            return self

        def order(self, *args, **kwargs):
            return self

        def limit(self, *args, **kwargs):
            return self

        def execute(self):
            # active trip が1件ある
            return type(
                "Res",
                (),
                {
                    "data": [
                        {
                            "id": "active-trip-id",
                            "user_id": "test-user-id",
                            "status": "active",
                            "title": "旅 #1",
                            "generated_text": None,
                            "generated_at": None,
                            "last_material_at": None,
                        }
                    ]
                },
            )()

    class DummySB:
        auth = DummyAuth()

        def table(self, name: str):
            return DummyTable()

    monkeypatch.setattr(trips, "_sb", DummySB())

    headers = {"Authorization": "Bearer test-token"}
    res = await api_client.get("/api/trips/active", headers=headers)
    assert res.status_code == 200

    data = res.json()
    assert data["trip"]["id"] == "active-trip-id"
    assert data["trip"]["status"] == "active"


@pytest.mark.asyncio
async def test_patch_trip_updates_title(api_client, monkeypatch):
    import app.routers.trips as trips

    class DummyUser:
        id = "test-user-id"

    class DummyAuth:
        def get_user(self, token: str):
            return type("Res", (), {"user": DummyUser()})()

    class DummyTable:
        def __init__(self):
            self._mode = "select"
            self._updated = False

        def select(self, *args, **kwargs):
            self._mode = "select"
            return self

        def update(self, *args, **kwargs):
            self._mode = "update"
            self._updated = True
            return self

        def eq(self, *args, **kwargs):
            return self

        def limit(self, *args, **kwargs):
            return self

        def execute(self):
            if self._mode == "update":
                # updateは成功した体で data を返す
                return type("Res", (), {"data": [{"id": "trip-1"}]})()

            # fetch_trip_owned の select "*" で呼ばれる想定
            title = "新しいタイトル" if self._updated else "古いタイトル"
            return type(
                "Res",
                (),
                {
                    "data": [
                        {
                            "id": "trip-1",
                            "user_id": "test-user-id",
                            "status": "active",
                            "title": title,
                            "generated_text": None,
                            "generated_at": None,
                            "last_material_at": None,
                        }
                    ]
                },
            )()

    class DummySB:
        auth = DummyAuth()

        def __init__(self):
            self._table = DummyTable()  # ✅ 使い回す

        def table(self, name: str):
            return self._table

    monkeypatch.setattr(trips, "_sb", DummySB())

    headers = {"Authorization": "Bearer test-token"}
    res = await api_client.patch(
        "/api/trips/trip-1",
        headers=headers,
        json={"title": "新しいタイトル"},
    )
    assert res.status_code == 200
    assert res.json()["trip"]["title"] == "新しいタイトル"
