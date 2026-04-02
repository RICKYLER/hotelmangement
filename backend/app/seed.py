from datetime import date, datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.core.permissions import Permission
from app.core.security import get_password_hash
from app.models.approval_request import ApprovalRequest
from app.models.audit_log import AuditLog
from app.models.enums import (
    ApprovalStatus,
    ApprovalType,
    BookingStatus,
    HousekeepingStatus,
    InvoiceLineItemCategory,
    RoomStatus,
    RoomType,
    ShiftType,
    TaskPriority,
    TaskStatus,
    TaskType,
    UserRole,
)
from app.models.guest import Guest
from app.models.guest_profile import GuestProfile
from app.models.operation_task import OperationTask
from app.models.payment import Payment
from app.models.pricing_rule import PricingRule
from app.models.reservation import Reservation
from app.models.reservation_activity import ReservationActivity
from app.models.room import Room
from app.models.room_operations import RoomOperations
from app.models.staff import Staff
from app.models.user import User
from app.models.user_permission import UserPermission
from app.schemas.billing import (
    AutoAdjustmentCreate,
    InvoiceLineItemCreate,
    PaymentCreate,
    PaymentEntryCreate,
    PaymentSettlementCreate,
    RefundRequestCreate,
)
from app.schemas.reservation import ReservationCreate
from app.services import activity as activity_service
from app.services import billing as billing_service
from app.services import reservation as reservation_service
from app.services.settings import get_or_create_settings


DEFAULT_PASSWORD = "Hotel@123"


def seed_users(db: Session) -> dict[str, User]:
    users = {
        "admin": {
            "username": "admin",
            "email": "admin@harborlight.com",
            "full_name": "Alicia Morgan",
            "role": UserRole.ADMIN,
        },
        "reception": {
            "username": "reception",
            "email": "frontdesk@harborlight.com",
            "full_name": "Noah Bennett",
            "role": UserRole.RECEPTIONIST,
        },
        "staff": {
            "username": "staff",
            "email": "ops@harborlight.com",
            "full_name": "Priya Raman",
            "role": UserRole.STAFF,
        },
        "finance": {
            "username": "finance",
            "email": "finance@harborlight.com",
            "full_name": "Caleb Wong",
            "role": UserRole.STAFF,
        },
        "manager": {
            "username": "manager",
            "email": "manager@harborlight.com",
            "full_name": "Maya Lim",
            "role": UserRole.STAFF,
        },
        "housekeeping": {
            "username": "housekeeping",
            "email": "housekeeping.lead@harborlight.com",
            "full_name": "Marcus Tan",
            "role": UserRole.STAFF,
        },
    }
    result: dict[str, User] = {}
    for key, payload in users.items():
        user = db.query(User).filter(User.username == payload["username"]).first()
        if not user:
            user = User(
                username=payload["username"],
                email=payload["email"],
                full_name=payload["full_name"],
                role=payload["role"],
                is_active=True,
                hashed_password=get_password_hash(DEFAULT_PASSWORD),
            )
            db.add(user)
            db.flush()
        result[key] = user
    db.commit()
    return result


def seed_staff(db: Session, users: dict[str, User]) -> None:
    staff_rows = [
        {
            "user_id": users["admin"].id,
            "full_name": "Alicia Morgan",
            "position": "General Manager",
            "shift": ShiftType.MORNING,
            "contact_number": "+65 9123 1001",
            "email": "admin@harborlight.com",
            "role": UserRole.ADMIN,
        },
        {
            "user_id": users["reception"].id,
            "full_name": "Noah Bennett",
            "position": "Front Office Supervisor",
            "shift": ShiftType.EVENING,
            "contact_number": "+65 9123 1002",
            "email": "frontdesk@harborlight.com",
            "role": UserRole.RECEPTIONIST,
        },
        {
            "user_id": users["staff"].id,
            "full_name": "Priya Raman",
            "position": "Operations Coordinator",
            "shift": ShiftType.ROTATING,
            "contact_number": "+65 9123 1003",
            "email": "ops@harborlight.com",
            "role": UserRole.STAFF,
        },
        {
            "full_name": "Marcus Tan",
            "position": "Housekeeping Lead",
            "shift": ShiftType.MORNING,
            "contact_number": "+65 9123 1004",
            "email": "housekeeping.lead@harborlight.com",
            "role": UserRole.STAFF,
            "user_id": users["housekeeping"].id,
        },
        {
            "user_id": users["manager"].id,
            "full_name": "Maya Lim",
            "position": "Operations Manager",
            "shift": ShiftType.ROTATING,
            "contact_number": "+65 9123 1005",
            "email": "manager@harborlight.com",
            "role": UserRole.STAFF,
        },
        {
            "user_id": users["finance"].id,
            "full_name": "Caleb Wong",
            "position": "Finance Executive",
            "shift": ShiftType.MORNING,
            "contact_number": "+65 9123 1006",
            "email": "finance@harborlight.com",
            "role": UserRole.STAFF,
        },
    ]
    for payload in staff_rows:
        exists = db.query(Staff).filter(Staff.email == payload["email"]).first()
        if not exists:
            db.add(Staff(**payload))
    db.commit()


