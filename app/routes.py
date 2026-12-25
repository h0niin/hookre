import asyncio
import json

import httpx
from fastapi import APIRouter, HTTPException, Request, Response
from sse_starlette.sse import EventSourceResponse

from app import capture, replay, storage
from app.events import event_bus

router = APIRouter()


@router.post("/api/hooks", status_code=201)
async def create_hook() -> dict:
    return await storage.create_hook()


@router.api_route("/hook/{hook_id}", methods=["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"])
async def receive_hook(hook_id: str, request: Request) -> Response:
    if await storage.get_hook(hook_id) is None:
        raise HTTPException(status_code=404, detail="Hook not found")
    data = await capture.capture_request(request)
    record = await storage.save_request(hook_id, data)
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
async def list_requests(hook_id: str, method: str | None = None) -> list[dict]:
    requests = await storage.get_hook_requests(hook_id, method=method)
    if requests is None:
        raise HTTPException(status_code=404, detail="Hook not found")
    return requests


@router.get("/api/requests/{request_id}")
async def get_request(request_id: str) -> dict:
    record = await storage.get_request(request_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Request not found")
    return record


@router.get("/api/hooks/{hook_id}/events")
async def hook_events(hook_id: str, request: Request) -> EventSourceResponse:
    if await storage.get_hook(hook_id) is None:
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


@router.post("/api/requests/{request_id}/replay")
async def replay_request(request_id: str, request: Request) -> dict:
    record = await storage.get_request(request_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Request not found")
    payload = await request.json()
    target_url = payload.get("target_url")
    if not isinstance(target_url, str) or not target_url:
        raise HTTPException(status_code=400, detail="target_url is required")

    headers = payload.get("headers")
    if headers is not None and not isinstance(headers, dict):
        raise HTTPException(status_code=400, detail="headers must be an object")

    body = None
    if "body_base64" in payload:
        body_b64 = payload["body_base64"]
        if not isinstance(body_b64, str):
            raise HTTPException(status_code=400, detail="body_base64 must be a string")
        try:
            body = replay.reconstruct_body(body_b64)
        except Exception as exc:
            raise HTTPException(status_code=400, detail="Invalid body_base64") from exc

    try:
        return await replay.replay_request(record, target_url, headers=headers, body=body)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"Replay failed: {exc}") from exc
