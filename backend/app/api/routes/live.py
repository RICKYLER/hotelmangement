from fastapi import APIRouter, WebSocket, WebSocketDisconnect, status

from app.core.database import SessionLocal
from app.core.security import InvalidCredentialsError, parse_socket_token
from app.models.user import User
from app.services.live import live_bus
from app.services.permissions import get_permissions_for_user


router = APIRouter()


@router.websocket("/live")
async def live_stream(websocket: WebSocket, token: str):
    db = SessionLocal()
    subscriber_id: str | None = None
    try:
        _, user_id = parse_socket_token(token)
        user = db.get(User, user_id)
        if not user or not user.is_active:
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
            return
        permissions = get_permissions_for_user(db, user)
        await websocket.accept()
        subscriber_id, queue = await live_bus.subscribe(user.id, permissions)
        await websocket.send_json(
            {
                "id": "connected",
                "type": "connection.ready",
                "topics": ["system"],
                "payload": {"user_id": user.id},
            }
        )
        while True:
            event = await queue.get()
            await websocket.send_json(event)
    except (InvalidCredentialsError, WebSocketDisconnect):
        if websocket.client_state.value == 1:
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
    finally:
        if subscriber_id:
            await live_bus.unsubscribe(subscriber_id)
        db.close()
