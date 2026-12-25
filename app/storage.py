import json
import os
import secrets
from datetime import UTC, datetime

import redis.asyncio as redis

REDIS_URL = os.getenv("REDIS_URL")
DATA_TTL_SECONDS = 24 * 60 * 60
MAX_REQUESTS_PER_HOOK = 100

_client: redis.Redis | None = None


def get_client() -> redis.Redis:
    global _client
    if _client is None:
        _client = redis.from_url(REDIS_URL, decode_responses=True)
    return _client


def set_client(client: redis.Redis | None) -> None:
    global _client
    _client = client


async def close() -> None:
    if _client is not None:
        await _client.aclose()


async def create_hook() -> dict:
    hook_id = secrets.token_urlsafe(12)
    hook = {"id": hook_id}
    hook_key = f"hook:{hook_id}"
    async with get_client().pipeline(transaction=True) as pipe:
        pipe.hset(hook_key, mapping=hook)
        pipe.expire(hook_key, DATA_TTL_SECONDS)
        await pipe.execute()
    return hook


async def get_hook(hook_id: str) -> dict | None:
    data = await get_client().hgetall(f"hook:{hook_id}")
    return data or None


async def save_request(hook_id: str, data: dict) -> dict:
    request_id = secrets.token_urlsafe(12)
    record = {
        "id": request_id,
        "hook_id": hook_id,
        "timestamp": datetime.now(UTC).isoformat(),
        **data,
    }
    hook_key = f"hook:{hook_id}"
    history_key = f"hook:{hook_id}:requests"
    payload = json.dumps(record)
    async with get_client().pipeline(transaction=True) as pipe:
        pipe.set(f"request:{request_id}", payload, ex=DATA_TTL_SECONDS)
        pipe.lpush(history_key, request_id)
        pipe.ltrim(history_key, 0, MAX_REQUESTS_PER_HOOK - 1)
        pipe.expire(history_key, DATA_TTL_SECONDS)
        pipe.expire(hook_key, DATA_TTL_SECONDS)
        await pipe.execute()
    return record


async def get_request(request_id: str) -> dict | None:
    raw = await get_client().get(f"request:{request_id}")
    return json.loads(raw) if raw else None


async def get_hook_requests(hook_id: str, method: str | None = None) -> list[dict] | None:
    client = get_client()
    if not await client.exists(f"hook:{hook_id}"):
        return None
    ids = await client.lrange(f"hook:{hook_id}:requests", 0, -1)
    if not ids:
        return []
    values = await client.mget([f"request:{rid}" for rid in ids])
    records = [json.loads(v) for v in values if v]

    wanted_method = method.upper() if method else None
    if wanted_method is not None:
        records = [
            record
            for record in records
            if str(record.get("method", "")).upper() == wanted_method
        ]

    return records


async def clear() -> None:
    await get_client().flushdb()
