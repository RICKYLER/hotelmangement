import json
from datetime import date, datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.models.approval_request import ApprovalRequest
from app.models.cash_reconciliation_entry import CashReconciliationEntry
from app.models.enums import (
    ApprovalType,
    BookingStatus,
    NightAuditStatus,
    PaymentMethod,
    PaymentStatus,
    ShiftSessionStatus,
)
from app.models.night_audit import NightAudit
from app.models.payment import Payment
from app.models.reservation import Reservation
from app.models.shift_handover_note import ShiftHandoverNote
from app.models.shift_session import ShiftSession
from app.models.user import User
from app.schemas.approvals import ApprovalRequestCreate
from app.schemas.night_audit import ShiftSessionHandover, ShiftSessionOpen
from app.services import approvals as approvals_service


def current_business_date() -> date:
    return datetime.now(timezone.utc).date()


def _current_shift_query(db: Session, user: User):
    return (
        db.query(ShiftSession)
        .options(
            joinedload(ShiftSession.handover_notes),
            joinedload(ShiftSession.reconciliation_entries),
        )
        .filter(ShiftSession.user_id == user.id, ShiftSession.status == ShiftSessionStatus.OPEN)
        .order_by(ShiftSession.opened_at.desc())
    )


def open_shift(db: Session, user: User, payload: ShiftSessionOpen) -> ShiftSession:
    if _current_shift_query(db, user).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="User already has an open shift.")
    shift = ShiftSession(
        user_id=user.id,
        business_date=current_business_date(),
        status=ShiftSessionStatus.OPEN,
        opened_at=datetime.now(timezone.utc),
        opening_note=payload.opening_note,
    )
    db.add(shift)
    db.commit()
    db.refresh(shift)
    return shift


def get_current_shift(db: Session, user: User) -> ShiftSession | None:
    return _current_shift_query(db, user).first()


def get_shift_or_404(db: Session, shift_id: int) -> ShiftSession:
    shift = (
        db.query(ShiftSession)
        .options(
            joinedload(ShiftSession.handover_notes),
            joinedload(ShiftSession.reconciliation_entries),
        )
        .filter(ShiftSession.id == shift_id)
        .first()
    )
    if not shift:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shift session not found.")
    return shift


def handover_shift(db: Session, shift: ShiftSession, payload: ShiftSessionHandover, reviewer: User) -> ShiftSession:
    if shift.status != ShiftSessionStatus.OPEN:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only open shifts can be handed over.")
    if not payload.notes or not payload.reconciliation_entries:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Shift handover requires notes and cash reconciliation entries.",
        )
    db.query(ShiftHandoverNote).filter(ShiftHandoverNote.shift_session_id == shift.id).delete()
    db.query(CashReconciliationEntry).filter(CashReconciliationEntry.shift_session_id == shift.id).delete()
    expected_cash = 0.0
    counted_cash = 0.0
    variance_total = 0.0
    for note in payload.notes:
        db.add(ShiftHandoverNote(shift_session_id=shift.id, author_id=reviewer.id, note=note.note))
    for entry in payload.reconciliation_entries:
        variance = round(entry.counted_amount - entry.expected_amount, 2)
        db.add(
            CashReconciliationEntry(
                shift_session_id=shift.id,
                payment_method=entry.payment_method,
                expected_amount=entry.expected_amount,
                counted_amount=entry.counted_amount,
                variance_amount=variance,
                note=entry.note,
            )
        )
        if entry.payment_method == PaymentMethod.CASH:
            expected_cash = entry.expected_amount
            counted_cash = entry.counted_amount
        variance_total += variance
    shift.status = ShiftSessionStatus.HANDED_OVER
    shift.handover_to_user_id = payload.handover_to_user_id
    shift.closing_note = payload.closing_note
    shift.handed_over_at = datetime.now(timezone.utc)
    shift.closed_at = shift.handed_over_at
    shift.expected_cash_amount = round(expected_cash, 2)
    shift.counted_cash_amount = round(counted_cash, 2)
    shift.variance_amount = round(variance_total, 2)
    db.commit()
    db.refresh(shift)
    return get_shift_or_404(db, shift.id)


