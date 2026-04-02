from datetime import datetime

from pydantic import EmailStr

from app.schemas.common import ORMModel


class HotelSettingsBase(ORMModel):
    hotel_name: str
    address: str
    phone_number: str
    email: EmailStr
    currency: str
    tax_rate: float
    service_fee_rate: float
    low_availability_threshold: int
    check_in_time: str
    check_out_time: str


class HotelSettingsCreate(HotelSettingsBase):
    pass


class HotelSettingsUpdate(ORMModel):
    hotel_name: str | None = None
    address: str | None = None
    phone_number: str | None = None
    email: EmailStr | None = None
    currency: str | None = None
    tax_rate: float | None = None
    service_fee_rate: float | None = None
    low_availability_threshold: int | None = None
    check_in_time: str | None = None
    check_out_time: str | None = None


class HotelSettingsRead(HotelSettingsBase):
    id: int
    created_at: datetime
    updated_at: datetime
