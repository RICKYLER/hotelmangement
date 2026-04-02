import json

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.models.approval_request import ApprovalRequest
from app.models.enums import ApprovalType, InvoiceLineItemCategory, PaymentStatus
from app.models.invoice import Invoice
from app.models.invoice_line_item import InvoiceLineItem
from app.models.payment import Payment
from app.models.reservation import Reservation
from app.models.user import User
from app.schemas.approvals import ApprovalRequestCreate
from app.schemas.billing import (
    AutoAdjustmentCreate,
    InvoiceLineItemCreate,
    PaymentCreate,
    PaymentEntryCreate,
    PaymentSettlementCreate,
    RefundRequestCreate,
)
from app.services import approvals as approvals_service
from app.services.pricing import get_applicable_rule


def invoice_number(invoice_id: int) -> str:
    return f"INV-{invoice_id:06d}"


def _line_items_total(db: Session, reservation_id: int) -> float:
    total = (
        db.query(func.coalesce(func.sum(InvoiceLineItem.amount), 0.0))
        .filter(InvoiceLineItem.reservation_id == reservation_id)
        .scalar()
        or 0.0
    )
    return round(float(total), 2)


def calculate_invoice_fields(db: Session, reservation: Reservation) -> dict[str, float]:
    subtotal = reservation.room_rate * reservation.nights
    tax_amount = round(subtotal * reservation.tax_rate, 2)
    service_fee_amount = round(subtotal * reservation.service_fee_rate, 2)
    line_items_total = _line_items_total(db, reservation.id)
    extra_charges_amount = round(reservation.extra_charges + line_items_total, 2)
    total_amount = round(subtotal + tax_amount + service_fee_amount + extra_charges_amount, 2)
    return {
        "subtotal": round(subtotal, 2),
        "tax_amount": tax_amount,
        "service_fee_amount": service_fee_amount,
        "extra_charges_amount": extra_charges_amount,
        "total_amount": total_amount,
    }


def update_payment_status(reservation: Reservation, invoice: Invoice | None) -> PaymentStatus:
    if not invoice or invoice.amount_paid <= 0:
        reservation.payment_status = PaymentStatus.UNPAID
    elif invoice.balance_due <= 0:
        reservation.payment_status = PaymentStatus.PAID
    else:
        reservation.payment_status = PaymentStatus.PARTIAL
    return reservation.payment_status


def ensure_invoice(db: Session, reservation: Reservation) -> Invoice:
    fields = calculate_invoice_fields(db, reservation)
    invoice = reservation.invoice
    if not invoice:
        invoice = Invoice(
            invoice_number="PENDING",
            reservation_id=reservation.id,
            subtotal=fields["subtotal"],
            tax_amount=fields["tax_amount"],
            service_fee_amount=fields["service_fee_amount"],
            extra_charges_amount=fields["extra_charges_amount"],
            total_amount=fields["total_amount"],
            amount_paid=0.0,
            balance_due=fields["total_amount"],
        )
        db.add(invoice)
        db.flush()
        invoice.invoice_number = invoice_number(invoice.id)
    else:
        invoice.subtotal = fields["subtotal"]
        invoice.tax_amount = fields["tax_amount"]
        invoice.service_fee_amount = fields["service_fee_amount"]
        invoice.extra_charges_amount = fields["extra_charges_amount"]
        invoice.total_amount = fields["total_amount"]
        invoice.balance_due = round(max(invoice.total_amount - invoice.amount_paid, 0), 2)
    update_payment_status(reservation, invoice)
    db.flush()
    return invoice


def list_invoices(db: Session) -> list[Invoice]:
    return db.query(Invoice).order_by(Invoice.issued_at.desc()).all()


def get_invoice_or_404(db: Session, invoice_id: int) -> Invoice:
    invoice = (
        db.query(Invoice)
        .options(joinedload(Invoice.payments), joinedload(Invoice.line_items), joinedload(Invoice.reservation))
        .filter(Invoice.id == invoice_id)
        .first()
    )
    if not invoice:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invoice not found.")
    return invoice


