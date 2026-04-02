from sqlalchemy.orm import Session

from app.core.permissions import ROLE_PERMISSIONS, merge_permissions
from app.models.user import User
from app.models.user_permission import UserPermission


def get_permissions_for_user(db: Session, user: User) -> list[str]:
    base_permissions = ROLE_PERMISSIONS.get(user.role, set())
    overrides = (
        db.query(UserPermission.permission)
        .filter(UserPermission.user_id == user.id)
        .all()
    )
    return merge_permissions(base_permissions, [permission for permission, in overrides])


def replace_permissions(db: Session, user: User, permissions: list[str], granted_by: User | None = None) -> list[str]:
    db.query(UserPermission).filter(UserPermission.user_id == user.id).delete()
    for permission in sorted(set(permissions)):
        db.add(
            UserPermission(
                user_id=user.id,
                permission=permission,
                granted_by=granted_by.id if granted_by else None,
            )
        )
    db.commit()
    return get_permissions_for_user(db, user)
