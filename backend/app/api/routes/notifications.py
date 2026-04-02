from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.api.deps import CurrentUser, DBSession, require_permissions
from app.core.permissions import Permission
from app.schemas.notifications import NotificationRead
from app.services import notifications as notification_service


router = APIRouter(dependencies=[Depends(require_permissions(Permission.NOTIFICATIONS_VIEW))])


@router.get("", response_model=list[NotificationRead])
def list_notifications(
    db: DBSession,
    current_user: CurrentUser,
    unread_only: Annotated[bool, Query()] = False,
    limit: Annotated[int, Query()] = 20,
) -> list[NotificationRead]:
    return [
        NotificationRead.model_validate(item)
        for item in notification_service.list_notifications(db, current_user, unread_only, limit)
    ]


@router.get("/unread-count")
def unread_count(db: DBSession, current_user: CurrentUser) -> dict[str, int]:
    return {"count": notification_service.unread_count(db, current_user)}


@router.post("/{notification_id}/read", response_model=NotificationRead)
def mark_notification_read(notification_id: int, db: DBSession, current_user: CurrentUser) -> NotificationRead:
    notification = notification_service.get_notification_or_404(db, notification_id, current_user)
    return NotificationRead.model_validate(notification_service.mark_as_read(db, notification))