def get_reservation_ledger(db: Session, reservation_id: int) -> dict:
    reservation = (
        db.query(Reservation)
        .options(
            joinedload(Reservation.guest),
            joinedload(Reservation.room),
            joinedload(Reservation.invoice).joinedload(Invoice.payments),
            joinedload(Reservation.invoice).joinedload(Invoice.line_items),
            joinedload(Reservation.activities),
        )
        .filter(Reservation.id == reservation_id)
        .first()
    )
    if not reservation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reservation not found.")
    invoice = ensure_invoice(db, reservation)
    db.commit()
    db.refresh(invoice)
    reservation = (
        db.query(Reservation)
        .options(
            joinedload(Reservation.guest),
            joinedload(Reservation.room),
            joinedload(Reservation.invoice).joinedload(Invoice.payments),
            joinedload(Reservation.invoice).joinedload(Invoice.line_items),
            joinedload(Reservation.activities),
        )
        .filter(Reservation.id == reservation_id)
        .first()
    )
    return {
        "invoice": reservation.invoice,
        "payments": sorted(reservation.invoice.payments, key=lambda item: item.paid_at, reverse=True),
        "line_items": sorted(reservation.invoice.line_items, key=lambda item: item.created_at, reverse=True),
        "activity": sorted(reservation.activities, key=lambda item: item.happened_at, reverse=True),
    }


def _upsert_line_item(
    db: Session,
    reservation: Reservation,
    payload: InvoiceLineItemCreate,
    created_by: User | None = None,
) -> InvoiceLineItem:
    invoice = ensure_invoice(db, reservation)
    line_item = None
    if payload.code:
        line_item = (
            db.query(InvoiceLineItem)
            .filter(InvoiceLineItem.invoice_id == invoice.id, InvoiceLineItem.code == payload.code)
            .first()
        )
    amount = round(payload.quantity * payload.unit_amount, 2)
    if line_item:
        line_item.category = payload.category
        line_item.label = payload.label
        line_item.description = payload.description
        line_item.quantity = payload.quantity
        line_item.unit_amount = payload.unit_amount
        line_item.amount = amount
        line_item.is_automatic = payload.is_automatic
        line_item.created_by = created_by.id if created_by else line_item.created_by
    else:
        line_item = InvoiceLineItem(
            invoice_id=invoice.id,
            reservation_id=reservation.id,
            category=payload.category,
            label=payload.label,
            description=payload.description,
            code=payload.code,
            quantity=payload.quantity,
            unit_amount=payload.unit_amount,
            amount=amount,
            is_automatic=payload.is_automatic,
            created_by=created_by.id if created_by else None,
        )
        db.add(line_item)
    db.flush()
    ensure_invoice(db, reservation)
    db.flush()
    return line_item


def create_line_item(db: Session, payload: InvoiceLineItemCreate, created_by: User | None = None) -> InvoiceLineItem:
    reservation = db.get(Reservation, payload.reservation_id)
    if not reservation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reservation not found.")
    line_item = _upsert_line_item(db, reservation, payload, created_by)
    db.commit()
    db.refresh(line_item)
    return line_item


def _delete_line_item_by_code(db: Session, reservation: Reservation, code: str) -> None:
    invoice = ensure_invoice(db, reservation)
    line_item = (
        db.query(InvoiceLineItem)
        .filter(InvoiceLineItem.invoice_id == invoice.id, InvoiceLineItem.code == code)
        .first()
    )
    if line_item:
        db.delete(line_item)
        db.flush()
        ensure_invoice(db, reservation)
        db.flush()


