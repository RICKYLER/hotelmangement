from datetime import date, datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.models.enums import BookingStatus, RoomStatus
from app.models.guest import Guest
from app.models.reservation import Reservation
from app.models.room import Room
from app.models.user import User
from app.services.pagination import apply_direction, paginate_query
from app.schemas.reservation import ReservationCreate, ReservationUpdate
from app.services.billing import ensure_invoice
from app.services.pricing import resolve_room_rate
from app.services.room import is_room_available, refresh_room_status
from app.services.settings import get_or_create_settings


def booking_code(reservation_id: int) -> str:
    return f"RES-{reservation_id:06d}"


def calculate_nights(check_in_date: date, check_out_date: date) -> int:
    nights = (check_out_date - check_in_date).days
    if nights <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Check-out date must be later than check-in date.",
        )
    return nights


def reservation_total(room_rate: float, nights: int, extra_charges: float, tax_rate: float, service_fee_rate: float) -> float:
    subtotal = room_rate * nights
    total = subtotal + (subtotal * tax_rate) + (subtotal * service_fee_rate) + extra_charges
    return round(total, 2)


def list_reservations(
    db: Session,
    search: str | None = None,
    booking_status: str | None = None,
    payment_status: str | None = None,
    page: int | None = None,
    page_size: int | None = None,
    sort_by: str = "created_at",
    sort_dir: str = "desc",
) -> list[Reservation] | tuple[list[Reservation], int, int, int]:
    query = db.query(Reservation).options(
        joinedload(Reservation.guest),
        joinedload(Reservation.room),
        joinedload(Reservation.invoice),
        joinedload(Reservation.payments),
    )
    if search:
        like = f"%{search.lower()}%"
        query = query.join(Guest).join(Room).filter(
            (Reservation.booking_code.ilike(like))
            | (Guest.full_name.ilike(like))
            | (Room.room_number.ilike(like))
        )
    if booking_status:
        query = query.filter(Reservation.booking_status == booking_status)
    if payment_status:
        query = query.filter(Reservation.payment_status == payment_status)
    sort_map = {
        "created_at": Reservation.created_at,
        "check_in_date": Reservation.check_in_date,
        "check_out_date": Reservation.check_out_date,
        "booking_code": Reservation.booking_code,
        "total_amount": Reservation.total_amount,
    }
    ordered_query = query.order_by(apply_direction(sort_map.get(sort_by, Reservation.created_at), sort_dir))
    if page is None or page_size is None:
        return ordered_query.all()
    return paginate_query(ordered_query, page, page_size)


def get_reservation_or_404(db: Session, reservation_id: int) -> Reservation:
    reservation = (
        db.query(Reservation)
        .options(
            joinedload(Reservation.guest),
            joinedload(Reservation.room),
            joinedload(Reservation.invoice),
            joinedload(Reservation.payments),
        )
        .filter(Reservation.id == reservation_id)
        .first()
    )
    if not reservation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reservation not found.")
    return reservation


def create_reservation(db: Session, payload: ReservationCreate, current_user: User | None) -> Reservation:
    room = db.get(Room, payload.room_id)
    guest = db.get(Guest, payload.guest_id)
    if not room or not guest:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Guest or room not found.")
    if room.status == RoomStatus.MAINTENANCE:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Room is under maintenance.")
    if payload.guests_count > room.capacity:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Guest count exceeds room capacity.")
    if not is_room_available(db, room.id, payload.check_in_date, payload.check_out_date):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Room is not available for the selected dates.")

    nights = calculate_nights(payload.check_in_date, payload.check_out_date)
    hotel_settings = get_or_create_settings(db)
    effective_rate = resolve_room_rate(db, room, payload.check_in_date, payload.check_out_date)
    total = reservation_total(
        effective_rate,
        nights,
        payload.extra_charges,
        hotel_settings.tax_rate,
        hotel_settings.service_fee_rate,
    )
    reservation = Reservation(
        booking_code="PENDING",
        guest_id=payload.guest_id,
        room_id=payload.room_id,
        created_by=current_user.id if current_user else None,
        check_in_date=payload.check_in_date,
        check_out_date=payload.check_out_date,
        guests_count=payload.guests_count,
        room_rate=effective_rate,
        nights=nights,
        extra_charges=payload.extra_charges,
        tax_rate=hotel_settings.tax_rate,
        service_fee_rate=hotel_settings.service_fee_rate,
        total_amount=total,
        payment_status=payload.payment_status,
        booking_status=payload.booking_status,
        special_requests=payload.special_requests,
    )
    db.add(reservation)
    db.flush()
    reservation.booking_code = booking_code(reservation.id)
    ensure_invoice(db, reservation)
    if reservation.booking_status in [BookingStatus.PENDING, BookingStatus.CONFIRMED]:
        room.status = RoomStatus.RESERVED
    if reservation.booking_status == BookingStatus.CHECKED_IN:
        room.status = RoomStatus.OCCUPIED
        reservation.checked_in_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(reservation)
    return get_reservation_or_404(db, reservation.id)


