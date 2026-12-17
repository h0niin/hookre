import base64

from fastapi import Request


async def capture_request(request: Request) -> dict:
    body = await request.body()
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