def apply_auto_adjustments(
    db: Session,
    reservation_id: int,
    payload: AutoAdjustmentCreate,
    actor: User | None = None,
) -> list[InvoiceLineItem]:
    reservation = db.get(Reservation, reservation_id)
    if not reservation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reservation not found.")

    rule = get_applicable_rule(db, reservation.room.room_type, reservation.check_in_date)
    base_subtotal = reservation.room_rate * reservation.nights
    updated: list[InvoiceLineItem] = []

    if payload.apply_early_check_in_fee and rule and rule.early_check_in_fee > 0:
        updated.append(
            _upsert_line_item(
                db,
                reservation,
                InvoiceLineItemCreate(
                    reservation_id=reservation.id,
                    category=InvoiceLineItemCategory.FEE,
                    label="Early check-in fee",
                    description="Automatically applied from pricing rules.",
                    code="EARLY_CHECK_IN",
                    quantity=1,
                    unit_amount=rule.early_check_in_fee,
                    is_automatic=True,
                ),
                actor,
            )
        )
    else:
        _delete_line_item_by_code(db, reservation, "EARLY_CHECK_IN")

    if payload.apply_late_check_out_fee and rule and rule.late_check_out_fee > 0:
        updated.append(
            _upsert_line_item(
                db,
                reservation,
                InvoiceLineItemCreate(
                    reservation_id=reservation.id,
                    category=InvoiceLineItemCategory.FEE,
                    label="Late check-out fee",
                    description="Automatically applied from pricing rules.",
                    code="LATE_CHECK_OUT",
                    quantity=1,
                    unit_amount=rule.late_check_out_fee,
                    is_automatic=True,
                ),
                actor,
            )
        )
    else:
        _delete_line_item_by_code(db, reservation, "LATE_CHECK_OUT")

    if payload.apply_corporate_discount and rule and rule.corporate_discount_rate > 0:
        corporate_amount = round(base_subtotal * rule.corporate_discount_rate * -1, 2)
        updated.append(
            _upsert_line_item(
                db,
                reservation,
                InvoiceLineItemCreate(
                    reservation_id=reservation.id,
                    category=InvoiceLineItemCategory.DISCOUNT,
                    label=f"Corporate discount{f' ({payload.corporate_code})' if payload.corporate_code else ''}",
                    description="Automatically applied corporate rate.",
                    code="CORPORATE_DISCOUNT",
                    quantity=1,
                    unit_amount=corporate_amount,
                    is_automatic=True,
                ),
                actor,
            )
        )
    else:
        _delete_line_item_by_code(db, reservation, "CORPORATE_DISCOUNT")

    if payload.promo_code and payload.promo_discount_rate and payload.promo_discount_rate > 0:
        promo_amount = round(base_subtotal * payload.promo_discount_rate * -1, 2)
        updated.append(
            _upsert_line_item(
                db,
                reservation,
                InvoiceLineItemCreate(
                    reservation_id=reservation.id,
                    category=InvoiceLineItemCategory.DISCOUNT,
                    label=f"Promo discount ({payload.promo_code})",
                    description="Promotional adjustment applied by finance/front desk.",
                    code="PROMO_DISCOUNT",
                    quantity=1,
                    unit_amount=promo_amount,
                    is_automatic=True,
                ),
                actor,
            )
        )
    else:
        _delete_line_item_by_code(db, reservation, "PROMO_DISCOUNT")

    db.commit()
    return updated


def _apply_payment_amount(db: Session, reservation: Reservation, invoice: Invoice, amount: float) -> None:
    invoice.amount_paid = round(invoice.amount_paid + amount, 2)
    invoice.balance_due = round(max(invoice.total_amount - invoice.amount_paid, 0), 2)
    update_payment_status(reservation, invoice)
    db.flush()


def create_payment_settlement(
    db: Session,
    payload: PaymentSettlementCreate,
) -> list[Payment]:
    reservation = db.get(Reservation, payload.reservation_id)
    if not reservation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reservation not found.")

    if not payload.payments:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="At least one payment entry is required.")

    invoice = ensure_invoice(db, reservation)
    total_incoming = round(sum(item.amount for item in payload.payments), 2)
    if total_incoming <= 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Settlement total must be greater than zero.")
    if total_incoming - invoice.balance_due > 0.01:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Settlement exceeds the outstanding balance.")

    created: list[Payment] = []
    for entry in payload.payments:
        if entry.amount <= 0:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Payment amounts must be greater than zero.")
        payment = Payment(
            reservation_id=reservation.id,
            invoice_id=invoice.id,
            amount=round(entry.amount, 2),
            payment_method=entry.payment_method,
            note=entry.note or payload.context,
            reference=entry.reference,
            status=PaymentStatus.PAID,
        )
        db.add(payment)
        created.append(payment)
        _apply_payment_amount(db, reservation, invoice, payment.amount)

    db.commit()
    for payment in created:
        db.refresh(payment)
    return created