def seed_rooms(db: Session) -> list[Room]:
    room_definitions = [
        ("101", RoomType.STANDARD, 1, 145, 2, RoomStatus.AVAILABLE),
        ("102", RoomType.STANDARD, 1, 145, 2, RoomStatus.AVAILABLE),
        ("103", RoomType.DELUXE, 1, 210, 2, RoomStatus.AVAILABLE),
        ("104", RoomType.FAMILY, 1, 255, 4, RoomStatus.AVAILABLE),
        ("201", RoomType.STANDARD, 2, 155, 2, RoomStatus.AVAILABLE),
        ("202", RoomType.DELUXE, 2, 220, 2, RoomStatus.AVAILABLE),
        ("203", RoomType.DELUXE, 2, 220, 3, RoomStatus.AVAILABLE),
        ("204", RoomType.SUITE, 2, 340, 2, RoomStatus.AVAILABLE),
        ("205", RoomType.FAMILY, 2, 270, 4, RoomStatus.AVAILABLE),
        ("301", RoomType.STANDARD, 3, 165, 2, RoomStatus.AVAILABLE),
        ("302", RoomType.DELUXE, 3, 230, 2, RoomStatus.AVAILABLE),
        ("303", RoomType.SUITE, 3, 360, 2, RoomStatus.MAINTENANCE),
        ("304", RoomType.FAMILY, 3, 285, 5, RoomStatus.AVAILABLE),
    ]
    rooms: list[Room] = []
    for room_number, room_type, floor, price, capacity, status in room_definitions:
        room = db.query(Room).filter(Room.room_number == room_number).first()
        if not room:
            room = Room(
                room_number=room_number,
                room_type=room_type,
                floor=floor,
                price_per_night=price,
                capacity=capacity,
                status=status,
                description=f"{room_type.value} room with curated amenities and city-facing comfort.",
            )
            db.add(room)
            db.flush()
        rooms.append(room)
    db.commit()
    return rooms


def seed_guests(db: Session) -> list[Guest]:
    guest_rows = [
        ("Emma Wilson", "+1 202-555-0101", "emma.wilson@example.com", "17 Orchard St, Singapore", "Passport", "P123456"),
        ("Daniel Lee", "+65 9000 2002", "daniel.lee@example.com", "12 Marina View, Singapore", "National ID", "S1234567D"),
        ("Sophia Clark", "+61 412 000 321", "sophia.clark@example.com", "4 Bay Road, Sydney", "Passport", "A992211"),
        ("Liam Chen", "+65 9888 4312", "liam.chen@example.com", "5 Holland Rise, Singapore", "National ID", "S8123456A"),
        ("Olivia Scott", "+44 7700 900123", "olivia.scott@example.com", "22 Bridge Lane, London", "Passport", "UK778899"),
        ("Mason Kumar", "+91 98111 45000", "mason.kumar@example.com", "44 Jubilee Hills, Hyderabad", "Passport", "K987654"),
    ]
    guests: list[Guest] = []
    for full_name, phone_number, email, address, id_type, id_number in guest_rows:
        guest = db.query(Guest).filter(Guest.email == email).first()
        if not guest:
            guest = Guest(
                full_name=full_name,
                phone_number=phone_number,
                email=email,
                address=address,
                id_type=id_type,
                id_number=id_number,
            )
            db.add(guest)
            db.flush()
        guests.append(guest)
    db.commit()
    return guests


