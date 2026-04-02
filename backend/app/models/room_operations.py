from datetime import datetime

from sqlalchemy import DateTime, Enum, ForeignKey, Integer, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.enums import HousekeepingStatus
from app.models.mixins import TimestampMixin


class RoomOperations(TimestampMixin, Base):
    __tablename__ = "room_operations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    room_id: Mapped[int] = mapped_column(ForeignKey("rooms.id"), nullable=False, unique=True, index=True)
    housekeeping_status: Mapped[HousekeepingStatus] = mapped_column(
        Enum(HousekeepingStatus),
        default=HousekeepingStatus.CLEAN,
        nullable=False,
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    last_cleaned_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    last_inspected_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    room = relationship("Room", back_populates="operations")
