from sqlalchemy.orm import Session

from app.models.guest import Guest
from app.models.reservation import Reservation
from app.models.room import Room
from app.models.staff import Staff


def search_resources(db: Session, query: str) -> dict:
    like = f"%{query.lower()}%"
    guests = (
        db.query(Guest)
        .filter((Guest.full_name.ilike(like)) | (Guest.email.ilike(like)) | (Guest.id_number.ilike(like)))
        .limit(5)
        .all()
    )
    reservations = (
        db.query(Reservation)
        .join(Guest)
        .filter((Reservation.booking_code.ilike(like)) | (Guest.full_name.ilike(like)))
        .limit(5)
        .all()
    )
    rooms = (
        db.query(Room)
        .filter((Room.room_number.ilike(like)) | (Room.description.ilike(like)))
        .limit(5)
        .all()
    )
    staff = (
        db.query(Staff)
        .filter((Staff.full_name.ilike(like)) | (Staff.position.ilike(like)) | (Staff.email.ilike(like)))
        .limit(5)
        .all()
    )
    return {
        "guests": [
            {
                "id": guest.id,
                "label": guest.full_name,
                "subtitle": guest.email,
                "href": f"/guests/{guest.id}/edit",
                "resource_type": "Guest",
            }
            for guest in guests
        ],
        "reservations": [
            {
                "id": reservation.id,
                "label": reservation.booking_code,
                "subtitle": reservation.guest.full_name if reservation.guest else "Reservation",
                "href": "/reservations",
                "resource_type": "Reservation",
            }
            for reservation in reservations
        ],
        "rooms": [
            {
                "id": room.id,
                "label": room.room_number,
                "subtitle": room.room_type.value if hasattr(room.room_type, "value") else str(room.room_type),
                "href": f"/rooms/{room.id}/edit",
                "resource_type": "Room",
            }
            for room in rooms
        ],
        "staff": [
            {
                "id": member.id,
                "label": member.full_name,
                "subtitle": member.position,
                "href": "/staff",
                "resource_type": "Staff",
            }
            for member in staff
        ],
    }
