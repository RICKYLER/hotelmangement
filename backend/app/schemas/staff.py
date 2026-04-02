from datetime import datetime

from pydantic import EmailStr

from app.models.enums import ShiftType, StaffStatus, UserRole
from app.schemas.common import ORMModel


class StaffBase(ORMModel):
    full_name: str
    position: str
    shift: ShiftType
    contact_number: str
    email: EmailStr
    role: UserRole
    status: StaffStatus = StaffStatus.ACTIVE
    user_id: int | None = None


class StaffCreate(StaffBase):
    pass


class StaffUpdate(ORMModel):
    full_name: str | None = None
    position: str | None = None
    shift: ShiftType | None = None
    contact_number: str | None = None
    email: EmailStr | None = None
    role: UserRole | None = None
    status: StaffStatus | None = None
    user_id: int | None = None


class StaffRead(StaffBase):
    id: int
    created_at: datetime
    updated_at: datetime
