import asyncio
import json

import pytest

from app import storage


@pytest.mark.asyncio
async def test_save_request_uses_redis_structures(redis_client) -> None:
    hook_id = (await storage.create_hook())["id"]
    r1 = await storage.save_request(hook_id, {"n": 1})
    r2 = await storage.save_request(hook_id, {"n": 2})

    ids = await redis_client.lrange(f"hook:{hook_id}:requests", 0, -1)
    assert ids == [r2["id"], r1["id"]]  # LPUSH keeps newest first

    raw = await redis_client.mget([f"request:{r2['id']}", f"request:{r1['id']}"])
    assert [json.loads(v)["n"] for v in raw] == [2, 1]


@pytest.mark.asyncio
async def test_ltrim_and_ttls(redis_client, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(storage, "DATA_TTL_SECONDS", 30)
    monkeypatch.setattr(storage, "MAX_REQUESTS_PER_HOOK", 2)
    hook_id = (await storage.create_hook())["id"]

    for n in range(3):
        await storage.save_request(hook_id, {"n": n})

    ids = await redis_client.lrange(f"hook:{hook_id}:requests", 0, -1)
    assert len(ids) == 2

    assert 0 < await redis_client.ttl(f"hook:{hook_id}") <= 30
    assert 0 < await redis_client.ttl(f"hook:{hook_id}:requests") <= 30
    assert 0 < await redis_client.ttl(f"request:{ids[0]}") <= 30


@pytest.mark.asyncio
async def test_keys_expire(redis_client, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(storage, "DATA_TTL_SECONDS", 1)
    hook_id = (await storage.create_hook())["id"]
    record = await storage.save_request(hook_id, {"n": 1})

    for _ in range(30):
        if not await redis_client.exists(f"request:{record['id']}"):
            break
        await asyncio.sleep(0.1)

    assert await redis_client.exists(f"request:{record['id']}") == 0
    assert await redis_client.exists(f"hook:{hook_id}:requests") == 0
    assert await redis_client.exists(f"hook:{hook_id}") == 0