def update_reservation(db: Session, reservation: Reservation, payload: ReservationUpdate) -> Reservation:
    data = payload.model_dump(exclude_unset=True)
    room_id = data.get("room_id", reservation.room_id)
    check_in_date = data.get("check_in_date", reservation.check_in_date)
    check_out_date = data.get("check_out_date", reservation.check_out_date)
    guests_count = data.get("guests_count", reservation.guests_count)
    extra_charges = data.get("extra_charges", reservation.extra_charges)
    room = db.get(Room, room_id)
    if not room:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room not found.")
    if guests_count > room.capacity:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Guest count exceeds room capacity.")
    if not is_room_available(db, room.id, check_in_date, check_out_date, ignore_reservation_id=reservation.id):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Room is not available for the selected dates.")
    nights = calculate_nights(check_in_date, check_out_date)
    effective_rate = resolve_room_rate(db, room, check_in_date, check_out_date)
    total = reservation_total(effective_rate, nights, extra_charges, reservation.tax_rate, reservation.service_fee_rate)

    old_room = reservation.room
    for field, value in data.items():
        setattr(reservation, field, value)
    reservation.room_rate = effective_rate
    reservation.nights = nights
    reservation.total_amount = total
    ensure_invoice(db, reservation)
    db.commit()
    refresh_room_status(db, old_room)
    refresh_room_status(db, room)
    return get_reservation_or_404(db, reservation.id)


def check_in_reservation(db: Session, reservation: Reservation) -> Reservation:
    if reservation.booking_status in [BookingStatus.CANCELLED, BookingStatus.CHECKED_OUT]:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Reservation cannot be checked in.")
    reservation.booking_status = BookingStatus.CHECKED_IN
    reservation.checked_in_at = datetime.now(timezone.utc)
    reservation.room.status = RoomStatus.OCCUPIED
    ensure_invoice(db, reservation)
    db.commit()
    return get_reservation_or_404(db, reservation.id)


def check_out_reservation(db: Session, reservation: Reservation) -> Reservation:
    if reservation.booking_status != BookingStatus.CHECKED_IN:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only checked-in reservations can be checked out.")
    reservation.booking_status = BookingStatus.CHECKED_OUT
    reservation.checked_out_at = datetime.now(timezone.utc)
    reservation.room.status = RoomStatus.AVAILABLE
    ensure_invoice(db, reservation)
    db.commit()
    return get_reservation_or_404(db, reservation.id)


def cancel_reservation(db: Session, reservation: Reservation) -> Reservation:
    reservation.booking_status = BookingStatus.CANCELLED
    reservation.room.status = RoomStatus.AVAILABLE
    db.commit()
    return get_reservation_or_404(db, reservation.id)


def extend_stay(db: Session, reservation: Reservation, new_check_out_date: date) -> Reservation:
    if reservation.booking_status == BookingStatus.CANCELLED:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cancelled reservations cannot be extended.")
    if not is_room_available(
        db,
        reservation.room_id,
        reservation.check_in_date,
        new_check_out_date,
        ignore_reservation_id=reservation.id,
    ):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Room is not available for the extended stay.")
    reservation.check_out_date = new_check_out_date
    reservation.nights = calculate_nights(reservation.check_in_date, new_check_out_date)
    reservation.room_rate = resolve_room_rate(db, reservation.room, reservation.check_in_date, reservation.check_out_date)
    reservation.total_amount = reservation_total(
        reservation.room_rate,
        reservation.nights,
        reservation.extra_charges,
        reservation.tax_rate,
        reservation.service_fee_rate,
    )
    ensure_invoice(db, reservation)
    db.commit()
    return get_reservation_or_404(db, reservation.id)


def move_room(db: Session, reservation: Reservation, new_room_id: int) -> Reservation:
    new_room = db.get(Room, new_room_id)
    if not new_room:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Destination room not found.")
    if new_room.id == reservation.room_id:
        return get_reservation_or_404(db, reservation.id)
    if new_room.capacity < reservation.guests_count:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Destination room capacity is too small.")
    if not is_room_available(
        db,
        new_room.id,
        reservation.check_in_date,
        reservation.check_out_date,
        ignore_reservation_id=reservation.id,
    ):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Destination room is not available.")

    previous_room = reservation.room
    reservation.room_id = new_room.id
    reservation.room_rate = resolve_room_rate(db, new_room, reservation.check_in_date, reservation.check_out_date)
    reservation.total_amount = reservation_total(
        reservation.room_rate,
        reservation.nights,
        reservation.extra_charges,
        reservation.tax_rate,
        reservation.service_fee_rate,
    )
    if reservation.booking_status == BookingStatus.CHECKED_IN:
        new_room.status = RoomStatus.OCCUPIED
    else:
        new_room.status = RoomStatus.RESERVED
    ensure_invoice(db, reservation)
    db.commit()
    refresh_room_status(db, previous_room)
    refresh_room_status(db, new_room)
    return get_reservation_or_404(db, reservation.id)