def create_payment(db: Session, payload: PaymentCreate) -> Payment:
    payments = create_payment_settlement(
        db,
        PaymentSettlementCreate(
            reservation_id=payload.reservation_id,
            context="Quick payment",
            payments=[
                PaymentEntryCreate(
                    amount=payload.amount,
                    payment_method=payload.payment_method,
                    note=payload.note,
                    reference=payload.reference,
                )
            ],
        ),
    )
    return payments[0]


def request_refund(db: Session, payload: RefundRequestCreate, requested_by: User | None) -> ApprovalRequest:
    reservation = db.get(Reservation, payload.reservation_id)
    if not reservation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reservation not found.")
    invoice = ensure_invoice(db, reservation)
    if payload.amount <= 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Refund amount must be greater than zero.")
    if payload.amount - invoice.amount_paid > 0.01:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Refund amount exceeds collected payments.")

    if payload.payment_id:
        payment = db.get(Payment, payload.payment_id)
        if not payment or payment.reservation_id != reservation.id or payment.amount <= 0:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Selected payment cannot be refunded.")
        if payload.amount - payment.amount > 0.01:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Refund amount exceeds the selected payment.")

    approval = approvals_service.create_approval_request(
        db,
        ApprovalRequestCreate(
            request_type=ApprovalType.REFUND,
            resource_type="Payment",
            resource_id=payload.payment_id,
            amount=payload.amount,
            reason=payload.reason,
            payload=json.dumps(
                {
                    "reservation_id": reservation.id,
                    "invoice_id": invoice.id,
                    "payment_id": payload.payment_id,
                    "payment_method": payload.payment_method,
                    "note": payload.note,
                    "reference": payload.reference,
                    "processed": False,
                }
            ),
        ),
        requested_by,
    )
    return approval


def process_approved_refund(db: Session, approval: ApprovalRequest, reviewer: User | None = None) -> Payment | None:
    if approval.request_type != ApprovalType.REFUND or approval.status.value != "Approved" or not approval.payload:
        return None

    payload = json.loads(approval.payload)
    if payload.get("processed"):
        return None

    reservation = db.get(Reservation, payload.get("reservation_id"))
    if not reservation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Refund reservation not found.")
    invoice = ensure_invoice(db, reservation)
    refund_amount = round(float(approval.amount or 0.0), 2)
    if refund_amount <= 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Refund amount is invalid.")

    _upsert_line_item(
        db,
        reservation,
        InvoiceLineItemCreate(
            reservation_id=reservation.id,
            category=InvoiceLineItemCategory.CREDIT,
            label="Approved refund credit",
            description=approval.reason,
            code=f"REFUND_CREDIT_{approval.id}",
            quantity=1,
            unit_amount=refund_amount * -1,
            is_automatic=True,
        ),
        None,
    )
    invoice = ensure_invoice(db, reservation)
    payment = Payment(
        reservation_id=reservation.id,
        invoice_id=invoice.id,
        amount=refund_amount * -1,
        payment_method=payload.get("payment_method", "Card"),
        note=payload.get("note") or approval.reason,
        reference=payload.get("reference"),
        status=PaymentStatus.PAID,
    )
    db.add(payment)
    _apply_payment_amount(db, reservation, invoice, payment.amount)
    payload["processed"] = True
    approval.payload = json.dumps(payload)
    db.commit()
    db.refresh(payment)
    if reviewer:
        from app.services.activity import log_reservation_activity

        log_reservation_activity(
            db,
            reservation,
            reviewer,
            "refund.processed",
            "Refund processed",
            f"Processed refund approval #{approval.id} for {refund_amount:.2f}.",
            amount=payment.amount,
            payload={"approval_id": approval.id},
        )
    return payment


def revenue_total_for_month(db: Session, year: int, month: int) -> float:
    total = (
        db.query(func.coalesce(func.sum(Payment.amount), 0.0))
        .filter(func.extract("year", Payment.paid_at) == year, func.extract("month", Payment.paid_at) == month)
        .scalar()
    )
    return round(float(total or 0.0), 2)
