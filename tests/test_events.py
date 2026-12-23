import pytest
from httpx import ASGITransport, AsyncClient

from app import storage
from app.events import EventBus
from app.main import create_app



@pytest.mark.asyncio
async def test_publish_delivers_to_subscriber() -> None:
    bus = EventBus()
    q = bus.subscribe("h1")
    await bus.publish("h1", {"type": "request_received", "request_id": "r1"})
    event = q.get_nowait()
    assert event["request_id"] == "r1"
    bus.unsubscribe("h1", q)


@pytest.mark.asyncio
async def test_publish_to_multiple_subscribers() -> None:
    bus = EventBus()
    q1 = bus.subscribe("h1")
    q2 = bus.subscribe("h1")
    await bus.publish("h1", {"type": "request_received", "request_id": "r1"})
    assert q1.get_nowait()["request_id"] == "r1"
    assert q2.get_nowait()["request_id"] == "r1"
    bus.unsubscribe("h1", q1)
    bus.unsubscribe("h1", q2)


@pytest.mark.asyncio
async def test_unsubscribe_stops_delivery() -> None:
    bus = EventBus()
    q = bus.subscribe("h1")
    bus.unsubscribe("h1", q)
    await bus.publish("h1", {"type": "request_received", "request_id": "r1"})
    assert q.empty()


@pytest.mark.asyncio
async def test_overflow_signals_resync() -> None:
    bus = EventBus()
    q = bus.subscribe("h1")
    for i in range(101):
        await bus.publish("h1", {"type": "request_received", "request_id": str(i)})
    items = [q.get_nowait() for _ in range(q.qsize())]
    assert any(it["type"] == "resync_required" for it in items)
    bus.unsubscribe("h1", q)


@pytest.mark.asyncio
async def test_sse_unknown_hook_returns_404() -> None:
    app = create_app()
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.get("/api/hooks/nope/events")
    assert resp.status_code == 404