def seed_guest_profiles(db: Session, guests: list[Guest]) -> None:
    profiles = {
        "Emma Wilson": {
            "vip": True,
            "vip_tier": "Gold",
            "preferences": "Prefers high floor, hypoallergenic pillows, and sparkling water on arrival.",
            "notes": "Repeat corporate guest. Approves airport transfer upsell.",
            "preferred_room_type": RoomType.SUITE.value,
            "document_url": "https://example.com/documents/emma-passport.pdf",
        },
        "Daniel Lee": {
            "vip": False,
            "preferences": "Late arrival. Needs express check-in and extra towels.",
            "notes": "Requested quiet wing close to elevator.",
            "preferred_room_type": RoomType.DELUXE.value,
        },
        "Sophia Clark": {
            "vip": True,
            "vip_tier": "Platinum",
            "preferences": "Welcome fruit plate, ocean-facing room, and flexible checkout.",
            "notes": "Travel advisor referral. Strong candidate for loyalty outreach.",
            "preferred_room_type": RoomType.SUITE.value,
        },
        "Liam Chen": {
            "vip": False,
            "preferences": "Family stay with crib and connecting-room preference.",
            "notes": "Arriving with children. Offer breakfast bundle on arrival.",
            "preferred_room_type": RoomType.FAMILY.value,
        },
    }
    for guest in guests:
        payload = profiles.get(guest.full_name)
        if not payload:
            continue
        profile = db.query(GuestProfile).filter(GuestProfile.guest_id == guest.id).first()
        if not profile:
            profile = GuestProfile(guest_id=guest.id)
            db.add(profile)
        for field, value in payload.items():
            setattr(profile, field, value)
    db.commit()


def seed_reservations(db: Session, admin_user: User, rooms: list[Room], guests: list[Guest]) -> None:
    if db.query(Reservation).count():
        return

    room_map = {room.room_number: room for room in rooms}
    guest_map = {guest.full_name: guest for guest in guests}
    today = date.today()

    reservations = [
        {
            "guest": guest_map["Emma Wilson"],
            "room": room_map["204"],
            "check_in_date": today,
            "check_out_date": today + timedelta(days=3),
            "guests_count": 2,
            "extra_charges": 45,
            "booking_status": BookingStatus.CHECKED_IN,
            "payment_amount": 250,
        },
        {
            "guest": guest_map["Daniel Lee"],
            "room": room_map["103"],
            "check_in_date": today + timedelta(days=1),
            "check_out_date": today + timedelta(days=4),
            "guests_count": 2,
            "extra_charges": 20,
            "booking_status": BookingStatus.CONFIRMED,
            "payment_amount": 0,
        },
        {
            "guest": guest_map["Sophia Clark"],
            "room": room_map["101"],
            "check_in_date": today - timedelta(days=5),
            "check_out_date": today - timedelta(days=2),
            "guests_count": 2,
            "extra_charges": 35,
            "booking_status": BookingStatus.CONFIRMED,
            "post_action": "check_out",
            "payment_amount": 420,
        },
        {
            "guest": guest_map["Liam Chen"],
            "room": room_map["205"],
            "check_in_date": today + timedelta(days=2),
            "check_out_date": today + timedelta(days=5),
            "guests_count": 3,
            "extra_charges": 0,
            "booking_status": BookingStatus.PENDING,
            "payment_amount": 0,
        },
        {
            "guest": guest_map["Olivia Scott"],
            "room": room_map["302"],
            "check_in_date": today,
            "check_out_date": today + timedelta(days=2),
            "guests_count": 2,
            "extra_charges": 18,
            "booking_status": BookingStatus.CONFIRMED,
            "payment_amount": 120,
        },
        {
            "guest": guest_map["Mason Kumar"],
            "room": room_map["304"],
            "check_in_date": today + timedelta(days=4),
            "check_out_date": today + timedelta(days=8),
            "guests_count": 4,
            "extra_charges": 60,
            "booking_status": BookingStatus.CONFIRMED,
            "payment_amount": 0,
        },
    ]

    for item in reservations:
        reservation = reservation_service.create_reservation(
            db,
            ReservationCreate(
                guest_id=item["guest"].id,
                room_id=item["room"].id,
                check_in_date=item["check_in_date"],
                check_out_date=item["check_out_date"],
                guests_count=item["guests_count"],
                extra_charges=item["extra_charges"],
                booking_status=item["booking_status"],
                special_requests="Seeded reservation for demo workflows.",
            ),
            admin_user,
        )
        if item.get("post_action") == "check_out":
            reservation_service.check_in_reservation(db, reservation)
            reservation = reservation_service.check_out_reservation(db, reservation)
        if item["payment_amount"] > 0:
            billing_service.create_payment(
                db,
                PaymentCreate(
                    reservation_id=reservation.id,
                    amount=item["payment_amount"],
                    payment_method="Card",
                    note="Seed payment",
                    reference=f"PMT-{reservation.id:04d}",
                ),
            )