def delete_reservation(db: Session, reservation: Reservation) -> None:
    db.delete(reservation)
    db.commit()


def calendar_reservations(
    db: Session,
    start: date | None = None,
    days: int = 14,
    room_type: str | None = None,
    status: str | None = None,
) -> list[dict]:
    start_date = start or date.today()
    end_date = start_date.fromordinal(start_date.toordinal() + max(days, 1))
    reservations = (
        db.query(Reservation)
        .join(Guest)
        .join(Room)
        .filter(
            Reservation.booking_status != BookingStatus.CANCELLED,
            Reservation.check_in_date < end_date,
            Reservation.check_out_date > start_date,
        )
        .all()
    )
    if room_type:
        reservations = [reservation for reservation in reservations if reservation.room.room_type == room_type]
    if status:
        reservations = [reservation for reservation in reservations if reservation.booking_status == status]
    return [
        {
            "id": reservation.id,
            "booking_code": reservation.booking_code,
            "room_id": reservation.room_id,
            "guest_name": reservation.guest.full_name,
            "room_number": reservation.room.room_number,
            "check_in_date": reservation.check_in_date,
            "check_out_date": reservation.check_out_date,
            "booking_status": reservation.booking_status,
        }
        for reservation in reservations
    ]


def _conflicts_for_window(
    db: Session,
    *,
    room_id: int,
    check_in_date: date,
    check_out_date: date,
    ignore_reservation_id: int | None = None,
) -> list[dict]:
    query = (
        db.query(Reservation)
        .join(Guest)
        .filter(
            Reservation.room_id == room_id,
            Reservation.booking_status.in_([BookingStatus.PENDING, BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN]),
            Reservation.check_in_date < check_out_date,
            Reservation.check_out_date > check_in_date,
        )
    )
    if ignore_reservation_id:
        query = query.filter(Reservation.id != ignore_reservation_id)
    conflicts = query.all()
    items: list[dict] = []
    for conflict in conflicts:
        overlap_start = max(conflict.check_in_date, check_in_date)
        overlap_end = min(conflict.check_out_date, check_out_date)
        occupied_dates = []
        current = overlap_start
        while current < overlap_end:
            occupied_dates.append(current)
            current = current.fromordinal(current.toordinal() + 1)
        items.append(
            {
                "reservation_id": conflict.id,
                "room_id": conflict.room_id,
                "occupied_dates": occupied_dates,
                "booking_code": conflict.booking_code,
                "guest_name": conflict.guest.full_name,
            }
        )
    return items


def _suggest_rooms(db: Session, reservation: Reservation, check_in_date: date, check_out_date: date) -> list[int]:
    rooms = db.query(Room).order_by(Room.room_number.asc()).all()
    suggested: list[int] = []
    for room in rooms:
        if room.capacity < reservation.guests_count or room.id == reservation.room_id:
            continue
        if is_room_available(db, room.id, check_in_date, check_out_date, ignore_reservation_id=reservation.id):
            suggested.append(room.id)
        if len(suggested) >= 5:
            break
    return suggested


def move_reservation_on_board(
    db: Session,
    reservation: Reservation,
    *,
    new_room_id: int,
    new_check_in_date: date | None = None,
    new_check_out_date: date | None = None,
) -> tuple[Reservation | None, dict | None]:
    duration = reservation.nights
    target_check_in = new_check_in_date or reservation.check_in_date
    if new_check_in_date and not new_check_out_date:
        target_check_out = target_check_in.fromordinal(target_check_in.toordinal() + duration)
    else:
        target_check_out = new_check_out_date or reservation.check_out_date
    target_room = db.get(Room, new_room_id)
    if not target_room:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Destination room not found.")
    if target_room.capacity < reservation.guests_count:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Destination room capacity is too small.")
    conflicts = _conflicts_for_window(
        db,
        room_id=new_room_id,
        check_in_date=target_check_in,
        check_out_date=target_check_out,
        ignore_reservation_id=reservation.id,
    )
    if conflicts:
        return None, {
            "conflicts": conflicts,
            "suggested_rooms": _suggest_rooms(db, reservation, target_check_in, target_check_out),
        }
    previous_room = reservation.room
    reservation.room_id = target_room.id
    reservation.check_in_date = target_check_in
    reservation.check_out_date = target_check_out
    reservation.nights = calculate_nights(target_check_in, target_check_out)
    reservation.room_rate = resolve_room_rate(db, target_room, target_check_in, target_check_out)
    reservation.total_amount = reservation_total(
        reservation.room_rate,
        reservation.nights,
        reservation.extra_charges,
        reservation.tax_rate,
        reservation.service_fee_rate,
    )
    target_room.status = RoomStatus.OCCUPIED if reservation.booking_status == BookingStatus.CHECKED_IN else RoomStatus.RESERVED
    ensure_invoice(db, reservation)
    db.commit()
    refresh_room_status(db, previous_room)
    refresh_room_status(db, target_room)
    return get_reservation_or_404(db, reservation.id), None
