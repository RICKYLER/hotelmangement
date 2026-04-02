from sqlalchemy import ForeignKey, Integer, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.mixins import TimestampMixin


class ShiftHandoverNote(TimestampMixin, Base):
    __tablename__ = "shift_handover_notes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    shift_session_id: Mapped[int] = mapped_column(ForeignKey("shift_sessions.id"), nullable=False, index=True)
    author_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    note: Mapped[str] = mapped_column(Text, nullable=False)

    shift_session = relationship("ShiftSession", back_populates="handover_notes")
    author = relationship("User", back_populates="handover_notes")
