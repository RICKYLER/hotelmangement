from fastapi import APIRouter, Depends, status

from app.api.deps import CurrentUser, DBSession, require_permissions
from app.core.permissions import Permission
from app.models.reservation import Reservation
from app.schemas.approvals import ApprovalRequestRead
from app.schemas.billing import (
    AutoAdjustmentCreate,
    InvoiceLineItemCreate,
    InvoiceLineItemRead,
    InvoiceRead,
    PaymentCreate,
    PaymentRead,
    PaymentSettlementCreate,
    RefundRequestCreate,
    ReservationLedgerRead,
)
from app.services import activity as activity_service
from app.services import audit as audit_service
from app.services import billing as billing_service
from app.services import live as live_service
from app.services import notifications as notification_service


router = APIRouter()


def _broadcast_billing_event(
    db: DBSession,
    *,
    reservation_id: int,
    title: str,
    description: str,
    event_type: str = "billing.ledger.updated",
) -> None:
    notification_service.create_notifications_for_permission(
        db,
        notification_type="billing",
        title=title,
        description=description,
        resource_type="Reservation",
        resource_id=reservation_id,
    )
    live_service.live_bus.publish_from_sync(
        event_type,
        topics=["billing", "dashboard", "notifications", "approvals"],
        resource_type="Reservation",
        resource_id=reservation_id,
        permissions=[Permission.BILLING_VIEW, Permission.NOTIFICATIONS_VIEW],
        payload={"reservation_id": reservation_id},
    )


@router.get("/invoices", response_model=list[InvoiceRead], dependencies=[Depends(require_permissions(Permission.BILLING_VIEW))])
def list_invoices(db: DBSession) -> list[InvoiceRead]:
    return [InvoiceRead.model_validate(item) for item in billing_service.list_invoices(db)]


@router.get("/invoices/{invoice_id}", response_model=InvoiceRead, dependencies=[Depends(require_permissions(Permission.BILLING_VIEW))])
def get_invoice(invoice_id: int, db: DBSession) -> InvoiceRead:
    return InvoiceRead.model_validate(billing_service.get_invoice_or_404(db, invoice_id))


@router.get(
    "/reservations/{reservation_id}/ledger",
    response_model=ReservationLedgerRead,
    dependencies=[Depends(require_permissions(Permission.BILLING_VIEW))],
)
def get_reservation_ledger(reservation_id: int, db: DBSession) -> ReservationLedgerRead:
    return ReservationLedgerRead.model_validate(billing_service.get_reservation_ledger(db, reservation_id))


@router.post(
    "/payments",
    response_model=PaymentRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permissions(Permission.BILLING_MANAGE))],
)
def create_payment(payload: PaymentCreate, db: DBSession, current_user: CurrentUser) -> PaymentRead:
    payment = billing_service.create_payment(db, payload)
    reservation = db.get(Reservation, payment.reservation_id)
    if reservation:
        activity_service.log_reservation_activity(
            db,
            reservation,
            current_user,
            "payment.recorded",
            "Payment recorded",
            f"Recorded payment of {payment.amount:.2f} via {payment.payment_method}.",
            amount=payment.amount,
        )
    audit_service.log_action(db, current_user, "payment.recorded", "Payment", f"Recorded payment of {payment.amount:.2f}.", payment.id)
    _broadcast_billing_event(
        db,
        reservation_id=payment.reservation_id,
        title="Payment recorded",
        description=f"Recorded payment of {payment.amount:.2f} via {payment.payment_method.value}.",
    )
    return PaymentRead.model_validate(payment)


