from sqlalchemy import Boolean, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.mixins import TimestampMixin


class GuestProfile(TimestampMixin, Base):
    __tablename__ = "guest_profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    guest_id: Mapped[int] = mapped_column(ForeignKey("guests.id"), nullable=False, unique=True, index=True)
    vip: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    vip_tier: Mapped[str | None] = mapped_column(String(80), nullable=True)
    preferences: Mapped[str | None] = mapped_column(Text, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    preferred_room_type: Mapped[str | None] = mapped_column(String(80), nullable=True)
    document_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    guest = relationship("Guest", back_populates="profile")
