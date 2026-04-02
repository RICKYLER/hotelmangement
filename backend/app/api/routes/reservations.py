from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import CurrentUser, DBSession, require_permissions
from app.core.permissions import Permission
from app.schemas.common import MessageResponse, PaginatedResponse, SortInfo
from app.schemas.reservation import (
    ReservationBoardMove,
    ReservationBoardMoveConflictResponse,
    ReservationCreate,
    ReservationExtendStay,
    ReservationMoveRoom,
    ReservationRead,
    ReservationUpdate,
)
from app.services import activity as activity_service
from app.services import audit as audit_service
from app.services import live as live_service
from app.services import notifications as notification_service
from app.services import reservation as reservation_service


router = APIRouter()


def _broadcast_reservation_event(
    db: DBSession,
    *,
    reservation: ReservationRead,
    event_type: str,
    title: str,
    description: str,
    topics: list[str] | None = None,
) -> None:
    notification_service.create_notifications_for_permission(
        db,
        notification_type="reservation",
        title=title,
        description=description,
        resource_type="Reservation",
        resource_id=reservation.id,
    )
    live_service.live_bus.publish_from_sync(
        event_type,
        topics=topics or ["reservations", "dashboard", "notifications"],
        resource_type="Reservation",
        resource_id=reservation.id,
        permissions=[Permission.RESERVATIONS_VIEW, Permission.NOTIFICATIONS_VIEW],
        payload={
            "reservation_id": reservation.id,
            "booking_code": reservation.booking_code,
            "booking_status": reservation.booking_status,
            "payment_status": reservation.payment_status,
        },
    )


@router.get("", response_model=PaginatedResponse[ReservationRead], dependencies=[Depends(require_permissions(Permission.RESERVATIONS_VIEW))])
def list_reservations(
    db: DBSession,
    search: Annotated[str | None, Query()] = None,
    booking_status: Annotated[str | None, Query()] = None,
    payment_status: Annotated[str | None, Query()] = None,
    page: Annotated[int, Query()] = 1,
    page_size: Annotated[int, Query()] = 20,
    sort_by: Annotated[str, Query()] = "created_at",
    sort_dir: Annotated[str, Query()] = "desc",
) -> PaginatedResponse[ReservationRead]:
    reservations, total, safe_page, safe_page_size = reservation_service.list_reservations(
        db,
        search,
        booking_status,
        payment_status,
        page,
        page_size,
        sort_by,
        sort_dir,
    )
    return PaginatedResponse[ReservationRead](
        items=[ReservationRead.model_validate(item) for item in reservations],
        total=total,
        page=safe_page,
        page_size=safe_page_size,
        sort=SortInfo(by=sort_by, direction=sort_dir),
    )


@router.get("/calendar", dependencies=[Depends(require_permissions(Permission.RESERVATIONS_VIEW))])
def calendar(
    db: DBSession,
    start: Annotated[date | None, Query()] = None,
    days: Annotated[int, Query()] = 14,
    room_type: Annotated[str | None, Query()] = None,
    status_filter: Annotated[str | None, Query(alias="status")] = None,
) -> list[dict]:
    return reservation_service.calendar_reservations(db, start, days, room_type, status_filter)


@router.post(
    "",
    response_model=ReservationRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permissions(Permission.RESERVATIONS_MANAGE))],
)
def create_reservation(payload: ReservationCreate, db: DBSession, current_user: CurrentUser) -> ReservationRead:
    reservation = reservation_service.create_reservation(db, payload, current_user)
    activity_service.log_reservation_activity(
        db,
        reservation,
        current_user,
        "reservation.created",
        "Reservation created",
        f"Created reservation {reservation.booking_code} for {reservation.guest.full_name}.",
        amount=reservation.total_amount,
    )
    audit_service.log_action(db, current_user, "reservation.created", "Reservation", f"Created reservation {reservation.booking_code}.", reservation.id)
    response = ReservationRead.model_validate(reservation)
    _broadcast_reservation_event(
        db,
        reservation=response,
        event_type="reservation.updated",
        title="Reservation created",
        description=f"{response.booking_code} was created for {response.guest.full_name}.",
        topics=["reservations", "dashboard", "notifications", "billing"],
    )
    return response


@router.get("/{reservation_id}", response_model=ReservationRead, dependencies=[Depends(require_permissions(Permission.RESERVATIONS_VIEW))])
def get_reservation(reservation_id: int, db: DBSession) -> ReservationRead:
    return ReservationRead.model_validate(reservation_service.get_reservation_or_404(db, reservation_id))


