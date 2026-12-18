import asyncio
from collections import defaultdict
from typing import Any

QUEUE_SIZE = 100


class EventBus:
    def __init__(self) -> None:
        self._subs: dict[str, set[asyncio.Queue[dict[str, Any]]]] = defaultdict(set)

    def subscribe(self, hook_id: str) -> asyncio.Queue[dict[str, Any]]:
        queue: asyncio.Queue[dict[str, Any]] = asyncio.Queue(maxsize=QUEUE_SIZE)
        self._subs[hook_id].add(queue)
        return queue

    def unsubscribe(self, hook_id: str, queue: asyncio.Queue[dict[str, Any]]) -> None:
        queues = self._subs.get(hook_id)
        if not queues:
            return
        queues.discard(queue)
        if not queues:
            self._subs.pop(hook_id, None)

    async def publish(self, hook_id: str, event: dict[str, Any]) -> None:
        for queue in list(self._subs.get(hook_id, ())):
            queue.put_nowait(event)


event_bus = EventBus()
