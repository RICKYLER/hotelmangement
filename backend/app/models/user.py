from sqlalchemy import Boolean, Enum, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.enums import UserRole
from app.models.mixins import TimestampMixin


class User(TimestampMixin, Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    username: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(Enum(UserRole), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    staff_profile = relationship("Staff", back_populates="user", uselist=False)
    created_reservations = relationship("Reservation", back_populates="created_by_user")
    permission_overrides = relationship(
        "UserPermission",
        back_populates="user",
        foreign_keys="UserPermission.user_id",
        cascade="all, delete-orphan",
    )
    approval_requests = relationship(
        "ApprovalRequest",
        back_populates="requested_by_user",
        foreign_keys="ApprovalRequest.requested_by",
    )
    reviewed_approvals = relationship(
        "ApprovalRequest",
        back_populates="reviewed_by_user",
        foreign_keys="ApprovalRequest.reviewed_by",
    )
    audit_logs = relationship("AuditLog", back_populates="actor")
    notifications = relationship("NotificationItem", back_populates="user", cascade="all, delete-orphan")
    shift_sessions = relationship("ShiftSession", foreign_keys="ShiftSession.user_id", back_populates="user")
    received_handovers = relationship(
        "ShiftSession",
        foreign_keys="ShiftSession.handover_to_user_id",
        back_populates="handover_to_user",
    )
    handover_notes = relationship("ShiftHandoverNote", back_populates="author")
    night_audits = relationship("NightAudit", back_populates="executed_by_user")
    uploaded_files = relationship("FileAsset", back_populates="uploaded_by_user")
    message_deliveries = relationship("MessageDelivery", back_populates="sent_by_user")
    saved_filters = relationship("SavedFilter", back_populates="user", cascade="all, delete-orphan")
