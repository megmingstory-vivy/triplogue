import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.routers.trip_generation import (
    router,  # ←これを使う
    ensure_access_and_maybe_stamp,
    get_sb,
)
from app.dep.auth import get_current_user

# ----------------------------
# Fake Supabase（最低限）
# ----------------------------
class FakeResponse:
    def __init__(self, data=None, count=None):
        self.data = data
        self.count = count


class FakeQuery:
    def __init__(self, sb, table_name: str):
        self.sb = sb
        self.table_name = table_name
        self.filters = []
        self._count_exact = False
        self._pending_update_values = None

    def select(self, *_cols, count=None):
        if count == "exact":
            self._count_exact = True
        return self

    def eq(self, col, val):
        self.filters.append(("eq", col, val))
        return self

    def in_(self, col, vals):
        self.filters.append(("in", col, tuple(vals)))
        return self

    def gt(self, col, val):  # ★追加
        self.filters.append(("gt", col, val))
        return self

    def limit(self, *_args, **_kwargs):
        return self

    def order(self, *_args, **_kwargs):
        return self

    def maybe_single(self):
        return self

    def update(self, values: dict):
        self._pending_update_values = values
        return self

    def execute(self):
        # update がある場合は更新して返す
        if self._pending_update_values is not None:
            rows = self.sb._filter(self.table_name, self.filters)
            for r in rows:
                r.update(self._pending_update_values)

            self._pending_update_values = None

            if len(rows) == 0:
                return FakeResponse(data=None)
            if len(rows) == 1:
                return FakeResponse(data=rows[0])
            return FakeResponse(data=rows)

        rows = self.sb._filter(self.table_name, self.filters)

        if self._count_exact:
            return FakeResponse(data=rows, count=len(rows))

        if self.table_name == "trips":
            if len(rows) == 0:
                return FakeResponse(data=None)
            if len(rows) == 1:
                return FakeResponse(data=rows[0])

        return FakeResponse(data=rows)


class FakeSupabase:
    def __init__(self, trips=None, subscriptions=None, pins=None):
        self.trips = trips or []
        self.subscriptions = subscriptions or []
        self.pins = pins or []

    def table(self, name: str):
        return FakeQuery(self, name)

    def _filter(self, table: str, filters):
        rows = list(getattr(self, table))
        for kind, col, val in filters:
            if kind == "eq":
                rows = [r for r in rows if r.get(col) == val]
            elif kind == "in":
                rows = [r for r in rows if r.get(col) in val]
            elif kind == "gt":  # ★追加
                rows = [
                    r
                    for r in rows
                    if r.get(col) is not None and str(r.get(col)) > str(val)
                ]
        return rows


class FakeSupabase:
    def __init__(self, trips=None, subscriptions=None, pins=None):
        self.trips = trips or []
        self.subscriptions = subscriptions or []
        self.pins = pins or []

    def table(self, name: str):
        return FakeQuery(self, name)

    def _filter(self, table: str, filters):
        rows = list(getattr(self, table))
        for kind, col, val in filters:
            if kind == "eq":
                rows = [r for r in rows if r.get(col) == val]
            elif kind == "in":
                rows = [r for r in rows if r.get(col) in val]
        return rows


# ----------------------------
# 共通fixture
# ----------------------------
@pytest.fixture
def app():
    a = FastAPI()
    a.include_router(router)  
    return a


@pytest.fixture
def client(app):
    return TestClient(app)


def override_user():
    return {"id": "user_1", "email": "u1@example.com"}


# =========================================================
# ① ルールテスト（ロジックだけ）
# 「無料枠が残ってるなら is_free_readable を刻印して通す」
# =========================================================
def test_rule_free_slot_stamps_is_free_readable():
    sb = FakeSupabase(
        trips=[
            # これが対象trip（最初は無料解放されてない）
            {"id": "trip_1", "user_id": "user_1", "is_free_readable": False},
            # すでに無料枠を使ってるtripが「1件だけ」ある想定（まだ枠あり）
            {"id": "trip_free_1", "user_id": "user_1", "is_free_readable": True},
        ],
        subscriptions=[],  # サブスクなし
    )

    trip = {"id": "trip_1", "user_id": "user_1", "is_free_readable": False}

    allowed, stamped_trip = ensure_access_and_maybe_stamp(sb, "user_1", trip)

    assert allowed is True
    # 刻印された結果、is_free_readable=True になるはず
    assert stamped_trip["is_free_readable"] is True


# =========================================================
# ② APIテスト（HTTPで叩く）
# 「無料枠2件使い切り & サブスク無しなら /read が 402」
# =========================================================
def test_api_read_returns_402_when_no_free_and_no_sub(client, app):
    sb = FakeSupabase(
        trips=[
            # すでに無料枠2件使い切り
            {"id": "tA", "user_id": "user_1", "is_free_readable": True},
            {"id": "tB", "user_id": "user_1", "is_free_readable": True},
            # 今回読もうとするtrip（無料ではない）
            {
                "id": "trip_2",
                "user_id": "user_1",
                "status": "archived",
                "title": "t2",
                "generated_text": "hello",
                "generated_at": "2026-02-01T00:00:00+00:00",
                "last_material_at": "2026-02-01T00:00:00+00:00",
                "is_free_readable": False,
            },
        ],
        subscriptions=[],  # サブスクなし
        pins=[],
    )

    # Depends override（認証とsbをテスト用に差し替える）
    app.dependency_overrides[get_current_user] = override_user
    app.dependency_overrides[get_sb] = lambda: sb

    r = client.get("/api/trips/trip_2/read")
    assert r.status_code == 402
    assert r.json()["detail"] == "Subscription required"