from sqlalchemy import Float, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.mixins import TimestampMixin


class HotelSettings(TimestampMixin, Base):
    __tablename__ = "hotel_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    hotel_name: Mapped[str] = mapped_column(String(255), nullable=False)
    address: Mapped[str] = mapped_column(String(500), nullable=False)
    phone_number: Mapped[str] = mapped_column(String(40), nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False)
    currency: Mapped[str] = mapped_column(String(10), default="USD", nullable=False)
    tax_rate: Mapped[float] = mapped_column(Float, default=0.1, nullable=False)
    service_fee_rate: Mapped[float] = mapped_column(Float, default=0.05, nullable=False)
    low_availability_threshold: Mapped[int] = mapped_column(Integer, default=5, nullable=False)
    check_in_time: Mapped[str] = mapped_column(String(20), default="14:00", nullable=False)
    check_out_time: Mapped[str] = mapped_column(String(20), default="12:00", nullable=False)
