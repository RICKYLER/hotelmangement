from datetime import datetime

from pydantic import EmailStr

from app.models.enums import UserRole
from app.schemas.common import ORMModel


class UserBase(ORMModel):
    username: str
    email: EmailStr
    full_name: str
    role: UserRole
    is_active: bool = True


class UserCreate(UserBase):
    password: str


class UserUpdate(ORMModel):
    full_name: str | None = None
    email: EmailStr | None = None
    role: UserRole | None = None
    is_active: bool | None = None
    password: str | None = None


class UserRead(UserBase):
    id: int
    created_at: datetime
    updated_at: datetime
