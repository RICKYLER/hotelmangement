import json

from sqlalchemy.orm import Session

from app.models.reservation import Reservation
from app.models.reservation_activity import ReservationActivity
from app.models.user import User


def log_reservation_activity(
    db: Session,
    reservation: Reservation,
    actor: User | None,
    event_type: str,
    title: str,
    detail: str,
    amount: float | None = None,
    payload: dict | None = None,
) -> ReservationActivity:
    activity = ReservationActivity(
        reservation_id=reservation.id,
        actor_id=actor.id if actor else None,
        actor_name=actor.full_name if actor else "System",
        event_type=event_type,
        title=title,
        detail=detail,
        amount=amount,
        payload=json.dumps(payload) if payload else None,
    )
    db.add(activity)
    db.commit()
    db.refresh(activity)
    return activity
