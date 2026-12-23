import pytest
from httpx import ASGITransport, AsyncClient

from app import storage
from app.main import create_app


@pytest.mark.asyncio
async def test_create_hook_returns_id() -> None:
    app = create_app()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.post("/api/hooks")
    assert resp.status_code == 201
    data = resp.json()
    assert isinstance(data["id"], str)
    assert len(data["id"]) > 0


@pytest.mark.asyncio
async def test_hook_ids_are_unique() -> None:
    app = create_app()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        ids = {(await client.post("/api/hooks")).json()["id"] for _ in range(20)}
    assert len(ids) == 20


@pytest.mark.asyncio
async def test_redis_keys_have_ttl(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(storage, "DATA_TTL_SECONDS", 60)
    hook_id = (await storage.create_hook())["id"]
    record = await storage.save_request(hook_id, {"marker": "m"})
    client = storage.get_client()

    assert 0 < await client.ttl(f"hook:{hook_id}") <= 60
    assert 0 < await client.ttl(f"hook:{hook_id}:requests") <= 60
    assert 0 < await client.ttl(f"request:{record['id']}") <= 60


@pytest.mark.asyncio
async def test_history_is_limited(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(storage, "MAX_REQUESTS_PER_HOOK", 3)
    hook_id = (await storage.create_hook())["id"]

    for i in range(5):
        await storage.save_request(hook_id, {"marker": str(i)})

    items = await storage.get_hook_requests(hook_id)
    assert items is not None
    assert [item["marker"] for item in items] == ["4", "3", "2"]