@router.patch(
    "/{reservation_id}",
    response_model=ReservationRead,
    dependencies=[Depends(require_permissions(Permission.RESERVATIONS_MANAGE))],
)
def update_reservation(reservation_id: int, payload: ReservationUpdate, db: DBSession, current_user: CurrentUser) -> ReservationRead:
    reservation = reservation_service.get_reservation_or_404(db, reservation_id)
    updated = reservation_service.update_reservation(db, reservation, payload)
    activity_service.log_reservation_activity(
        db,
        updated,
        current_user,
        "reservation.updated",
        "Reservation updated",
        f"Updated reservation {updated.booking_code}.",
        amount=updated.total_amount,
    )
    audit_service.log_action(db, current_user, "reservation.updated", "Reservation", f"Updated reservation {updated.booking_code}.", updated.id)
    response = ReservationRead.model_validate(updated)
    _broadcast_reservation_event(
        db,
        reservation=response,
        event_type="reservation.updated",
        title="Reservation updated",
        description=f"{response.booking_code} was updated.",
        topics=["reservations", "dashboard", "notifications", "billing"],
    )
    return response


@router.post(
    "/{reservation_id}/check-in",
    response_model=ReservationRead,
    dependencies=[Depends(require_permissions(Permission.RESERVATIONS_MANAGE))],
)
def check_in(reservation_id: int, db: DBSession, current_user: CurrentUser) -> ReservationRead:
    reservation = reservation_service.get_reservation_or_404(db, reservation_id)
    updated = reservation_service.check_in_reservation(db, reservation)
    activity_service.log_reservation_activity(
        db,
        updated,
        current_user,
        "reservation.checked_in",
        "Guest checked in",
        f"Checked in reservation {updated.booking_code}.",
    )
    audit_service.log_action(db, current_user, "reservation.checked_in", "Reservation", f"Checked in {updated.booking_code}.", updated.id)
    response = ReservationRead.model_validate(updated)
    _broadcast_reservation_event(
        db,
        reservation=response,
        event_type="reservation.checked_in",
        title="Guest checked in",
        description=f"{response.guest.full_name} checked into room {response.room.room_number}.",
        topics=["reservations", "dashboard", "notifications", "billing", "operations"],
    )
    return response


@router.post(
    "/{reservation_id}/check-out",
    response_model=ReservationRead,
    dependencies=[Depends(require_permissions(Permission.RESERVATIONS_MANAGE))],
)
def check_out(reservation_id: int, db: DBSession, current_user: CurrentUser) -> ReservationRead:
    reservation = reservation_service.get_reservation_or_404(db, reservation_id)
    updated = reservation_service.check_out_reservation(db, reservation)
    activity_service.log_reservation_activity(
        db,
        updated,
        current_user,
        "reservation.checked_out",
        "Guest checked out",
        f"Checked out reservation {updated.booking_code}.",
    )
    audit_service.log_action(db, current_user, "reservation.checked_out", "Reservation", f"Checked out {updated.booking_code}.", updated.id)
    response = ReservationRead.model_validate(updated)
    _broadcast_reservation_event(
        db,
        reservation=response,
        event_type="reservation.checked_out",
        title="Guest checked out",
        description=f"{response.guest.full_name} checked out of room {response.room.room_number}.",
        topics=["reservations", "dashboard", "notifications", "billing", "operations"],
    )
    return response


@router.post(
    "/{reservation_id}/cancel",
    response_model=ReservationRead,
    dependencies=[Depends(require_permissions(Permission.RESERVATIONS_MANAGE))],
)
def cancel_reservation(reservation_id: int, db: DBSession, current_user: CurrentUser) -> ReservationRead:
    reservation = reservation_service.get_reservation_or_404(db, reservation_id)
    updated = reservation_service.cancel_reservation(db, reservation)
    activity_service.log_reservation_activity(
        db,
        updated,
        current_user,
        "reservation.cancelled",
        "Reservation cancelled",
        f"Cancelled reservation {updated.booking_code}.",
    )
    audit_service.log_action(db, current_user, "reservation.cancelled", "Reservation", f"Cancelled {updated.booking_code}.", updated.id)
    response = ReservationRead.model_validate(updated)
    _broadcast_reservation_event(
        db,
        reservation=response,
        event_type="reservation.updated",
        title="Reservation cancelled",
        description=f"{response.booking_code} was cancelled.",
    )
    return response


