from enum import StrEnum


class UserRole(StrEnum):
    ADMIN = "Admin"
    RECEPTIONIST = "Receptionist"
    STAFF = "Staff"


class ShiftType(StrEnum):
    MORNING = "Morning"
    EVENING = "Evening"
    NIGHT = "Night"
    ROTATING = "Rotating"


class RoomType(StrEnum):
    STANDARD = "Standard"
    DELUXE = "Deluxe"
    SUITE = "Suite"
    FAMILY = "Family Room"


class RoomStatus(StrEnum):
    AVAILABLE = "Available"
    OCCUPIED = "Occupied"
    RESERVED = "Reserved"
    MAINTENANCE = "Maintenance"


class IDType(StrEnum):
    PASSPORT = "Passport"
    NATIONAL_ID = "National ID"
    DRIVERS_LICENSE = "Driver's License"


class PaymentStatus(StrEnum):
    PAID = "Paid"
    UNPAID = "Unpaid"
    PARTIAL = "Partial"


class PaymentMethod(StrEnum):
    CASH = "Cash"
    CARD = "Card"
    ONLINE = "Online"


class BookingStatus(StrEnum):
    PENDING = "Pending"
    CONFIRMED = "Confirmed"
    CHECKED_IN = "Checked-in"
    CHECKED_OUT = "Checked-out"
    CANCELLED = "Cancelled"


class StaffStatus(StrEnum):
    ACTIVE = "Active"
    ON_LEAVE = "On Leave"
    INACTIVE = "Inactive"


class HousekeepingStatus(StrEnum):
    DIRTY = "Dirty"
    CLEAN = "Clean"
    INSPECTED = "Inspected"
    OUT_OF_SERVICE = "Out of Service"


class TaskType(StrEnum):
    HOUSEKEEPING = "Housekeeping"
    MAINTENANCE = "Maintenance"
    INSPECTION = "Inspection"


class TaskPriority(StrEnum):
    LOW = "Low"
    MEDIUM = "Medium"
    HIGH = "High"
    URGENT = "Urgent"


class TaskStatus(StrEnum):
    OPEN = "Open"
    IN_PROGRESS = "In Progress"
    BLOCKED = "Blocked"
    COMPLETED = "Completed"


class ApprovalType(StrEnum):
    REFUND = "Refund"
    DISCOUNT = "Discount"
    ROOM_BLOCK = "Room Block"
    NIGHT_AUDIT = "Night Audit"


class ApprovalStatus(StrEnum):
    PENDING = "Pending"
    APPROVED = "Approved"
    REJECTED = "Rejected"


class InvoiceLineItemCategory(StrEnum):
    CHARGE = "Charge"
    FEE = "Fee"
    DISCOUNT = "Discount"
    CREDIT = "Credit"


class NotificationSeverity(StrEnum):
    INFO = "Info"
    SUCCESS = "Success"
    WARNING = "Warning"
    CRITICAL = "Critical"


class ShiftSessionStatus(StrEnum):
    OPEN = "Open"
    HANDED_OVER = "Handed Over"
    CLOSED = "Closed"


class NightAuditStatus(StrEnum):
    COMPLETED = "Completed"
    NEEDS_REVIEW = "Needs Review"


class FileAssetCategory(StrEnum):
    GUEST_ID_DOCUMENT = "guest_id_document"
    INVOICE_ATTACHMENT = "invoice_attachment"
    TASK_PHOTO = "task_photo"


class MessageChannel(StrEnum):
    EMAIL = "email"
    SMS = "sms"
    WHATSAPP = "whatsapp"


class MessageDeliveryStatus(StrEnum):
    QUEUED = "Queued"
    SENT = "Sent"
    FAILED = "Failed"
