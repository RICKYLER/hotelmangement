from sqlalchemy import Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.mixins import TimestampMixin


class Guest(TimestampMixin, Base):
    __tablename__ = "guests"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    full_name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    phone_number: Mapped[str] = mapped_column(String(40), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    address: Mapped[str] = mapped_column(String(500), nullable=False)
    id_type: Mapped[str] = mapped_column(String(80), nullable=False)
    id_number: Mapped[str] = mapped_column(String(100), nullable=False)

    reservations = relationship("Reservation", back_populates="guest")
    profile = relationship("GuestProfile", back_populates="guest", uselist=False, cascade="all, delete-orphan")
