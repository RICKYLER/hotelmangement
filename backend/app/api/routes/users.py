from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from app.api.deps import CurrentUser, DBSession, require_permissions
from app.core.permissions import Permission
from app.schemas.common import MessageResponse
from app.schemas.permissions import PermissionAssignment, PermissionRead
from app.schemas.user import UserCreate, UserRead, UserUpdate
from app.services import audit as audit_service
from app.services import permissions as permission_service
from app.services import user as user_service


router = APIRouter(dependencies=[Depends(require_permissions(Permission.USERS_MANAGE))])


@router.get("", response_model=list[UserRead])
def list_users(db: DBSession, search: Annotated[str | None, Query()] = None) -> list[UserRead]:
    return [UserRead.model_validate(item) for item in user_service.list_users(db, search)]


@router.post("", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def create_user(payload: UserCreate, db: DBSession) -> UserRead:
    return UserRead.model_validate(user_service.create_user(db, payload))


@router.get("/{user_id}", response_model=UserRead)
def get_user(user_id: int, db: DBSession) -> UserRead:
    return UserRead.model_validate(user_service.get_user_or_404(db, user_id))


@router.patch("/{user_id}", response_model=UserRead)
def update_user(user_id: int, payload: UserUpdate, db: DBSession) -> UserRead:
    user = user_service.get_user_or_404(db, user_id)
    return UserRead.model_validate(user_service.update_user(db, user, payload))


@router.delete("/{user_id}", response_model=MessageResponse)
def delete_user(user_id: int, db: DBSession, current_user: CurrentUser) -> MessageResponse:
    user = user_service.get_user_or_404(db, user_id)
    if current_user.id == user.id:
        return MessageResponse(message="You cannot delete the current account.")
    user_service.delete_user(db, user)
    audit_service.log_action(db, current_user, "user.deleted", "User", f"Deleted user {user.username}.", user.id)
    return MessageResponse(message="User deleted successfully.")


@router.get("/{user_id}/permissions", response_model=PermissionRead)
def get_permissions(user_id: int, db: DBSession) -> PermissionRead:
    user = user_service.get_user_or_404(db, user_id)
    return PermissionRead(permissions=permission_service.get_permissions_for_user(db, user))


@router.put("/{user_id}/permissions", response_model=PermissionRead)
def set_permissions(
    user_id: int,
    payload: PermissionAssignment,
    db: DBSession,
    current_user: CurrentUser,
) -> PermissionRead:
    user = user_service.get_user_or_404(db, user_id)
    permissions = permission_service.replace_permissions(db, user, payload.permissions, current_user)
    audit_service.log_action(
        db,
        current_user,
        "user.permissions.updated",
        "User",
        f"Updated fine-grained permissions for {user.username}.",
        user.id,
    )
    return PermissionRead(permissions=permissions)
