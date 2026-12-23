import base64

import httpx
import pytest
from httpx import ASGITransport, AsyncClient

from app import storage
from app.main import create_app
from app.replay import filter_headers, replay_request



def test_filter_headers_strips_hop_by_hop_and_host() -> None:
    headers = {
        "Host": "example.com",
        "Content-Length": "3",
        "Connection": "keep-alive, x-hop",
        "X-Hop": "1",
        "X-Keep": "ok",
    }
    out = filter_headers(headers)
    assert "Host" not in out and "host" not in out
    assert "Content-Length" not in out
    assert "Connection" not in out
    assert "X-Hop" not in out
    assert out["X-Keep"] == "ok"


@pytest.mark.asyncio
@pytest.mark.parametrize("target_url", ["http://localhost:9999/echo", "http://127.0.0.1:9999/echo"])
async def test_replay_allows_localhost_targets(target_url: str) -> None:
    seen: dict = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["url"] = str(request.url)
        return httpx.Response(200, content=b"ok")

    result = await replay_request(
        {"method": "GET", "headers": {}, "body_base64": ""},
        target_url,
        transport=httpx.MockTransport(handler),
    )
    assert result["status_code"] == 200
    assert seen["url"] == target_url


@pytest.mark.asyncio
async def test_replay_request_sends_captured_body() -> None:
    seen: dict = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["method"] = request.method
        seen["body"] = request.content
        seen["x-test"] = request.headers.get("x-test")
        seen["host"] = request.headers.get("host")
        return httpx.Response(201, json={"ok": True})

    transport = httpx.MockTransport(handler)
    record = {
        "method": "POST",
        "headers": {"host": "old.example", "x-test": "1", "content-length": "999"},
        "body_base64": base64.b64encode(b"hello").decode(),
    }
    result = await replay_request(record, "https://example.com/target", transport=transport)
    assert seen["method"] == "POST"
    assert seen["body"] == b"hello"
    assert seen["x-test"] == "1"
    assert seen["host"] == "example.com"
    assert result["status_code"] == 201


@pytest.mark.asyncio
async def test_replay_allows_custom_body_and_headers_override() -> None:
    seen: dict = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["body"] = request.content
        seen["x-test"] = request.headers.get("x-test")
        return httpx.Response(200, content=b"done")

    record = {
        "method": "POST",
        "headers": {"x-test": "original"},
        "body_base64": base64.b64encode(b"original").decode(),
    }
    result = await replay_request(
        record,
        "https://example.com/target",
        headers={"x-test": "override"},
        body=b"changed",
        transport=httpx.MockTransport(handler),
    )
    assert seen["body"] == b"changed"
    assert seen["x-test"] == "override"
    assert base64.b64decode(result["body_base64"]) == b"done"


@pytest.mark.asyncio
async def test_replay_response_within_limit() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, content=b"abc")

    result = await replay_request(
        {"method": "GET", "headers": {}, "body_base64": ""},
        "https://example.com/ok",
        transport=httpx.MockTransport(handler),
    )
    assert result["body_size"] == 3
    assert base64.b64decode(result["body_base64"]) == b"abc"


@pytest.mark.asyncio
async def test_replay_response_exceeding_limit_fails_cleanly(monkeypatch: pytest.MonkeyPatch) -> None:
    import app.replay as replay_module

    monkeypatch.setattr(replay_module, "MAX_REPLAY_RESPONSE_BYTES", 4)

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, content=b"12345")

    with pytest.raises(ValueError, match="size limit"):
        await replay_request(
            {"method": "GET", "headers": {}, "body_base64": ""},
            "https://example.com/big",
            transport=httpx.MockTransport(handler),
        )


@pytest.mark.asyncio
async def test_replay_endpoint() -> None:
    app = create_app()

    async def fake_replay(record, target_url, *, headers=None, body=None, transport=None):
        return {"status_code": 200, "headers": {}, "body_base64": "", "body_size": 0, "seen_url": target_url}

    import app.routes as routes

    original = routes.replay.replay_request
    routes.replay.replay_request = fake_replay  # type: ignore[assignment]
    try:
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            hook_id = (await client.post("/api/hooks")).json()["id"]
            await client.post(f"/hook/{hook_id}", content=b"hi")
            req_id = (await client.get(f"/api/hooks/{hook_id}/requests")).json()[0]["id"]
            resp = await client.post(f"/api/requests/{req_id}/replay", json={"target_url": "https://example.com/x"})
        assert resp.status_code == 200
        assert resp.json()["seen_url"] == "https://example.com/x"
    finally:
        routes.replay.replay_request = original  # type: ignore[assignment]