def build_current_summary(db: Session, business_date: date | None = None) -> dict:
    target_date = business_date or current_business_date()
    start_dt = datetime.combine(target_date, datetime.min.time(), tzinfo=timezone.utc)
    end_dt = start_dt + timedelta(days=1)
    arrivals = (
        db.query(Reservation)
        .options(joinedload(Reservation.guest), joinedload(Reservation.invoice))
        .filter(Reservation.check_in_date == target_date, Reservation.booking_status != BookingStatus.CANCELLED)
        .all()
    )
    departures = (
        db.query(Reservation)
        .options(joinedload(Reservation.guest), joinedload(Reservation.invoice))
        .filter(Reservation.check_out_date == target_date, Reservation.booking_status != BookingStatus.CANCELLED)
        .all()
    )
    unsettled = (
        db.query(Reservation)
        .options(joinedload(Reservation.guest), joinedload(Reservation.invoice))
        .filter(
            Reservation.booking_status.in_([BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN]),
            Reservation.payment_status != PaymentStatus.PAID,
        )
        .all()
    )
    unpaid_in_house = [reservation for reservation in unsettled if reservation.booking_status == BookingStatus.CHECKED_IN]
    day_payments = db.query(Payment).filter(Payment.paid_at >= start_dt, Payment.paid_at < end_dt).all()
    payment_totals = {
        PaymentMethod.CASH: 0.0,
        PaymentMethod.CARD: 0.0,
        PaymentMethod.ONLINE: 0.0,
    }
    for payment in day_payments:
        payment_totals[payment.payment_method] += payment.amount
    return {
        "business_date": target_date,
        "arrivals_count": len(arrivals),
        "departures_count": len(departures),
        "unsettled_folios_count": len(unsettled),
        "unpaid_in_house_count": len(unpaid_in_house),
        "cash_total": round(payment_totals[PaymentMethod.CASH], 2),
        "card_total": round(payment_totals[PaymentMethod.CARD], 2),
        "online_total": round(payment_totals[PaymentMethod.ONLINE], 2),
        "variance_amount": 0.0,
        "unsettled_reservations": [
            {
                "id": reservation.id,
                "booking_code": reservation.booking_code,
                "guest_name": reservation.guest.full_name,
                "balance_due": reservation.invoice.balance_due if reservation.invoice else reservation.total_amount,
            }
            for reservation in unsettled[:10]
        ],
        "departures": [
            {
                "id": reservation.id,
                "booking_code": reservation.booking_code,
                "guest_name": reservation.guest.full_name,
            }
            for reservation in departures[:10]
        ],
        "arrivals": [
            {
                "id": reservation.id,
                "booking_code": reservation.booking_code,
                "guest_name": reservation.guest.full_name,
            }
            for reservation in arrivals[:10]
        ],
    }


def get_current_audit(db: Session) -> dict:
    return build_current_summary(db)


def run_night_audit(db: Session, user: User, shift_session_id: int | None = None) -> tuple[NightAudit, ApprovalRequest | None]:
    target_date = current_business_date()
    existing = db.query(NightAudit).filter(NightAudit.business_date == target_date).first()
    if existing:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Night audit already exists for today.")
    shift = db.get(ShiftSession, shift_session_id) if shift_session_id else get_current_shift(db, user)
    summary = build_current_summary(db, target_date)
    variance_amount = shift.variance_amount if shift else 0.0
    summary["variance_amount"] = variance_amount
    review_required = abs(variance_amount) > 0 or summary["unsettled_folios_count"] > 0
    audit = NightAudit(
        business_date=target_date,
        shift_session_id=shift.id if shift else None,
        executed_by=user.id,
        status=NightAuditStatus.NEEDS_REVIEW if review_required else NightAuditStatus.COMPLETED,
        snapshot_json=json.dumps(summary, default=str),
        arrivals_count=summary["arrivals_count"],
        departures_count=summary["departures_count"],
        unsettled_folios_count=summary["unsettled_folios_count"],
        unpaid_in_house_count=summary["unpaid_in_house_count"],
        cash_total=summary["cash_total"],
        card_total=summary["card_total"],
        online_total=summary["online_total"],
        variance_amount=variance_amount,
        review_required=review_required,
    )
    db.add(audit)
    db.commit()
    db.refresh(audit)
    approval = None
    if review_required:
        approval = approvals_service.create_approval_request(
            db,
            ApprovalRequestCreate(
                request_type=ApprovalType.NIGHT_AUDIT,
                resource_type="NightAudit",
                resource_id=audit.id,
                amount=abs(variance_amount),
                reason="Night audit flagged unresolved folios or cash variance.",
                payload=json.dumps(summary, default=str),
            ),
            user,
        )
    return audit, approval


def list_night_audits(db: Session) -> list[NightAudit]:
    return db.query(NightAudit).order_by(NightAudit.business_date.desc()).limit(30).all()