def seed_permission_overrides(db: Session, users: dict[str, User]) -> None:
    assignments = {
        "finance": [
            Permission.BILLING_VIEW,
            Permission.BILLING_MANAGE,
            Permission.REPORTS_VIEW,
            Permission.APPROVALS_VIEW,
            Permission.APPROVALS_REVIEW,
        ],
        "manager": [
            Permission.DASHBOARD_VIEW,
            Permission.ROOMS_VIEW,
            Permission.GUESTS_VIEW,
            Permission.RESERVATIONS_VIEW,
            Permission.REPORTS_VIEW,
            Permission.STAFF_VIEW,
            Permission.SETTINGS_VIEW,
            Permission.TASKS_VIEW,
            Permission.APPROVALS_VIEW,
            Permission.APPROVALS_REVIEW,
            Permission.AUDIT_VIEW,
        ],
        "housekeeping": [
            Permission.ROOMS_VIEW,
            Permission.TASKS_VIEW,
            Permission.TASKS_MANAGE,
        ],
    }
    for key, permissions in assignments.items():
        user = users[key]
        existing = {
            permission
            for permission, in db.query(UserPermission.permission).filter(UserPermission.user_id == user.id).all()
        }
        for permission in permissions:
            if permission in existing:
                continue
            db.add(UserPermission(user_id=user.id, permission=permission, granted_by=users["admin"].id))
    db.commit()


def seed_room_operations(db: Session, rooms: list[Room]) -> None:
    operation_map = {
        "101": {"housekeeping_status": HousekeepingStatus.CLEAN, "notes": "Ready for same-day arrival."},
        "102": {"housekeeping_status": HousekeepingStatus.INSPECTED, "notes": "Turned around after VIP departure."},
        "103": {"housekeeping_status": HousekeepingStatus.DIRTY, "notes": "Awaiting housekeeping turnover before tomorrow arrival."},
        "104": {"housekeeping_status": HousekeepingStatus.CLEAN, "notes": "Family amenities staged."},
        "201": {"housekeeping_status": HousekeepingStatus.CLEAN, "notes": "Deep-clean completed this morning."},
        "202": {"housekeeping_status": HousekeepingStatus.DIRTY, "notes": "Mini bar restock pending."},
        "203": {"housekeeping_status": HousekeepingStatus.INSPECTED, "notes": "Front office requested early-arrival readiness."},
        "204": {"housekeeping_status": HousekeepingStatus.CLEAN, "notes": "Occupied suite under stayover service."},
        "205": {"housekeeping_status": HousekeepingStatus.CLEAN, "notes": "Family setup verified."},
        "301": {"housekeeping_status": HousekeepingStatus.CLEAN, "notes": "Ready for sale."},
        "302": {"housekeeping_status": HousekeepingStatus.INSPECTED, "notes": "Late checkout approved for current stay."},
        "303": {"housekeeping_status": HousekeepingStatus.OUT_OF_SERVICE, "notes": "AC maintenance in progress."},
        "304": {"housekeeping_status": HousekeepingStatus.DIRTY, "notes": "Post-checkout inspection required."},
    }
    now = datetime.now(timezone.utc)
    for room in rooms:
        payload = operation_map.get(room.room_number)
        if not payload:
            continue
        operations = db.query(RoomOperations).filter(RoomOperations.room_id == room.id).first()
        if not operations:
            operations = RoomOperations(room_id=room.id)
            db.add(operations)
        operations.housekeeping_status = payload["housekeeping_status"]
        operations.notes = payload["notes"]
        if operations.housekeeping_status in {HousekeepingStatus.CLEAN, HousekeepingStatus.INSPECTED}:
            operations.last_cleaned_at = now - timedelta(hours=4)
        if operations.housekeeping_status == HousekeepingStatus.INSPECTED:
            operations.last_inspected_at = now - timedelta(hours=2)
        if operations.housekeeping_status == HousekeepingStatus.OUT_OF_SERVICE:
            room.status = RoomStatus.MAINTENANCE
    db.commit()


