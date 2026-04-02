import json
import smtplib
from collections import defaultdict
from email.message import EmailMessage

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.models.enums import MessageChannel, MessageDeliveryStatus
from app.models.invoice import Invoice
from app.models.message_delivery import MessageDelivery
from app.models.message_template import MessageTemplate
from app.models.reservation import Reservation
from app.models.user import User
from app.schemas.communications import MessagePreviewRequest


settings = get_settings()


DEFAULT_TEMPLATES = [
    {
        "key": "reservation_confirmation",
        "channel": MessageChannel.EMAIL,
        "subject_template": "Reservation {booking_code} confirmed at Harbor Light",
        "body_template": (
            "Hello {guest_name},\n\n"
            "Your reservation {booking_code} is confirmed for room {room_number} from {check_in_date} to {check_out_date}.\n"
            "Total estimated charges: {total_amount}.\n\n"
            "We look forward to welcoming you."
        ),
    },
    {
        "key": "arrival_reminder",
        "channel": MessageChannel.EMAIL,
        "subject_template": "Arrival reminder for {booking_code}",
        "body_template": (
            "Hello {guest_name},\n\n"
            "This is a reminder for your upcoming stay in room {room_number} starting {check_in_date}.\n"
            "Please contact the front desk if your arrival time changes."
        ),
    },
    {
        "key": "unpaid_balance_alert",
        "channel": MessageChannel.EMAIL,
        "subject_template": "Outstanding balance for {booking_code}",
        "body_template": (
            "Hello {guest_name},\n\n"
            "Your current balance for reservation {booking_code} is {balance_due}.\n"
            "Please settle the balance with the front desk before departure."
        ),
    },
    {
        "key": "invoice_delivery",
        "channel": MessageChannel.EMAIL,
        "subject_template": "Invoice {invoice_number} from Harbor Light",
        "body_template": (
            "Hello {guest_name},\n\n"
            "Attached is your invoice {invoice_number} for reservation {booking_code}.\n"
            "Invoice total: {invoice_total}\n"
            "Balance due: {balance_due}\n\n"
            "Thank you for staying with us."
        ),
    },
]


class SafeDict(defaultdict):
    def __missing__(self, key):  # type: ignore[override]
        return ""


def ensure_default_templates(db: Session) -> None:
    for payload in DEFAULT_TEMPLATES:
        exists = db.query(MessageTemplate).filter(MessageTemplate.key == payload["key"]).first()
        if not exists:
            db.add(MessageTemplate(**payload))
    db.commit()


def list_templates(db: Session) -> list[MessageTemplate]:
    ensure_default_templates(db)
    return db.query(MessageTemplate).filter(MessageTemplate.is_active.is_(True)).order_by(MessageTemplate.key.asc()).all()


def get_template_or_404(db: Session, template_key: str) -> MessageTemplate:
    ensure_default_templates(db)
    template = (
        db.query(MessageTemplate)
        .filter(MessageTemplate.key == template_key, MessageTemplate.is_active.is_(True))
        .first()
    )
    if not template:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Message template not found.")
    return template


def _reservation_context(db: Session, reservation_id: int) -> tuple[dict, str]:
    reservation = (
        db.query(Reservation)
        .options(joinedload(Reservation.guest), joinedload(Reservation.room), joinedload(Reservation.invoice))
        .filter(Reservation.id == reservation_id)
        .first()
    )
    if not reservation:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Reservation not found.")
    context = {
        "booking_code": reservation.booking_code,
        "guest_name": reservation.guest.full_name,
        "guest_email": reservation.guest.email,
        "room_number": reservation.room.room_number,
        "check_in_date": reservation.check_in_date.isoformat(),
        "check_out_date": reservation.check_out_date.isoformat(),
        "total_amount": f"{reservation.total_amount:.2f}",
        "balance_due": f"{(reservation.invoice.balance_due if reservation.invoice else reservation.total_amount):.2f}",
        "invoice_number": reservation.invoice.invoice_number if reservation.invoice else "",
        "invoice_total": f"{(reservation.invoice.total_amount if reservation.invoice else reservation.total_amount):.2f}",
    }
    return context, reservation.guest.email


