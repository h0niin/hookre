import base64

import pytest
from httpx import ASGITransport, AsyncClient

from app.main import create_app


@pytest.mark.asyncio
@pytest.mark.parametrize("method", ["GET", "POST", "PUT", "PATCH", "DELETE"])
async def test_ingest_common_methods(method: str) -> None:
    app = create_app()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        hook_id = (await client.post("/api/hooks")).json()["id"]
        resp = await client.request(method, f"/hook/{hook_id}", content=b"hello")
    assert resp.status_code == 200


@pytest.mark.asyncio
async def test_ingest_unknown_hook_returns_404() -> None:
    app = create_app()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.post("/hook/nope", content=b"x")
    assert resp.status_code == 404


@pytest.mark.asyncio
async def test_captured_request_is_stored_and_listed() -> None:
    app = create_app()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        hook_id = (await client.post("/api/hooks")).json()["id"]
        await client.post(
            f"/hook/{hook_id}?a=1&a=2&b=3",
            content=b'{"ok":true}',
            headers={"x-test": "yes", "content-type": "application/json"},
        )
        listing = (await client.get(f"/api/hooks/{hook_id}/requests")).json()
        assert len(listing) == 1
        item = listing[0]
        assert item["method"] == "POST"
        assert item["hook_id"] == hook_id
        assert item["query"] == "a=1&a=2&b=3"
        assert ["a", "1"] in item["query_params"]
        assert ["a", "2"] in item["query_params"]
        assert item["headers"]["x-test"] == "yes"
        assert base64.b64decode(item["body_base64"]) == b'{"ok":true}'

        detail = (await client.get(f"/api/requests/{item['id']}")).json()
        assert detail["id"] == item["id"]


@pytest.mark.asyncio
async def test_ingest_body_within_limit_is_captured_exactly() -> None:
    app = create_app()
    transport = ASGITransport(app=app)
    body = b"a" * 1024
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        hook_id = (await client.post("/api/hooks")).json()["id"]
        resp = await client.post(f"/hook/{hook_id}", content=body)
        assert resp.status_code == 200
        item = (await client.get(f"/api/hooks/{hook_id}/requests")).json()[0]
    assert item["body_size"] == len(body)
    assert base64.b64decode(item["body_base64"]) == body


@pytest.mark.asyncio
async def test_ingest_body_over_limit_returns_413(monkeypatch: pytest.MonkeyPatch) -> None:
    import app.capture as capture_module

    monkeypatch.setattr(capture_module, "MAX_REQUEST_BODY_BYTES", 8)
    app = create_app()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        hook_id = (await client.post("/api/hooks")).json()["id"]
        resp = await client.post(f"/hook/{hook_id}", content=b"0123456789")
        assert resp.status_code == 413
        assert (await client.get(f"/api/hooks/{hook_id}/requests")).json() == []
