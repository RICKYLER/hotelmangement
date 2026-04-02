from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.models.guest import Guest
from app.models.guest_profile import GuestProfile
from app.models.reservation import Reservation
from app.services.pagination import apply_direction, paginate_query
from app.schemas.guest import GuestCreate, GuestUpdate


PROFILE_FIELDS = {
    "vip",
    "vip_tier",
    "preferences",
    "notes",
    "preferred_room_type",
    "document_url",
}


def _ensure_profile(guest: Guest) -> GuestProfile:
    if guest.profile:
        return guest.profile
    profile = GuestProfile(guest_id=guest.id)
    guest.profile = profile
    return profile


def _hydrate_guest_metrics(db: Session, guest: Guest) -> Guest:
    profile = guest.profile
    setattr(guest, "vip", profile.vip if profile else False)
    setattr(guest, "vip_tier", profile.vip_tier if profile else None)
    setattr(guest, "preferences", profile.preferences if profile else None)
    setattr(guest, "notes", profile.notes if profile else None)
    setattr(guest, "preferred_room_type", profile.preferred_room_type if profile else None)
    setattr(guest, "document_url", profile.document_url if profile else None)
    stay_count = db.query(func.count(Reservation.id)).filter(Reservation.guest_id == guest.id).scalar() or 0
    unpaid_balance = (
        db.query(func.coalesce(func.sum(Reservation.total_amount), 0.0))
        .filter(Reservation.guest_id == guest.id, Reservation.payment_status != "Paid")
        .scalar()
        or 0.0
    )
    setattr(guest, "stay_count", int(stay_count))
    setattr(guest, "unpaid_balance", round(float(unpaid_balance), 2))
    return guest


def list_guests(
    db: Session,
    search: str | None = None,
    page: int | None = None,
    page_size: int | None = None,
    sort_by: str = "created_at",
    sort_dir: str = "desc",
) -> list[Guest] | tuple[list[Guest], int, int, int]:
    query = db.query(Guest).options(joinedload(Guest.profile))
    if search:
        like = f"%{search.lower()}%"
        query = query.filter(
            (Guest.full_name.ilike(like))
            | (Guest.email.ilike(like))
            | (Guest.phone_number.ilike(like))
            | (Guest.id_number.ilike(like))
        )
    sort_map = {
        "created_at": Guest.created_at,
        "full_name": Guest.full_name,
        "email": Guest.email,
    }
    ordered_query = query.order_by(apply_direction(sort_map.get(sort_by, Guest.created_at), sort_dir))
    if page is None or page_size is None:
        return [_hydrate_guest_metrics(db, guest) for guest in ordered_query.all()]
    guests, total, safe_page, safe_page_size = paginate_query(ordered_query, page, page_size)
    return [_hydrate_guest_metrics(db, guest) for guest in guests], total, safe_page, safe_page_size


def get_guest_or_404(db: Session, guest_id: int) -> Guest:
    guest = db.query(Guest).options(joinedload(Guest.profile)).filter(Guest.id == guest_id).first()
    if not guest:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Guest not found.")
    return _hydrate_guest_metrics(db, guest)


def create_guest(db: Session, payload: GuestCreate) -> Guest:
    if db.query(Guest).filter(Guest.email == payload.email).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Guest email already exists.")
    data = payload.model_dump()
    profile_data = {field: data.pop(field) for field in list(data.keys()) if field in PROFILE_FIELDS}
    guest = Guest(**data)
    db.add(guest)
    db.flush()
    guest.profile = GuestProfile(guest_id=guest.id, **profile_data)
    db.commit()
    db.refresh(guest)
    return get_guest_or_404(db, guest.id)


def update_guest(db: Session, guest: Guest, payload: GuestUpdate) -> Guest:
    data = payload.model_dump(exclude_unset=True)
    profile = _ensure_profile(guest)
    for field, value in data.items():
        if field in PROFILE_FIELDS:
            setattr(profile, field, value)
        else:
            setattr(guest, field, value)
    db.commit()
    db.refresh(guest)
    return get_guest_or_404(db, guest.id)


def delete_guest(db: Session, guest: Guest) -> None:
    has_reservations = db.query(Reservation).filter(Reservation.guest_id == guest.id).first()
    if has_reservations:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete a guest with reservation history.",
        )
    db.delete(guest)
    db.commit()


def get_guest_history(db: Session, guest_id: int) -> list[Reservation]:
    get_guest_or_404(db, guest_id)
    return (
        db.query(Reservation)
        .options(joinedload(Reservation.room))
        .filter(Reservation.guest_id == guest_id)
        .order_by(Reservation.created_at.desc())
        .all()
    )
