from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from app.api.deps import CurrentUser, DBSession, require_permissions
from app.core.permissions import Permission
from app.schemas.common import MessageResponse, PaginatedResponse, SortInfo
from app.schemas.room import RoomCreate, RoomRead, RoomUpdate
from app.services import audit as audit_service
from app.services import room as room_service


router = APIRouter()


@router.get("", response_model=PaginatedResponse[RoomRead], dependencies=[Depends(require_permissions(Permission.ROOMS_VIEW))])
def list_rooms(
    db: DBSession,
    search: Annotated[str | None, Query()] = None,
    status_filter: Annotated[str | None, Query(alias="status")] = None,
    room_type: Annotated[str | None, Query()] = None,
    page: Annotated[int, Query()] = 1,
    page_size: Annotated[int, Query()] = 20,
    sort_by: Annotated[str, Query()] = "room_number",
    sort_dir: Annotated[str, Query()] = "asc",
) -> PaginatedResponse[RoomRead]:
    rooms, total, safe_page, safe_page_size = room_service.list_rooms(
        db,
        search,
        status_filter,
        room_type,
        page,
        page_size,
        sort_by,
        sort_dir,
    )
    return PaginatedResponse[RoomRead](
        items=[RoomRead.model_validate(room) for room in rooms],
        total=total,
        page=safe_page,
        page_size=safe_page_size,
        sort=SortInfo(by=sort_by, direction=sort_dir),
    )


@router.get("/availability", dependencies=[Depends(require_permissions(Permission.ROOMS_VIEW))])
def room_availability(
    db: DBSession,
    check_in_date: Annotated[date, Query()],
    check_out_date: Annotated[date, Query()],
    guests_count: Annotated[int | None, Query()] = None,
) -> list[dict]:
    rooms = room_service.list_rooms(db)
    available_rooms: list[dict] = []
    for room in rooms:
        if guests_count and room.capacity < guests_count:
            continue
        if room.status == "Maintenance":
            continue
        if room_service.is_room_available(db, room.id, check_in_date, check_out_date):
            available_rooms.append(RoomRead.model_validate(room).model_dump())
    return available_rooms


@router.post(
    "",
    response_model=RoomRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permissions(Permission.ROOMS_MANAGE))],
)
def create_room(payload: RoomCreate, db: DBSession, current_user: CurrentUser) -> RoomRead:
    room = room_service.create_room(db, payload)
    audit_service.log_action(db, current_user, "room.created", "Room", f"Created room {room.room_number}.", room.id)
    return RoomRead.model_validate(room)


@router.get("/{room_id}", response_model=RoomRead, dependencies=[Depends(require_permissions(Permission.ROOMS_VIEW))])
def get_room(room_id: int, db: DBSession) -> RoomRead:
    return RoomRead.model_validate(room_service.get_room_or_404(db, room_id))


@router.patch("/{room_id}", response_model=RoomRead, dependencies=[Depends(require_permissions(Permission.ROOMS_MANAGE))])
def update_room(room_id: int, payload: RoomUpdate, db: DBSession, current_user: CurrentUser) -> RoomRead:
    room = room_service.get_room_or_404(db, room_id)
    updated = room_service.update_room(db, room, payload)
    audit_service.log_action(db, current_user, "room.updated", "Room", f"Updated room {updated.room_number}.", updated.id)
    return RoomRead.model_validate(updated)


@router.delete("/{room_id}", response_model=MessageResponse, dependencies=[Depends(require_permissions(Permission.ROOMS_MANAGE))])
def delete_room(room_id: int, db: DBSession, current_user: CurrentUser) -> MessageResponse:
    room = room_service.get_room_or_404(db, room_id)
    room_service.delete_room(db, room)
    audit_service.log_action(db, current_user, "room.deleted", "Room", f"Deleted room {room.room_number}.", room.id)
    return MessageResponse(message="Room deleted successfully.")
