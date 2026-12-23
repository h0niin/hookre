import os
from pathlib import Path

import pytest_asyncio
import redis.asyncio as redis

from app import storage


def _load_dotenv() -> None:
    env_path = Path(__file__).resolve().parents[1] / ".env"
    if not env_path.exists():
        return
    for line in env_path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key, value.strip().strip('"').strip("'"))


_load_dotenv()


def _test_redis_url() -> str:
    test_url = os.getenv("TEST_REDIS_URL")
    redis_url = os.getenv("REDIS_URL")
    if test_url is None and redis_url and redis_url.rstrip("/").endswith("/0"):
        test_url = redis_url.rsplit("/", 1)[0] + "/1"
    if not test_url:
        raise RuntimeError("Set TEST_REDIS_URL to an isolated Redis DB for tests")
    if redis_url and test_url == redis_url:
        raise RuntimeError("TEST_REDIS_URL must not match REDIS_URL")
    return test_url


@pytest_asyncio.fixture(autouse=True)
async def redis_client():
    client = redis.from_url(_test_redis_url(), decode_responses=True)
    try:
        await client.ping()
    except Exception as exc:
        await client.aclose()
        raise RuntimeError("Redis test server is not reachable") from exc

    storage.set_client(client)
    await client.flushdb()
    try:
        yield client
    finally:
        await client.flushdb()
        await client.aclose()
        storage.set_client(None)