@router.post(
    "/{reservation_id}/extend-stay",
    response_model=ReservationRead,
    dependencies=[Depends(require_permissions(Permission.RESERVATIONS_MANAGE))],
)
def extend_stay(
    reservation_id: int,
    payload: ReservationExtendStay,
    db: DBSession,
    current_user: CurrentUser,
) -> ReservationRead:
    reservation = reservation_service.get_reservation_or_404(db, reservation_id)
    updated = reservation_service.extend_stay(db, reservation, payload.new_check_out_date)
    activity_service.log_reservation_activity(
        db,
        updated,
        current_user,
        "reservation.extended",
        "Stay extended",
        f"Extended stay for {updated.booking_code} to {updated.check_out_date}.",
        amount=updated.total_amount,
    )
    audit_service.log_action(db, current_user, "reservation.extended", "Reservation", f"Extended stay for {updated.booking_code}.", updated.id)
    response = ReservationRead.model_validate(updated)
    _broadcast_reservation_event(
        db,
        reservation=response,
        event_type="reservation.updated",
        title="Stay extended",
        description=f"{response.booking_code} now checks out on {response.check_out_date}.",
        topics=["reservations", "dashboard", "notifications", "billing"],
    )
    return response


@router.post(
    "/{reservation_id}/move-room",
    response_model=ReservationRead,
    dependencies=[Depends(require_permissions(Permission.RESERVATIONS_MANAGE))],
)
def move_room(
    reservation_id: int,
    payload: ReservationMoveRoom,
    db: DBSession,
    current_user: CurrentUser,
) -> ReservationRead:
    reservation = reservation_service.get_reservation_or_404(db, reservation_id)
    updated = reservation_service.move_room(db, reservation, payload.new_room_id)
    activity_service.log_reservation_activity(
        db,
        updated,
        current_user,
        "reservation.room_moved",
        "Room moved",
        f"Moved reservation {updated.booking_code} to room {updated.room.room_number}.",
        amount=updated.total_amount,
    )
    audit_service.log_action(db, current_user, "reservation.room_moved", "Reservation", f"Moved reservation {updated.booking_code} to room {updated.room.room_number}.", updated.id)
    response = ReservationRead.model_validate(updated)
    _broadcast_reservation_event(
        db,
        reservation=response,
        event_type="reservation.updated",
        title="Room move completed",
        description=f"{response.booking_code} moved to room {response.room.room_number}.",
        topics=["reservations", "dashboard", "notifications", "operations", "billing"],
    )
    return response


@router.post(
    "/board/move",
    response_model=ReservationRead,
    dependencies=[Depends(require_permissions(Permission.RESERVATIONS_MANAGE))],
)
def board_move(payload: ReservationBoardMove, db: DBSession, current_user: CurrentUser) -> ReservationRead:
    reservation = reservation_service.get_reservation_or_404(db, payload.reservation_id)
    updated, conflict = reservation_service.move_reservation_on_board(
        db,
        reservation,
        new_room_id=payload.new_room_id,
        new_check_in_date=payload.new_check_in_date,
        new_check_out_date=payload.new_check_out_date,
    )
    if conflict:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=ReservationBoardMoveConflictResponse.model_validate(conflict).model_dump(mode="json"),
        )
    activity_service.log_reservation_activity(
        db,
        updated,
        current_user,
        "reservation.board_moved",
        "Reservation board move",
        f"Moved reservation {updated.booking_code} via reservation board.",
        amount=updated.total_amount,
    )
    audit_service.log_action(db, current_user, "reservation.board_moved", "Reservation", f"Moved {updated.booking_code} via board.", updated.id)
    response = ReservationRead.model_validate(updated)
    _broadcast_reservation_event(
        db,
        reservation=response,
        event_type="reservation.updated",
        title="Reservation board move",
        description=f"{response.booking_code} was moved on the reservation board.",
        topics=["reservations", "dashboard", "notifications", "operations", "billing"],
    )
    return response


@router.delete("/{reservation_id}", response_model=MessageResponse, dependencies=[Depends(require_permissions(Permission.RESERVATIONS_MANAGE))])
def delete_reservation(reservation_id: int, db: DBSession, current_user: CurrentUser) -> MessageResponse:
    reservation = reservation_service.get_reservation_or_404(db, reservation_id)
    activity_service.log_reservation_activity(
        db,
        reservation,
        current_user,
        "reservation.deleted",
        "Reservation deleted",
        f"Deleted reservation {reservation.booking_code}.",
        amount=reservation.total_amount,
    )
    reservation_service.delete_reservation(db, reservation)
    audit_service.log_action(db, current_user, "reservation.deleted", "Reservation", f"Deleted reservation {reservation.booking_code}.", reservation.id)
    return MessageResponse(message="Reservation deleted successfully.")
