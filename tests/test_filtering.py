import pytest
from httpx import ASGITransport, AsyncClient

from app.main import create_app


async def _listing(hook_id: str, **params: str) -> list[dict]:
    app = create_app()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        return (await client.get(f"/api/hooks/{hook_id}/requests", params=params)).json()


@pytest.mark.asyncio
async def test_filter_by_method() -> None:
    app = create_app()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        hook_id = (await client.post("/api/hooks")).json()["id"]
        await client.post(f"/hook/{hook_id}", content=b'{"a":1}', headers={"content-type": "application/json"})
        await client.put(f"/hook/{hook_id}", content=b'{"b":2}', headers={"content-type": "application/json"})
        await client.delete(f"/hook/{hook_id}")

    listed = await _listing(hook_id, method="POST")
    assert [item["method"] for item in listed] == ["POST"]

    listed = await _listing(hook_id, method="DELETE")
    assert [item["method"] for item in listed] == ["DELETE"]


@pytest.mark.asyncio
async def test_filter_unknown_hook_returns_404() -> None:
    app = create_app()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.get("/api/hooks/nope/requests", params={"method": "POST"})
    assert resp.status_code == 404
