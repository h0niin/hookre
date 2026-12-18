import base64

import httpx

HOP_BY_HOP = {
    "connection",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "te",
    "trailer",
    "transfer-encoding",
    "upgrade",
    "host",
    "content-length",
}
MAX_REPLAY_RESPONSE_BYTES = 1024 * 1024


def filter_headers(headers: dict[str, str]) -> dict[str, str]:
    connection = next((v for k, v in headers.items() if k.lower() == "connection"), "")
    named = {h.strip().lower() for h in connection.split(",") if h.strip()}
    blocked = HOP_BY_HOP | named
    return {k: v for k, v in headers.items() if k.lower() not in blocked}


def reconstruct_body(body_base64: str) -> bytes:
    return base64.b64decode(body_base64.encode("ascii"))


async def replay_request(
    record: dict,
    target_url: str,
    *,
    headers: dict[str, str] | None = None,
    body: bytes | None = None,
    transport: httpx.AsyncBaseTransport | None = None,
) -> dict:
    out_headers = filter_headers(headers if headers is not None else record.get("headers", {}))
    out_body = body if body is not None else reconstruct_body(record.get("body_base64", ""))
    async with (
        httpx.AsyncClient(follow_redirects=False, timeout=10.0, transport=transport) as client,
        client.stream(record["method"], target_url, headers=out_headers, content=out_body) as resp,
    ):
        chunks: list[bytes] = []
        size = 0
        async for chunk in resp.aiter_bytes():
            size += len(chunk)
            if size > MAX_REPLAY_RESPONSE_BYTES:
                raise ValueError("Replay response exceeded size limit")
            chunks.append(chunk)
        body_bytes = b"".join(chunks)
        return {
            "status_code": resp.status_code,
            "headers": dict(resp.headers),
            "body_base64": base64.b64encode(body_bytes).decode("ascii"),
            "body_size": len(body_bytes),
        }
