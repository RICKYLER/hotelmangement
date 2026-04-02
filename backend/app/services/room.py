from fastapi import HTTPException, status
from sqlalchemy import and_
from sqlalchemy.orm import Session, joinedload

from app.models.enums import BookingStatus, HousekeepingStatus, RoomStatus
from app.models.reservation import Reservation
from app.models.room import Room
from app.services.operations import ensure_room_operations
from app.services.pagination import apply_direction, paginate_query
from app.schemas.room import RoomCreate, RoomUpdate


ACTIVE_BOOKING_STATUSES = [
    BookingStatus.PENDING,
    BookingStatus.CONFIRMED,
    BookingStatus.CHECKED_IN,
]


def list_rooms(
    db: Session,
    search: str | None = None,
    status_filter: str | None = None,
    room_type: str | None = None,
    page: int | None = None,
    page_size: int | None = None,
    sort_by: str = "room_number",
    sort_dir: str = "asc",
) -> list[Room] | tuple[list[Room], int, int, int]:
    query = db.query(Room).options(joinedload(Room.operations))
    if search:
        like = f"%{search.lower()}%"
        query = query.filter((Room.room_number.ilike(like)) | (Room.description.ilike(like)))
    if status_filter:
        query = query.filter(Room.status == status_filter)
    if room_type:
        query = query.filter(Room.room_type == room_type)
    sort_map = {
        "room_number": Room.room_number,
        "floor": Room.floor,
        "status": Room.status,
        "room_type": Room.room_type,
        "price_per_night": Room.price_per_night,
    }
    ordered_query = query.order_by(apply_direction(sort_map.get(sort_by, Room.room_number), sort_dir))
    if page is None or page_size is None:
        rooms = ordered_query.all()
        for room in rooms:
            ensure_room_operations(db, room)
        return rooms
    rooms, total, safe_page, safe_page_size = paginate_query(ordered_query, page, page_size)
    for room in rooms:
        ensure_room_operations(db, room)
    return rooms, total, safe_page, safe_page_size


def get_room_or_404(db: Session, room_id: int) -> Room:
    room = db.query(Room).options(joinedload(Room.operations)).filter(Room.id == room_id).first()
    if not room:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room not found.")
    ensure_room_operations(db, room)
    return room


def create_room(db: Session, payload: RoomCreate) -> Room:
    if db.query(Room).filter(Room.room_number == payload.room_number).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Room number already exists.")
    room = Room(**payload.model_dump())
    db.add(room)
    db.commit()
    db.refresh(room)
    ensure_room_operations(db, room)
    return get_room_or_404(db, room.id)


def update_room(db: Session, room: Room, payload: RoomUpdate) -> Room:
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(room, field, value)
    db.commit()
    db.refresh(room)
    return room


def delete_room(db: Session, room: Room) -> None:
    active_reservation = (
        db.query(Reservation)
        .filter(Reservation.room_id == room.id, Reservation.booking_status.in_(ACTIVE_BOOKING_STATUSES))
        .first()
    )
    if active_reservation:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete a room with active reservations.",
        )
    db.delete(room)
    db.commit()


def is_room_available(
    db: Session,
    room_id: int,
    check_in_date,
    check_out_date,
    ignore_reservation_id: int | None = None,
) -> bool:
    room = db.query(Room).options(joinedload(Room.operations)).filter(Room.id == room_id).first()
    if not room:
        return False
    operations = ensure_room_operations(db, room)
    if room.status == RoomStatus.MAINTENANCE or operations.housekeeping_status == HousekeepingStatus.OUT_OF_SERVICE:
        return False

    query = db.query(Reservation).filter(
        Reservation.room_id == room_id,
        Reservation.booking_status.in_(ACTIVE_BOOKING_STATUSES),
        and_(
            Reservation.check_in_date < check_out_date,
            Reservation.check_out_date > check_in_date,
        ),
    )
    if ignore_reservation_id:
        query = query.filter(Reservation.id != ignore_reservation_id)
    return query.first() is None


def refresh_room_status(db: Session, room: Room) -> Room:
    operations = ensure_room_operations(db, room)
    active_stay = (
        db.query(Reservation)
        .filter(Reservation.room_id == room.id, Reservation.booking_status == BookingStatus.CHECKED_IN)
        .first()
    )
    future_reservation = (
        db.query(Reservation)
        .filter(
            Reservation.room_id == room.id,
            Reservation.booking_status.in_([BookingStatus.PENDING, BookingStatus.CONFIRMED]),
        )
        .first()
    )
    if operations.housekeeping_status == HousekeepingStatus.OUT_OF_SERVICE:
        room.status = RoomStatus.MAINTENANCE
    else:
        room.status = RoomStatus.OCCUPIED if active_stay else RoomStatus.RESERVED if future_reservation else RoomStatus.AVAILABLE
    db.commit()
    db.refresh(room)
    return room
