from datetime import datetime

from pydantic import Field

from app.models.enums import InvoiceLineItemCategory, PaymentMethod, PaymentStatus
from app.schemas.common import ORMModel


class PaymentCreate(ORMModel):
    reservation_id: int
    amount: float
    payment_method: PaymentMethod
    note: str | None = None
    reference: str | None = None


class PaymentEntryCreate(ORMModel):
    amount: float
    payment_method: PaymentMethod
    note: str | None = None
    reference: str | None = None


class PaymentSettlementCreate(ORMModel):
    reservation_id: int
    context: str = "Settlement"
    payments: list[PaymentEntryCreate] = Field(default_factory=list)


class PaymentRead(ORMModel):
    id: int
    reservation_id: int
    invoice_id: int | None
    amount: float
    payment_method: PaymentMethod
    status: PaymentStatus
    note: str | None
    reference: str | None
    paid_at: datetime


class InvoiceLineItemBase(ORMModel):
    reservation_id: int
    category: InvoiceLineItemCategory
    label: str
    description: str | None = None
    code: str | None = None
    quantity: float = 1.0
    unit_amount: float
    is_automatic: bool = False


class InvoiceLineItemCreate(InvoiceLineItemBase):
    pass


class InvoiceLineItemRead(ORMModel):
    id: int
    invoice_id: int
    reservation_id: int
    category: InvoiceLineItemCategory
    label: str
    description: str | None
    code: str | None
    quantity: float
    unit_amount: float
    amount: float
    is_automatic: bool
    created_by: int | None
    created_at: datetime


class AutoAdjustmentCreate(ORMModel):
    apply_early_check_in_fee: bool = False
    apply_late_check_out_fee: bool = False
    apply_corporate_discount: bool = False
    corporate_code: str | None = None
    promo_code: str | None = None
    promo_discount_rate: float | None = None


class RefundRequestCreate(ORMModel):
    reservation_id: int
    payment_id: int | None = None
    amount: float
    reason: str
    payment_method: PaymentMethod = PaymentMethod.CARD
    note: str | None = None
    reference: str | None = None


class ReservationActivityRead(ORMModel):
    id: int
    reservation_id: int
    actor_id: int | None
    actor_name: str | None
    event_type: str
    title: str
    detail: str
    amount: float | None
    payload: str | None
    happened_at: datetime


class InvoiceRead(ORMModel):
    id: int
    invoice_number: str
    reservation_id: int
    subtotal: float
    tax_amount: float
    service_fee_amount: float
    extra_charges_amount: float
    total_amount: float
    amount_paid: float
    balance_due: float
    issued_at: datetime


class ReservationLedgerRead(ORMModel):
    invoice: InvoiceRead
    payments: list[PaymentRead]
    line_items: list[InvoiceLineItemRead]
    activity: list[ReservationActivityRead]
