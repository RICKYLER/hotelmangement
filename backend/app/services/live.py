import asyncio
from dataclasses import dataclass
from datetime import datetime, timezone
from uuid import uuid4


@dataclass
class Subscriber:
    subscriber_id: str
    user_id: int
    permissions: set[str]
    queue: asyncio.Queue


class LiveEventBus:
    def __init__(self) -> None:
        self.subscribers: dict[str, Subscriber] = {}
        self.loop: asyncio.AbstractEventLoop | None = None

    def set_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        self.loop = loop

    async def subscribe(self, user_id: int, permissions: list[str]) -> tuple[str, asyncio.Queue]:
        subscriber_id = uuid4().hex
        queue: asyncio.Queue = asyncio.Queue(maxsize=100)
        self.subscribers[subscriber_id] = Subscriber(
            subscriber_id=subscriber_id,
            user_id=user_id,
            permissions=set(permissions),
            queue=queue,
        )
        return subscriber_id, queue

    async def unsubscribe(self, subscriber_id: str) -> None:
        self.subscribers.pop(subscriber_id, None)

    async def publish(
        self,
        event_type: str,
        *,
        topics: list[str],
        payload: dict | None = None,
        resource_type: str | None = None,
        resource_id: int | None = None,
        permissions: list[str] | None = None,
        user_ids: list[int] | None = None,
    ) -> None:
        event = {
            "id": uuid4().hex,
            "type": event_type,
            "topics": topics,
            "payload": payload or {},
            "resource_type": resource_type,
            "resource_id": resource_id,
            "occurred_at": datetime.now(timezone.utc).isoformat(),
        }
        required_permissions = set(permissions or [])
        allowed_users = set(user_ids or [])
        for subscriber in list(self.subscribers.values()):
            if allowed_users and subscriber.user_id not in allowed_users:
                continue
            if required_permissions and not subscriber.permissions.intersection(required_permissions):
                continue
            if subscriber.queue.full():
                try:
                    subscriber.queue.get_nowait()
                except asyncio.QueueEmpty:
                    pass
            subscriber.queue.put_nowait(event)

    def publish_from_sync(self, event_type: str, **kwargs) -> None:
        if not self.loop:
            return
        asyncio.run_coroutine_threadsafe(self.publish(event_type, **kwargs), self.loop)


live_bus = LiveEventBus()
