from datetime import date, timedelta

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.approval_request import ApprovalRequest
from app.models.enums import ApprovalStatus, BookingStatus, HousekeepingStatus, TaskStatus, RoomStatus
from app.models.guest import Guest
from app.models.invoice import Invoice
from app.models.operation_task import OperationTask
from app.models.payment import Payment
from app.models.reservation import Reservation
from app.models.room import Room
from app.models.room_operations import RoomOperations
from app.services.billing import revenue_total_for_month
from app.services.settings import get_or_create_settings


def _occupied_room_nights(db: Session, start: date, end: date) -> tuple[int, int]:
    total_rooms = db.query(func.count(Room.id)).scalar() or 1
    reservations = (
        db.query(Reservation)
        .filter(
            Reservation.booking_status != BookingStatus.CANCELLED,
            Reservation.check_in_date <= end,
            Reservation.check_out_date >= start,
        )
        .all()
    )
    booked_room_nights = 0
    for reservation in reservations:
        overlap_start = max(start, reservation.check_in_date)
        overlap_end = min(end, reservation.check_out_date)
        booked_room_nights += max((overlap_end - overlap_start).days, 0)
    return total_rooms, booked_room_nights


def build_dashboard(db: Session) -> dict:
    today = date.today()
    start_of_month = today.replace(day=1)
    hotel_settings = get_or_create_settings(db)

    total_rooms = db.query(func.count(Room.id)).scalar() or 0
    available_rooms = db.query(func.count(Room.id)).filter(Room.status == RoomStatus.AVAILABLE).scalar() or 0
    occupied_rooms = db.query(func.count(Room.id)).filter(Room.status == RoomStatus.OCCUPIED).scalar() or 0
    reserved_rooms = db.query(func.count(Room.id)).filter(Room.status == RoomStatus.RESERVED).scalar() or 0
    total_guests = db.query(func.count(Guest.id)).scalar() or 0
    today_check_ins = (
        db.query(func.count(Reservation.id))
        .filter(Reservation.check_in_date == today, Reservation.booking_status != BookingStatus.CANCELLED)
        .scalar()
        or 0
    )
    today_check_outs = (
        db.query(func.count(Reservation.id))
        .filter(Reservation.check_out_date == today, Reservation.booking_status != BookingStatus.CANCELLED)
        .scalar()
        or 0
    )
    monthly_revenue = revenue_total_for_month(db, today.year, today.month)
    open_tasks = db.query(func.count(OperationTask.id)).filter(OperationTask.status != TaskStatus.COMPLETED).scalar() or 0
    pending_approvals = (
        db.query(func.count(ApprovalRequest.id))
        .filter(ApprovalRequest.status == ApprovalStatus.PENDING)
        .scalar()
        or 0
    )

    booking_trend = []
    for offset in range(5, -1, -1):
        month_cursor = (start_of_month - timedelta(days=offset * 30)).replace(day=1)
        label = month_cursor.strftime("%b")
        monthly_bookings = (
            db.query(func.count(Reservation.id))
            .filter(
                func.extract("year", Reservation.created_at) == month_cursor.year,
                func.extract("month", Reservation.created_at) == month_cursor.month,
            )
            .scalar()
            or 0
        )
        booking_trend.append(
            {
                "label": label,
                "bookings": int(monthly_bookings),
                "revenue": revenue_total_for_month(db, month_cursor.year, month_cursor.month),
            }
        )

    recent_bookings = (
        db.query(Reservation)
        .join(Guest)
        .join(Room)
        .order_by(Reservation.created_at.desc())
        .limit(6)
        .all()
    )
    room_status_overview = [
        {"status": RoomStatus.AVAILABLE.value, "count": available_rooms},
        {"status": RoomStatus.OCCUPIED.value, "count": occupied_rooms},
        {"status": RoomStatus.RESERVED.value, "count": reserved_rooms},
        {
            "status": RoomStatus.MAINTENANCE.value,
            "count": db.query(func.count(Room.id)).filter(Room.status == RoomStatus.MAINTENANCE).scalar() or 0,
        },
    ]

    notifications = []
    if available_rooms <= hotel_settings.low_availability_threshold:
        notifications.append(
            {
                "type": "capacity",
                "title": "Low room availability",
                "description": f"Only {available_rooms} rooms remain available.",
            }
        )
    if today_check_ins:
        notifications.append(
            {
                "type": "checkin",
                "title": "Upcoming check-ins today",
                "description": f"{today_check_ins} reservations are due for arrival.",
            }
        )
    if today_check_outs:
        notifications.append(
            {
                "type": "checkout",
                "title": "Upcoming check-outs today",
                "description": f"{today_check_outs} reservations are due for departure.",
            }
        )

    dirty_rooms = (
        db.query(func.count(RoomOperations.id))
        .filter(RoomOperations.housekeeping_status == HousekeepingStatus.DIRTY)
        .scalar()
        or 0
    )
    if dirty_rooms:
        notifications.append(
            {
                "type": "housekeeping",
                "title": "Dirty rooms need turnover",
                "description": f"{dirty_rooms} rooms are marked dirty and waiting on housekeeping.",
            }
        )

    unpaid_arrivals = (
        db.query(func.count(Reservation.id))
        .filter(
            Reservation.check_in_date <= today,
            Reservation.booking_status.in_([BookingStatus.CONFIRMED, BookingStatus.CHECKED_IN]),
            Reservation.payment_status != "Paid",
        )
        .scalar()
        or 0
    )
    if unpaid_arrivals:
        notifications.append(
            {
                "type": "billing",
                "title": "Arrivals with unpaid balances",
                "description": f"{unpaid_arrivals} active stays still have outstanding balances.",
            }
        )

    expiring_stays = (
        db.query(func.count(Reservation.id))
        .filter(
            Reservation.check_out_date == today + timedelta(days=1),
            Reservation.booking_status == BookingStatus.CHECKED_IN,
        )
        .scalar()
        or 0
    )
    if expiring_stays:
        notifications.append(
            {
                "type": "departure",
                "title": "Expiring stays tomorrow",
                "description": f"{expiring_stays} checked-in reservations are due to depart tomorrow.",
            }
        )

    task_snapshot = [
        {
            "label": "Open tasks",
            "count": int(open_tasks),
        },
        {
            "label": "Pending approvals",
            "count": int(pending_approvals),
        },
        {
            "label": "Dirty rooms",
            "count": int(dirty_rooms),
        },
    ]

    return {
        "summary": {
            "total_rooms": int(total_rooms),
            "available_rooms": int(available_rooms),
            "occupied_rooms": int(occupied_rooms),
            "reserved_rooms": int(reserved_rooms),
            "total_guests": int(total_guests),
            "today_check_ins": int(today_check_ins),
            "today_check_outs": int(today_check_outs),
            "monthly_revenue": monthly_revenue,
            "open_tasks": int(open_tasks),
            "pending_approvals": int(pending_approvals),
        },
        "booking_trend": booking_trend,
        "recent_bookings": [
            {
                "id": reservation.id,
                "booking_code": reservation.booking_code,
                "guest_name": reservation.guest.full_name,
                "room_number": reservation.room.room_number,
                "check_in_date": reservation.check_in_date,
                "check_out_date": reservation.check_out_date,
                "booking_status": reservation.booking_status,
                "total_amount": reservation.total_amount,
            }
            for reservation in recent_bookings
        ],
        "room_status_overview": room_status_overview,
        "notifications": notifications,
        "task_snapshot": task_snapshot,
    }


