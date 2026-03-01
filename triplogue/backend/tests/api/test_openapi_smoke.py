import pytest


@pytest.mark.asyncio
async def test_openapi_json_is_available(api_client):
    res = await api_client.get("/openapi.json")
    assert res.status_code == 200
