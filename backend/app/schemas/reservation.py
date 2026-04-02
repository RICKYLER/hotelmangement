from datetime import date, datetime

from pydantic import BaseModel

from app.models.enums import BookingStatus, PaymentStatus
from app.schemas.billing import InvoiceRead, PaymentRead
from app.schemas.common import ORMModel
from app.schemas.guest import GuestRead
from app.schemas.room import RoomRead


class ReservationBase(ORMModel):
    guest_id: int
    room_id: int
    check_in_date: date
    check_out_date: date
    guests_count: int
    extra_charges: float = 0.0
    payment_status: PaymentStatus = PaymentStatus.UNPAID
    booking_status: BookingStatus = BookingStatus.PENDING
    special_requests: str | None = None


class ReservationCreate(ReservationBase):
    pass


class ReservationUpdate(ORMModel):
    guest_id: int | None = None
    room_id: int | None = None
    check_in_date: date | None = None
    check_out_date: date | None = None
    guests_count: int | None = None
    extra_charges: float | None = None
    payment_status: PaymentStatus | None = None
    booking_status: BookingStatus | None = None
    special_requests: str | None = None


class ReservationExtendStay(BaseModel):
    new_check_out_date: date


class ReservationMoveRoom(BaseModel):
    new_room_id: int


class AvailabilityQuery(BaseModel):
    room_id: int | None = None
    check_in_date: date
    check_out_date: date
    guests_count: int | None = None


class CheckInPayload(BaseModel):
    note: str | None = None


class CheckOutPayload(BaseModel):
    note: str | None = None


class ReservationRead(ORMModel):
    id: int
    booking_code: str
    guest_id: int
    room_id: int
    created_by: int | None
    check_in_date: date
    check_out_date: date
    guests_count: int
    room_rate: float
    nights: int
    extra_charges: float
    tax_rate: float
    service_fee_rate: float
    total_amount: float
    payment_status: PaymentStatus
    booking_status: BookingStatus
    special_requests: str | None
    checked_in_at: datetime | None
    checked_out_at: datetime | None
    created_at: datetime
    updated_at: datetime
    guest: GuestRead
    room: RoomRead
    invoice: InvoiceRead | None = None
    payments: list[PaymentRead] = []


class CalendarReservation(ORMModel):
    id: int
    booking_code: str
    room_id: int
    guest_name: str
    room_number: str
    check_in_date: date
    check_out_date: date
    booking_status: BookingStatus


class ReservationBoardMove(ORMModel):
    reservation_id: int
    new_room_id: int
    new_check_in_date: date | None = None
    new_check_out_date: date | None = None


class ReservationBoardConflict(ORMModel):
    reservation_id: int
    room_id: int
    occupied_dates: list[date]
    booking_code: str
    guest_name: str


class ReservationBoardMoveConflictResponse(ORMModel):
    conflicts: list[ReservationBoardConflict]
    suggested_rooms: list[int]
