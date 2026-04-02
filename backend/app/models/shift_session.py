from datetime import date, datetime

from sqlalchemy import Date, DateTime, Enum, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.enums import ShiftSessionStatus
from app.models.mixins import TimestampMixin


class ShiftSession(TimestampMixin, Base):
    __tablename__ = "shift_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    business_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    status: Mapped[ShiftSessionStatus] = mapped_column(
        Enum(ShiftSessionStatus),
        default=ShiftSessionStatus.OPEN,
        nullable=False,
    )
    opened_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    handed_over_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    handover_to_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    opening_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    closing_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    expected_cash_amount: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    counted_cash_amount: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    variance_amount: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)

    user = relationship("User", foreign_keys=[user_id], back_populates="shift_sessions")
    handover_to_user = relationship("User", foreign_keys=[handover_to_user_id], back_populates="received_handovers")
    handover_notes = relationship(
        "ShiftHandoverNote",
        back_populates="shift_session",
        cascade="all, delete-orphan",
    )
    reconciliation_entries = relationship(
        "CashReconciliationEntry",
        back_populates="shift_session",
        cascade="all, delete-orphan",
    )
    night_audits = relationship("NightAudit", back_populates="shift_session")
