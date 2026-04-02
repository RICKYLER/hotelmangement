from datetime import date

from sqlalchemy import Boolean, Date, Enum, Float, ForeignKey, Integer, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.enums import NightAuditStatus
from app.models.mixins import TimestampMixin


class NightAudit(TimestampMixin, Base):
    __tablename__ = "night_audits"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    business_date: Mapped[date] = mapped_column(Date, nullable=False, unique=True, index=True)
    shift_session_id: Mapped[int | None] = mapped_column(ForeignKey("shift_sessions.id"), nullable=True, index=True)
    executed_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    status: Mapped[NightAuditStatus] = mapped_column(Enum(NightAuditStatus), nullable=False)
    snapshot_json: Mapped[str] = mapped_column(Text, nullable=False)
    arrivals_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    departures_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    unsettled_folios_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    unpaid_in_house_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    cash_total: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    card_total: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    online_total: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    variance_amount: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    review_required: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    shift_session = relationship("ShiftSession", back_populates="night_audits")
    executed_by_user = relationship("User", back_populates="night_audits")
