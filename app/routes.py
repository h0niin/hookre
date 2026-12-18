import asyncio
import json

from fastapi import APIRouter, HTTPException, Request, Response
from sse_starlette.sse import EventSourceResponse

from app import capture, storage
from app.events import event_bus

router = APIRouter()


@router.post("/api/hooks", status_code=201)
async def create_hook() -> dict:
    return storage.create_hook()


@router.api_route("/hook/{hook_id}", methods=["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"])
async def receive_hook(hook_id: str, request: Request) -> Response:
    if storage.get_hook(hook_id) is None:
        raise HTTPException(status_code=404, detail="Hook not found")
    data = await capture.capture_request(request)
    record = storage.save_request(hook_id, data)
    await event_bus.publish(
        hook_id,
        {
            "type": "request_received",
            "hook_id": hook_id,
            "request_id": record["id"],
            "method": record["method"],
            "path": record["path"],
            "timestamp": record["timestamp"],
        },
    )
    return Response(status_code=200)


@router.get("/api/hooks/{hook_id}/requests")
async def list_requests(hook_id: str) -> list[dict]:
    requests = storage.get_hook_requests(hook_id)
    if requests is None:
        raise HTTPException(status_code=404, detail="Hook not found")
    return requests


@router.get("/api/requests/{request_id}")
async def get_request(request_id: str) -> dict:
    record = storage.get_request(request_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Request not found")
    return record


@router.get("/api/hooks/{hook_id}/events")
async def hook_events(hook_id: str, request: Request) -> EventSourceResponse:
    if storage.get_hook(hook_id) is None:
        raise HTTPException(status_code=404, detail="Hook not found")
    queue = event_bus.subscribe(hook_id)

    async def stream():
        try:
            while True:
                if await request.is_disconnected():
                    break
                try:
                    event = await asyncio.wait_for(queue.get(), timeout=15)
                    yield {"event": event["type"], "data": json.dumps(event)}
                except asyncio.TimeoutError:  # noqa: UP041
                    yield {"event": "ping", "data": "{}"}
        finally:
            event_bus.unsubscribe(hook_id, queue)

    return EventSourceResponse(stream())