def seed_pricing_rules(db: Session) -> None:
    if db.query(PricingRule).count():
        return

    today = date.today()
    quarter_end_month = ((today.month - 1) // 3 + 1) * 3
    quarter_end = date(today.year, quarter_end_month, 28)
    next_quarter_start = quarter_end + timedelta(days=1)
    next_quarter_end_month = min(quarter_end_month + 3, 12)
    next_quarter_end = date(today.year if next_quarter_end_month > quarter_end_month else today.year + 1, next_quarter_end_month, 28)

    rules = [
        PricingRule(
            room_type=RoomType.STANDARD,
            season_name="Spring Corporate",
            effective_from=today.replace(day=1),
            effective_to=quarter_end,
            base_price=158,
            weekend_price=172,
            corporate_discount_rate=0.08,
            early_check_in_fee=25,
            late_check_out_fee=35,
        ),
        PricingRule(
            room_type=RoomType.DELUXE,
            season_name="Spring Corporate",
            effective_from=today.replace(day=1),
            effective_to=quarter_end,
            base_price=228,
            weekend_price=248,
            corporate_discount_rate=0.1,
            early_check_in_fee=35,
            late_check_out_fee=45,
        ),
        PricingRule(
            room_type=RoomType.SUITE,
            season_name="Executive Peak",
            effective_from=today.replace(day=1),
            effective_to=quarter_end,
            base_price=372,
            weekend_price=410,
            corporate_discount_rate=0.12,
            early_check_in_fee=55,
            late_check_out_fee=65,
        ),
        PricingRule(
            room_type=RoomType.FAMILY,
            season_name="School Holiday",
            effective_from=next_quarter_start,
            effective_to=next_quarter_end,
            base_price=298,
            weekend_price=328,
            corporate_discount_rate=0.05,
            early_check_in_fee=40,
            late_check_out_fee=50,
        ),
    ]
    db.add_all(rules)
    db.commit()


def seed_tasks(db: Session, rooms: list[Room]) -> None:
    if db.query(OperationTask).count():
        return

    room_map = {room.room_number: room for room in rooms}
    staff_map = {staff.email: staff for staff in db.query(Staff).all()}
    now = datetime.now(timezone.utc)
    tasks = [
        OperationTask(
            room_id=room_map["103"].id,
            assigned_staff_id=staff_map["housekeeping.lead@harborlight.com"].id,
            task_type=TaskType.HOUSEKEEPING,
            title="Turn over deluxe room 103",
            description="Prepare for confirmed arrival tomorrow with VIP toiletries.",
            priority=TaskPriority.HIGH,
            status=TaskStatus.OPEN,
            due_at=now + timedelta(hours=3),
        ),
        OperationTask(
            room_id=room_map["303"].id,
            assigned_staff_id=staff_map["ops@harborlight.com"].id,
            task_type=TaskType.MAINTENANCE,
            title="Repair AC fault in room 303",
            description="Guest complaint flagged unit as out of service until compressor is replaced.",
            priority=TaskPriority.URGENT,
            status=TaskStatus.IN_PROGRESS,
            due_at=now + timedelta(hours=6),
            incident_notes="Parts requested from vendor.",
            photo_url="https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=900&q=80",
        ),
        OperationTask(
            room_id=room_map["302"].id,
            assigned_staff_id=staff_map["manager@harborlight.com"].id,
            task_type=TaskType.INSPECTION,
            title="Approve late checkout readiness",
            description="Verify turnover plan after approved late departure.",
            priority=TaskPriority.MEDIUM,
            status=TaskStatus.BLOCKED,
            due_at=now + timedelta(days=1),
            incident_notes="Waiting on front desk to confirm new arrival time.",
        ),
    ]
    db.add_all(tasks)
    db.commit()


def seed_billing_workflows(db: Session, users: dict[str, User]) -> None:
    if db.query(ReservationActivity).count() or db.query(Payment).count() > 3:
        return

    reservations = db.query(Reservation).all()
    reservation_map = {reservation.guest.full_name: reservation for reservation in reservations}

    daniel = reservation_map.get("Daniel Lee")
    if daniel:
        billing_service.create_payment_settlement(
            db,
            PaymentSettlementCreate(
                reservation_id=daniel.id,
                context="Deposit capture",
                payments=[
                    PaymentEntryCreate(amount=120, payment_method="Card", note="Corporate deposit", reference="DEP-DAN-01"),
                    PaymentEntryCreate(amount=80, payment_method="Online", note="Second deposit split", reference="DEP-DAN-02"),
                ],
            ),
        )
        activity_service.log_reservation_activity(
            db,
            daniel,
            users["reception"],
            "deposit.captured",
            "Deposit captured",
            "Captured split deposit ahead of arrival.",
            amount=200,
        )

    emma = reservation_map.get("Emma Wilson")
    if emma:
        minibar = billing_service.create_line_item(
            db,
            InvoiceLineItemCreate(
                reservation_id=emma.id,
                category=InvoiceLineItemCategory.CHARGE,
                label="Minibar replenishment",
                description="Premium minibar consumption added during stay.",
                quantity=1,
                unit_amount=38,
            ),
            users["finance"],
        )
        activity_service.log_reservation_activity(
            db,
            emma,
            users["finance"],
            "charge.added",
            minibar.label,
            minibar.description or minibar.label,
            amount=minibar.amount,
        )

    olivia = reservation_map.get("Olivia Scott")
    if olivia:
        billing_service.apply_auto_adjustments(
            db,
            olivia.id,
            AutoAdjustmentCreate(apply_late_check_out_fee=True),
            users["manager"],
        )
        activity_service.log_reservation_activity(
            db,
            olivia,
            users["manager"],
            "fee.applied",
            "Late check-out fee applied",
            "Applied late departure fee from pricing rules.",
        )

    mason = reservation_map.get("Mason Kumar")
    if mason:
        billing_service.apply_auto_adjustments(
            db,
            mason.id,
            AutoAdjustmentCreate(
                apply_corporate_discount=True,
                corporate_code="ACME-CORP",
                promo_code="FAM10",
                promo_discount_rate=0.1,
            ),
            users["finance"],
        )
        activity_service.log_reservation_activity(
            db,
            mason,
            users["finance"],
            "discount.applied",
            "Corporate and promo discounts applied",
            "Applied negotiated corporate discount and promo support for long family stay.",
        )


def seed_approvals(db: Session, users: dict[str, User]) -> None:
    if db.query(ApprovalRequest).count():
        return

    reservations = db.query(Reservation).all()
    reservation_map = {reservation.guest.full_name: reservation for reservation in reservations}
    emma_payment = (
        db.query(Payment)
        .join(Reservation, Payment.reservation_id == Reservation.id)
        .join(Guest, Reservation.guest_id == Guest.id)
        .filter(Guest.full_name == "Emma Wilson", Payment.amount > 0)
        .first()
    )

    if emma_payment:
        billing_service.request_refund(
            db,
            RefundRequestCreate(
                reservation_id=emma_payment.reservation_id,
                payment_id=emma_payment.id,
                amount=75,
                reason="Guest disputed minibar charge after service recovery discussion.",
                payment_method="Card",
                note="Awaiting manager approval for refund.",
                reference="RFND-EMMA-01",
            ),
            users["reception"],
        )

    approvals = [
        ApprovalRequest(
            request_type=ApprovalType.DISCOUNT,
            status=ApprovalStatus.APPROVED,
            resource_type="Reservation",
            resource_id=reservation_map.get("Mason Kumar").id if reservation_map.get("Mason Kumar") else None,
            amount=80.0,
            reason="Corporate loyalty recovery discount for repeat VIP guest.",
            payload='{"discount_type": "retention", "rate_code": "LOYAL-10"}',
            requested_by=users["manager"].id,
            reviewed_by=users["admin"].id,
            reviewed_at=datetime.now(timezone.utc) - timedelta(hours=5),
            review_note="Approved to protect repeat business.",
        ),
        ApprovalRequest(
            request_type=ApprovalType.ROOM_BLOCK,
            status=ApprovalStatus.PENDING,
            resource_type="Room",
            resource_id=1,
            amount=None,
            reason="Block inventory for influencer site visit and media shoot.",
            payload='{"rooms": ["204", "205"], "window": "2 nights"}',
            requested_by=users["manager"].id,
        ),
    ]
    db.add_all(approvals)
    db.commit()


def seed_reservation_activity(db: Session, users: dict[str, User]) -> None:
    if db.query(ReservationActivity).count():
        return

    reservations = db.query(Reservation).all()
    reservation_map = {reservation.guest.full_name: reservation for reservation in reservations}
    activity_rows = [
        (
            "Emma Wilson",
            users["reception"],
            "checkin.prepared",
            "Arrival prepared",
            "Front desk pre-assigned the suite and staged VIP welcome amenities.",
            None,
        ),
        (
            "Daniel Lee",
            users["reception"],
            "deposit.expected",
            "Deposit plan noted",
            "Reservation marked for split deposit ahead of arrival.",
            200.0,
        ),
        (
            "Olivia Scott",
            users["manager"],
            "late_checkout.requested",
            "Late checkout requested",
            "Operations approved a late departure subject to fee application.",
            None,
        ),
        (
            "Mason Kumar",
            users["finance"],
            "discount.reviewed",
            "Promo pricing reviewed",
            "Finance reviewed stacked corporate and promo discount combination.",
            -110.0,
        ),
    ]
    for guest_name, actor, event_type, title, detail, amount in activity_rows:
        reservation = reservation_map.get(guest_name)
        if not reservation:
            continue
        activity_service.log_reservation_activity(
            db,
            reservation,
            actor,
            event_type,
            title,
            detail,
            amount=amount,
        )


def seed_audit_logs(db: Session, users: dict[str, User]) -> None:
    if db.query(AuditLog).count():
        return

    logs = [
        AuditLog(
            actor_id=users["admin"].id,
            actor_name=users["admin"].full_name,
            action="settings.updated",
            resource_type="HotelSettings",
            resource_id=1,
            detail="Updated tax and service fee settings for Q2.",
        ),
        AuditLog(
            actor_id=users["reception"].id,
            actor_name=users["reception"].full_name,
            action="reservation.cancelled",
            resource_type="Reservation",
            resource_id=2,
            detail="Cancelled reservation due to no-show and released room inventory.",
        ),
        AuditLog(
            actor_id=users["finance"].id,
            actor_name=users["finance"].full_name,
            action="payment.recorded",
            resource_type="Payment",
            resource_id=3,
            detail="Captured partial settlement for suite booking.",
        ),
        AuditLog(
            actor_id=users["manager"].id,
            actor_name=users["manager"].full_name,
            action="task.updated",
            resource_type="OperationTask",
            resource_id=2,
            detail="Escalated AC maintenance task to urgent priority.",
        ),
    ]
    db.add_all(logs)
    db.commit()


def seed_data_if_needed(db: Session) -> None:
    get_or_create_settings(db)
    users = seed_users(db)
    seed_staff(db, users)
    rooms = seed_rooms(db)
    guests = seed_guests(db)
    seed_guest_profiles(db, guests)
    seed_reservations(db, users["admin"], rooms, guests)
    seed_permission_overrides(db, users)
    seed_room_operations(db, rooms)
    seed_pricing_rules(db)
    seed_billing_workflows(db, users)
    seed_tasks(db, rooms)
    seed_approvals(db, users)
    seed_reservation_activity(db, users)
    seed_audit_logs(db, users)
