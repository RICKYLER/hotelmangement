from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.core.permissions import Permission
from app.models.enums import NotificationSeverity
from app.models.notification_item import NotificationItem
from app.models.user import User
from app.services import permissions as permission_service


def _eligible_users_for_permission(db: Session, permission: str) -> list[User]:
    users = db.query(User).filter(User.is_active.is_(True)).all()
    return [user for user in users if permission in permission_service.get_permissions_for_user(db, user)]


def create_notifications(
    db: Session,
    *,
    user_ids: list[int],
    notification_type: str,
    title: str,
    description: str,
    severity: NotificationSeverity = NotificationSeverity.INFO,
    resource_type: str | None = None,
    resource_id: int | None = None,
) -> list[NotificationItem]:
    if not user_ids:
        return []
    items = [
        NotificationItem(
            user_id=user_id,
            type=notification_type,
            title=title,
            description=description,
            severity=severity,
            resource_type=resource_type,
            resource_id=resource_id,
        )
        for user_id in sorted(set(user_ids))
    ]
    db.add_all(items)
    db.commit()
    for item in items:
        db.refresh(item)
    return items


def create_notifications_for_permission(
    db: Session,
    *,
    permission: str = Permission.NOTIFICATIONS_VIEW,
    notification_type: str,
    title: str,
    description: str,
    severity: NotificationSeverity = NotificationSeverity.INFO,
    resource_type: str | None = None,
    resource_id: int | None = None,
) -> list[NotificationItem]:
    users = _eligible_users_for_permission(db, permission)
    return create_notifications(
        db,
        user_ids=[user.id for user in users],
        notification_type=notification_type,
        title=title,
        description=description,
        severity=severity,
        resource_type=resource_type,
        resource_id=resource_id,
    )


def list_notifications(db: Session, user: User, unread_only: bool = False, limit: int = 20) -> list[NotificationItem]:
    query = db.query(NotificationItem).filter(NotificationItem.user_id == user.id)
    if unread_only:
        query = query.filter(NotificationItem.read_at.is_(None))
    return query.order_by(NotificationItem.created_at.desc()).limit(limit).all()


def unread_count(db: Session, user: User) -> int:
    return (
        db.query(NotificationItem)
        .filter(NotificationItem.user_id == user.id, NotificationItem.read_at.is_(None))
        .count()
    )


def get_notification_or_404(db: Session, notification_id: int, user: User) -> NotificationItem:
    notification = (
        db.query(NotificationItem)
        .filter(NotificationItem.id == notification_id, NotificationItem.user_id == user.id)
        .first()
    )
    if not notification:
        from fastapi import HTTPException, status

        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    return notification


def mark_as_read(db: Session, notification: NotificationItem) -> NotificationItem:
    notification.read_at = notification.read_at or datetime.now(timezone.utc)
    db.commit()
    db.refresh(notification)
    return notification
