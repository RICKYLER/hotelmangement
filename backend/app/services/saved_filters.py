import json

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.saved_filter import SavedFilter
from app.models.user import User
from app.schemas.saved_filters import SavedFilterCreate


def list_saved_filters(db: Session, user: User, resource: str | None = None) -> list[SavedFilter]:
    query = db.query(SavedFilter).filter(SavedFilter.user_id == user.id)
    if resource:
        query = query.filter(SavedFilter.resource == resource)
    return query.order_by(SavedFilter.created_at.desc()).all()


def create_saved_filter(db: Session, user: User, payload: SavedFilterCreate) -> SavedFilter:
    saved_filter = SavedFilter(
        user_id=user.id,
        resource=payload.resource,
        name=payload.name,
        query_json=json.dumps(payload.query),
    )
    db.add(saved_filter)
    db.commit()
    db.refresh(saved_filter)
    return saved_filter


def get_saved_filter_or_404(db: Session, saved_filter_id: int, user: User) -> SavedFilter:
    saved_filter = (
        db.query(SavedFilter)
        .filter(SavedFilter.id == saved_filter_id, SavedFilter.user_id == user.id)
        .first()
    )
    if not saved_filter:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Saved filter not found.")
    return saved_filter


def delete_saved_filter(db: Session, saved_filter: SavedFilter) -> None:
    db.delete(saved_filter)
    db.commit()
