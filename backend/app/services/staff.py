from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.staff import Staff
from app.services.pagination import apply_direction, paginate_query
from app.schemas.staff import StaffCreate, StaffUpdate


def list_staff(
    db: Session,
    search: str | None = None,
    page: int | None = None,
    page_size: int | None = None,
    sort_by: str = "created_at",
    sort_dir: str = "desc",
) -> list[Staff] | tuple[list[Staff], int, int, int]:
    query = db.query(Staff)
    if search:
        like = f"%{search.lower()}%"
        query = query.filter(
            (Staff.full_name.ilike(like)) | (Staff.position.ilike(like)) | (Staff.email.ilike(like))
        )
    sort_map = {
        "created_at": Staff.created_at,
        "full_name": Staff.full_name,
        "position": Staff.position,
        "email": Staff.email,
    }
    ordered_query = query.order_by(apply_direction(sort_map.get(sort_by, Staff.created_at), sort_dir))
    if page is None or page_size is None:
        return ordered_query.all()
    return paginate_query(ordered_query, page, page_size)


def get_staff_or_404(db: Session, staff_id: int) -> Staff:
    staff_member = db.get(Staff, staff_id)
    if not staff_member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Staff member not found.")
    return staff_member


def create_staff(db: Session, payload: StaffCreate) -> Staff:
    if db.query(Staff).filter(Staff.email == payload.email).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Staff email already exists.")
    staff_member = Staff(**payload.model_dump())
    db.add(staff_member)
    db.commit()
    db.refresh(staff_member)
    return staff_member


def update_staff(db: Session, staff_member: Staff, payload: StaffUpdate) -> Staff:
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(staff_member, field, value)
    db.commit()
    db.refresh(staff_member)
    return staff_member


def delete_staff(db: Session, staff_member: Staff) -> None:
    db.delete(staff_member)
    db.commit()
