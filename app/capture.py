import base64

from fastapi import HTTPException, Request

MAX_REQUEST_BODY_BYTES = 1024 * 1024


async def read_request_body(request: Request, max_bytes: int | None = None) -> bytes:
    limit = MAX_REQUEST_BODY_BYTES if max_bytes is None else max_bytes
    chunks: list[bytes] = []
    size = 0
    stream = request.stream()
    async for chunk in stream:
        size += len(chunk)
        if size > limit:
            await stream.aclose()
            raise HTTPException(status_code=413, detail="Request body too large")
        chunks.append(chunk)
    return b"".join(chunks)


async def capture_request(request: Request) -> dict:
    body = await read_request_body(request)
    return {
        "method": request.method,
        "url": str(request.url),
        "path": request.url.path,
        "query": request.url.query,
        "query_params": list(request.query_params.multi_items()),
        "headers": dict(request.headers),
        "content_type": request.headers.get("content-type"),
        "body_base64": base64.b64encode(body).decode("ascii"),
        "body_size": len(body),
    }