def build_reports(db: Session) -> dict:
    today = date.today()
    total_rooms = db.query(func.count(Room.id)).scalar() or 1

    occupancy = []
    revenue = []
    for weeks_back in range(5, -1, -1):
        start = today - timedelta(days=weeks_back * 7)
        end = start + timedelta(days=6)
        total_room_count, booked_room_nights = _occupied_room_nights(db, start, end)
        reservations = (
            db.query(Reservation)
            .filter(
                Reservation.booking_status != BookingStatus.CANCELLED,
                Reservation.check_in_date <= end,
                Reservation.check_out_date >= start,
            )
            .all()
        )
        total_possible = total_room_count * 7
        occupancy.append(
            {
                "period": start.strftime("%d %b"),
                "occupancy_rate": round((booked_room_nights / total_possible) * 100, 2) if total_possible else 0,
                "total_bookings": len(reservations),
            }
        )
        period_revenue = (
            db.query(func.coalesce(func.sum(Payment.amount), 0.0))
            .filter(func.date(Payment.paid_at) >= start, func.date(Payment.paid_at) <= end)
            .scalar()
            or 0.0
        )
        revenue.append({"period": start.strftime("%d %b"), "revenue": round(float(period_revenue), 2)})

    top_room_types = (
        db.query(Room.room_type, func.count(Reservation.id))
        .join(Reservation, Reservation.room_id == Room.id)
        .group_by(Room.room_type)
        .order_by(func.count(Reservation.id).desc())
        .limit(4)
        .all()
    )

    guest_trends = []
    for offset in range(6, -1, -1):
        target_day = today - timedelta(days=offset * 4)
        count = (
            db.query(func.count(Reservation.id))
            .filter(Reservation.check_in_date == target_day, Reservation.booking_status != BookingStatus.CANCELLED)
            .scalar()
            or 0
        )
        guest_trends.append({"period": target_day, "guests": int(count)})

    forecast = []
    for offset in range(0, 7):
        target_day = today + timedelta(days=offset)
        total_room_count, booked_room_nights = _occupied_room_nights(db, target_day, target_day + timedelta(days=1))
        forecast.append(
            {
                "period": target_day.strftime("%d %b"),
                "occupancy_rate": round((booked_room_nights / max(total_room_count, 1)) * 100, 2),
            }
        )

    month_start = today.replace(day=1)
    _, occupied_room_nights = _occupied_room_nights(db, month_start, today + timedelta(days=1))
    total_available_room_nights = total_rooms * max((today - month_start).days + 1, 1)
    room_revenue = (
        db.query(func.coalesce(func.sum(Invoice.subtotal), 0.0))
        .filter(func.date(Invoice.issued_at) >= month_start)
        .scalar()
        or 0.0
    )
    cancelled_reservations = db.query(func.count(Reservation.id)).filter(Reservation.booking_status == BookingStatus.CANCELLED).scalar() or 0
    total_reservations = db.query(func.count(Reservation.id)).scalar() or 1

    metrics = {
        "adr": round(float(room_revenue) / max(occupied_room_nights, 1), 2),
        "revpar": round(float(room_revenue) / max(total_available_room_nights, 1), 2),
        "cancellation_rate": round((cancelled_reservations / max(total_reservations, 1)) * 100, 2),
        "forecast_peak": max((item["occupancy_rate"] for item in forecast), default=0),
    }

    department_revenue_row = (
        db.query(
            func.coalesce(func.sum(Invoice.subtotal), 0.0),
            func.coalesce(func.sum(Invoice.extra_charges_amount), 0.0),
            func.coalesce(func.sum(Invoice.service_fee_amount), 0.0),
            func.coalesce(func.sum(Invoice.tax_amount), 0.0),
        )
        .filter(func.date(Invoice.issued_at) >= month_start)
        .first()
    )
    room_total, extras_total, service_total, tax_total = department_revenue_row or (0.0, 0.0, 0.0, 0.0)
    department_revenue = [
        {"department": "Rooms", "revenue": round(float(room_total or 0.0), 2)},
        {"department": "Services", "revenue": round(float(extras_total or 0.0), 2)},
        {"department": "Fees", "revenue": round(float(service_total or 0.0), 2)},
        {"department": "Tax", "revenue": round(float(tax_total or 0.0), 2)},
    ]

    return {
        "occupancy": occupancy,
        "revenue": revenue,
        "top_room_types": [
            {"room_type": room_type.value if hasattr(room_type, "value") else str(room_type), "reservations": count}
            for room_type, count in top_room_types
        ],
        "guest_trends": guest_trends,
        "forecast": forecast,
        "metrics": metrics,
        "department_revenue": department_revenue,
    }
