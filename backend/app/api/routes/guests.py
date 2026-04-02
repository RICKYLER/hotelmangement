from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from app.api.deps import CurrentUser, DBSession, require_permissions
from app.core.permissions import Permission
from app.schemas.guest import GuestCreate, GuestRead, GuestUpdate
from app.schemas.common import MessageResponse, PaginatedResponse, SortInfo
from app.schemas.reservation import ReservationRead
from app.services import audit as audit_service
from app.services import guest as guest_service


router = APIRouter()


@router.get("", response_model=PaginatedResponse[GuestRead], dependencies=[Depends(require_permissions(Permission.GUESTS_VIEW))])
def list_guests(
    db: DBSession,
    search: Annotated[str | None, Query()] = None,
    page: Annotated[int, Query()] = 1,
    page_size: Annotated[int, Query()] = 20,
    sort_by: Annotated[str, Query()] = "created_at",
    sort_dir: Annotated[str, Query()] = "desc",
) -> PaginatedResponse[GuestRead]:
    guests, total, safe_page, safe_page_size = guest_service.list_guests(db, search, page, page_size, sort_by, sort_dir)
    return PaginatedResponse[GuestRead](
        items=[GuestRead.model_validate(guest) for guest in guests],
        total=total,
        page=safe_page,
        page_size=safe_page_size,
        sort=SortInfo(by=sort_by, direction=sort_dir),
    )


@router.post(
    "",
    response_model=GuestRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permissions(Permission.GUESTS_MANAGE))],
)
def create_guest(payload: GuestCreate, db: DBSession, current_user: CurrentUser) -> GuestRead:
    guest = guest_service.create_guest(db, payload)
    audit_service.log_action(db, current_user, "guest.created", "Guest", f"Created guest {guest.full_name}.", guest.id)
    return GuestRead.model_validate(guest)


@router.get("/{guest_id}", response_model=GuestRead, dependencies=[Depends(require_permissions(Permission.GUESTS_VIEW))])
def get_guest(guest_id: int, db: DBSession) -> GuestRead:
    return GuestRead.model_validate(guest_service.get_guest_or_404(db, guest_id))


@router.get(
    "/{guest_id}/history",
    response_model=list[ReservationRead],
    dependencies=[Depends(require_permissions(Permission.GUESTS_VIEW))],
)
def guest_history(guest_id: int, db: DBSession) -> list[ReservationRead]:
    return [ReservationRead.model_validate(item) for item in guest_service.get_guest_history(db, guest_id)]


@router.patch("/{guest_id}", response_model=GuestRead, dependencies=[Depends(require_permissions(Permission.GUESTS_MANAGE))])
def update_guest(guest_id: int, payload: GuestUpdate, db: DBSession, current_user: CurrentUser) -> GuestRead:
    guest = guest_service.get_guest_or_404(db, guest_id)
    updated = guest_service.update_guest(db, guest, payload)
    audit_service.log_action(db, current_user, "guest.updated", "Guest", f"Updated guest {updated.full_name}.", updated.id)
    return GuestRead.model_validate(updated)


@router.delete("/{guest_id}", response_model=MessageResponse, dependencies=[Depends(require_permissions(Permission.GUESTS_MANAGE))])
def delete_guest(guest_id: int, db: DBSession, current_user: CurrentUser) -> MessageResponse:
    guest = guest_service.get_guest_or_404(db, guest_id)
    guest_service.delete_guest(db, guest)
    audit_service.log_action(db, current_user, "guest.deleted", "Guest", f"Deleted guest {guest.full_name}.", guest.id)
    return MessageResponse(message="Guest deleted successfully.")