@router.post(
    "/settlements",
    response_model=list[PaymentRead],
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permissions(Permission.BILLING_MANAGE))],
)
def create_settlement(payload: PaymentSettlementCreate, db: DBSession, current_user: CurrentUser) -> list[PaymentRead]:
    payments = billing_service.create_payment_settlement(db, payload)
    reservation = db.get(Reservation, payload.reservation_id)
    if reservation:
        total = sum(payment.amount for payment in payments)
        activity_service.log_reservation_activity(
            db,
            reservation,
            current_user,
            "settlement.recorded",
            payload.context,
            f"Recorded {len(payments)} payment entries totaling {total:.2f}.",
            amount=total,
        )
    for payment in payments:
        audit_service.log_action(db, current_user, "payment.recorded", "Payment", f"Recorded payment of {payment.amount:.2f}.", payment.id)
    _broadcast_billing_event(
        db,
        reservation_id=payload.reservation_id,
        title="Settlement recorded",
        description=f"{len(payments)} payment entries were recorded for reservation #{payload.reservation_id}.",
    )
    return [PaymentRead.model_validate(payment) for payment in payments]


@router.post(
    "/adjustments",
    response_model=InvoiceLineItemRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permissions(Permission.BILLING_MANAGE))],
)
def create_adjustment(payload: InvoiceLineItemCreate, db: DBSession, current_user: CurrentUser) -> InvoiceLineItemRead:
    line_item = billing_service.create_line_item(db, payload, current_user)
    reservation = db.get(Reservation, line_item.reservation_id)
    if reservation:
        activity_service.log_reservation_activity(
            db,
            reservation,
            current_user,
            "billing.adjustment",
            line_item.label,
            line_item.description or f"Applied {line_item.category} adjustment.",
            amount=line_item.amount,
        )
    audit_service.log_action(db, current_user, "invoice.adjusted", "InvoiceLineItem", f"Applied line item {line_item.label}.", line_item.id)
    _broadcast_billing_event(
        db,
        reservation_id=line_item.reservation_id,
        title="Invoice adjusted",
        description=f"Line item {line_item.label} was added to the reservation ledger.",
    )
    return InvoiceLineItemRead.model_validate(line_item)


@router.post(
    "/reservations/{reservation_id}/auto-adjustments",
    response_model=list[InvoiceLineItemRead],
    dependencies=[Depends(require_permissions(Permission.BILLING_MANAGE))],
)
def apply_auto_adjustments(
    reservation_id: int,
    payload: AutoAdjustmentCreate,
    db: DBSession,
    current_user: CurrentUser,
) -> list[InvoiceLineItemRead]:
    line_items = billing_service.apply_auto_adjustments(db, reservation_id, payload, current_user)
    reservation = db.get(Reservation, reservation_id)
    if reservation:
        activity_service.log_reservation_activity(
            db,
            reservation,
            current_user,
            "billing.auto_adjustments",
            "Automatic pricing adjustments applied",
            "Updated early/late fee and discount rules for the reservation.",
        )
    _broadcast_billing_event(
        db,
        reservation_id=reservation_id,
        title="Automatic pricing updated",
        description="Pricing-rule adjustments were recalculated for the reservation.",
    )
    return [InvoiceLineItemRead.model_validate(line_item) for line_item in line_items]


@router.post(
    "/refund-requests",
    response_model=ApprovalRequestRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permissions(Permission.BILLING_MANAGE))],
)
def create_refund_request(
    payload: RefundRequestCreate,
    db: DBSession,
    current_user: CurrentUser,
) -> ApprovalRequestRead:
    approval = billing_service.request_refund(db, payload, current_user)
    reservation = db.get(Reservation, payload.reservation_id)
    if reservation:
        activity_service.log_reservation_activity(
            db,
            reservation,
            current_user,
            "refund.requested",
            "Refund requested",
            payload.reason,
            amount=payload.amount * -1,
            payload={"approval_id": approval.id},
        )
    audit_service.log_action(db, current_user, "refund.requested", "ApprovalRequest", f"Requested refund of {payload.amount:.2f}.", approval.id)
    _broadcast_billing_event(
        db,
        reservation_id=payload.reservation_id,
        title="Refund requested",
        description=f"Refund request for {payload.amount:.2f} was submitted for approval.",
        event_type="approval.updated",
    )
    return ApprovalRequestRead.model_validate(approval)
