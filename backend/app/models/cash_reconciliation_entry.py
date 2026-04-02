from sqlalchemy import Enum, Float, ForeignKey, Integer, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.enums import PaymentMethod
from app.models.mixins import TimestampMixin


class CashReconciliationEntry(TimestampMixin, Base):
    __tablename__ = "cash_reconciliation_entries"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    shift_session_id: Mapped[int] = mapped_column(ForeignKey("shift_sessions.id"), nullable=False, index=True)
    payment_method: Mapped[PaymentMethod] = mapped_column(Enum(PaymentMethod), nullable=False)
    expected_amount: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    counted_amount: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    variance_amount: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)

    shift_session = relationship("ShiftSession", back_populates="reconciliation_entries")