def _invoice_context(db: Session, invoice_id: int) -> tuple[dict, str]:
    invoice = (
        db.query(Invoice)
        .options(
            joinedload(Invoice.reservation).joinedload(Reservation.guest),
            joinedload(Invoice.reservation).joinedload(Reservation.room),
        )
        .filter(Invoice.id == invoice_id)
        .first()
    )
    if not invoice:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invoice not found.")
    reservation = invoice.reservation
    context = {
        "invoice_number": invoice.invoice_number,
        "invoice_total": f"{invoice.total_amount:.2f}",
        "balance_due": f"{invoice.balance_due:.2f}",
        "booking_code": reservation.booking_code,
        "guest_name": reservation.guest.full_name,
        "guest_email": reservation.guest.email,
        "room_number": reservation.room.room_number,
        "check_in_date": reservation.check_in_date.isoformat(),
        "check_out_date": reservation.check_out_date.isoformat(),
    }
    return context, reservation.guest.email


def build_resource_context(db: Session, resource_type: str, resource_id: int) -> tuple[dict, str]:
    normalized = resource_type.lower()
    if normalized == "reservation":
        return _reservation_context(db, resource_id)
    if normalized == "invoice":
        return _invoice_context(db, resource_id)
    raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported communication resource.")


def preview_message(db: Session, payload: MessagePreviewRequest) -> dict:
    template = get_template_or_404(db, payload.template_key)
    context, default_to = build_resource_context(db, payload.resource_type, payload.resource_id)
    safe_context = SafeDict(str, context)
    return {
        "channel": template.channel,
        "template_key": template.key,
        "to_address": payload.to_address or default_to,
        "subject": template.subject_template.format_map(safe_context) if template.subject_template else None,
        "body": template.body_template.format_map(safe_context),
    }


def _send_email(to_address: str, subject: str | None, body: str) -> tuple[str, str]:
    if not settings.smtp_host or not settings.smtp_from_email:
        raise RuntimeError("Email delivery is not configured.")
    message = EmailMessage()
    message["From"] = settings.smtp_from_email
    message["To"] = to_address
    if subject:
        message["Subject"] = subject
    message.set_content(body)
    with smtplib.SMTP(settings.smtp_host, settings.smtp_port) as smtp:
        if settings.smtp_use_tls:
            smtp.starttls()
        if settings.smtp_username and settings.smtp_password:
            smtp.login(settings.smtp_username, settings.smtp_password)
        smtp.send_message(message)
    return "smtp", "sent"


def send_message(
    db: Session,
    payload: MessagePreviewRequest,
    current_user: User | None,
) -> MessageDelivery:
    rendered = preview_message(db, payload)
    template = get_template_or_404(db, payload.template_key)
    delivery = MessageDelivery(
        template_id=template.id,
        channel=template.channel,
        status=MessageDeliveryStatus.QUEUED,
        to_address=rendered["to_address"],
        subject=rendered["subject"],
        rendered_body=rendered["body"],
        resource_type=payload.resource_type,
        resource_id=payload.resource_id,
        sent_by=current_user.id if current_user else None,
    )
    db.add(delivery)
    db.commit()
    db.refresh(delivery)
    try:
        if template.channel == MessageChannel.EMAIL:
            provider_name, provider_response = _send_email(
                delivery.to_address,
                delivery.subject,
                delivery.rendered_body,
            )
            delivery.provider_name = provider_name
            delivery.provider_response = provider_response
            delivery.status = MessageDeliveryStatus.SENT
        else:
            raise RuntimeError(f"{template.channel.value} delivery is not configured.")
    except Exception as exc:
        delivery.status = MessageDeliveryStatus.FAILED
        delivery.error_message = str(exc)
        delivery.provider_response = json.dumps({"error": str(exc)})
    db.commit()
    db.refresh(delivery)
    return delivery
