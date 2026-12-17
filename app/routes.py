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
