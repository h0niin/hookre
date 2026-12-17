from fastapi import APIRouter, HTTPException, Request, Response

from app import capture, storage

router = APIRouter()


@router.post("/api/hooks", status_code=201)
async def create_hook() -> dict:
    return storage.create_hook()


@router.api_route("/hook/{hook_id}", methods=["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"])
async def receive_hook(hook_id: str, request: Request) -> Response:
    if storage.get_hook(hook_id) is None:
        raise HTTPException(status_code=404, detail="Hook not found")
    data = await capture.capture_request(request)
    storage.save_request(hook_id, data)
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
