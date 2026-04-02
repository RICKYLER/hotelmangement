from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from app.api.deps import CurrentUser, DBSession, require_permissions
from app.core.permissions import Permission
from app.schemas.common import MessageResponse, PaginatedResponse, SortInfo
from app.schemas.staff import StaffCreate, StaffRead, StaffUpdate
from app.services import audit as audit_service
from app.services import staff as staff_service


router = APIRouter()


@router.get("", response_model=PaginatedResponse[StaffRead], dependencies=[Depends(require_permissions(Permission.STAFF_VIEW))])
def list_staff(
    db: DBSession,
    search: Annotated[str | None, Query()] = None,
    page: Annotated[int, Query()] = 1,
    page_size: Annotated[int, Query()] = 20,
    sort_by: Annotated[str, Query()] = "created_at",
    sort_dir: Annotated[str, Query()] = "desc",
) -> PaginatedResponse[StaffRead]:
    items, total, safe_page, safe_page_size = staff_service.list_staff(db, search, page, page_size, sort_by, sort_dir)
    return PaginatedResponse[StaffRead](
        items=[StaffRead.model_validate(item) for item in items],
        total=total,
        page=safe_page,
        page_size=safe_page_size,
        sort=SortInfo(by=sort_by, direction=sort_dir),
    )


@router.post(
    "",
    response_model=StaffRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permissions(Permission.STAFF_MANAGE))],
)
def create_staff(payload: StaffCreate, db: DBSession, current_user: CurrentUser) -> StaffRead:
    staff_member = staff_service.create_staff(db, payload)
    audit_service.log_action(db, current_user, "staff.created", "Staff", f"Created staff record for {staff_member.full_name}.", staff_member.id)
    return StaffRead.model_validate(staff_member)


@router.get("/{staff_id}", response_model=StaffRead, dependencies=[Depends(require_permissions(Permission.STAFF_VIEW))])
def get_staff(staff_id: int, db: DBSession) -> StaffRead:
    return StaffRead.model_validate(staff_service.get_staff_or_404(db, staff_id))


@router.patch("/{staff_id}", response_model=StaffRead, dependencies=[Depends(require_permissions(Permission.STAFF_MANAGE))])
def update_staff(staff_id: int, payload: StaffUpdate, db: DBSession, current_user: CurrentUser) -> StaffRead:
    staff_member = staff_service.get_staff_or_404(db, staff_id)
    updated = staff_service.update_staff(db, staff_member, payload)
    audit_service.log_action(db, current_user, "staff.updated", "Staff", f"Updated staff record for {updated.full_name}.", updated.id)
    return StaffRead.model_validate(updated)


@router.delete("/{staff_id}", response_model=MessageResponse, dependencies=[Depends(require_permissions(Permission.STAFF_MANAGE))])
def delete_staff(staff_id: int, db: DBSession, current_user: CurrentUser) -> MessageResponse:
    staff_member = staff_service.get_staff_or_404(db, staff_id)
    staff_service.delete_staff(db, staff_member)
    audit_service.log_action(db, current_user, "staff.deleted", "Staff", f"Deleted staff record for {staff_member.full_name}.", staff_member.id)
    return MessageResponse(message="Staff member deleted successfully.")
