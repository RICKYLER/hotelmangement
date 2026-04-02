from datetime import datetime

from pydantic import EmailStr

from app.schemas.common import ORMModel


class GuestBase(ORMModel):
    full_name: str
    phone_number: str
    email: EmailStr
    address: str
    id_type: str
    id_number: str
    vip: bool = False
    vip_tier: str | None = None
    preferences: str | None = None
    notes: str | None = None
    preferred_room_type: str | None = None
    document_url: str | None = None


class GuestCreate(GuestBase):
    pass


class GuestUpdate(ORMModel):
    full_name: str | None = None
    phone_number: str | None = None
    email: EmailStr | None = None
    address: str | None = None
    id_type: str | None = None
    id_number: str | None = None
    vip: bool | None = None
    vip_tier: str | None = None
    preferences: str | None = None
    notes: str | None = None
    preferred_room_type: str | None = None
    document_url: str | None = None


class GuestRead(GuestBase):
    id: int
    stay_count: int = 0
    unpaid_balance: float = 0.0
    created_at: datetime
    updated_at: datetime
