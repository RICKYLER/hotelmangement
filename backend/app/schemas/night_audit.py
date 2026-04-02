from datetime import date, datetime

from app.models.enums import NightAuditStatus, PaymentMethod, ShiftSessionStatus
from app.schemas.common import ORMModel


class CashReconciliationEntryBase(ORMModel):
    payment_method: PaymentMethod
    expected_amount: float
    counted_amount: float
    note: str | None = None


class CashReconciliationEntryCreate(CashReconciliationEntryBase):
    pass


class CashReconciliationEntryRead(CashReconciliationEntryBase):
    id: int
    variance_amount: float
    created_at: datetime
    updated_at: datetime


class ShiftHandoverNoteCreate(ORMModel):
    note: str


class ShiftHandoverNoteRead(ORMModel):
    id: int
    author_id: int | None
    note: str
    created_at: datetime
    updated_at: datetime


class ShiftSessionOpen(ORMModel):
    opening_note: str | None = None


class ShiftSessionHandover(ORMModel):
    handover_to_user_id: int | None = None
    closing_note: str | None = None
    notes: list[ShiftHandoverNoteCreate] = []
    reconciliation_entries: list[CashReconciliationEntryCreate] = []


class ShiftSessionRead(ORMModel):
    id: int
    user_id: int
    business_date: date
    status: ShiftSessionStatus
    opened_at: datetime
    handed_over_at: datetime | None
    closed_at: datetime | None
    handover_to_user_id: int | None
    opening_note: str | None
    closing_note: str | None
    expected_cash_amount: float
    counted_cash_amount: float
    variance_amount: float
    handover_notes: list[ShiftHandoverNoteRead] = []
    reconciliation_entries: list[CashReconciliationEntryRead] = []
    created_at: datetime
    updated_at: datetime


class NightAuditSummary(ORMModel):
    business_date: date
    arrivals_count: int
    departures_count: int
    unsettled_folios_count: int
    unpaid_in_house_count: int
    cash_total: float
    card_total: float
    online_total: float
    variance_amount: float
    unsettled_reservations: list[dict]
    departures: list[dict]
    arrivals: list[dict]


class NightAuditRun(ORMModel):
    shift_session_id: int | None = None


class NightAuditRead(ORMModel):
    id: int
    business_date: date
    shift_session_id: int | None
    executed_by: int | None
    status: NightAuditStatus
    snapshot_json: str
    arrivals_count: int
    departures_count: int
    unsettled_folios_count: int
    unpaid_in_house_count: int
    cash_total: float
    card_total: float
    online_total: float
    variance_amount: float
    review_required: bool
    created_at: datetime
    updated_at: datetime
