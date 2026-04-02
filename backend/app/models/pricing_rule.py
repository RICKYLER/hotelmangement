from datetime import date

from sqlalchemy import Date, Enum, Float, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.enums import RoomType
from app.models.mixins import TimestampMixin


class PricingRule(TimestampMixin, Base):
    __tablename__ = "pricing_rules"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    room_type: Mapped[RoomType] = mapped_column(Enum(RoomType), nullable=False)
    season_name: Mapped[str] = mapped_column(String(120), nullable=False)
    effective_from: Mapped[date] = mapped_column(Date, nullable=False)
    effective_to: Mapped[date] = mapped_column(Date, nullable=False)
    base_price: Mapped[float] = mapped_column(Float, nullable=False)
    weekend_price: Mapped[float | None] = mapped_column(Float, nullable=True)
    corporate_discount_rate: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    early_check_in_fee: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    late_check_out_fee: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
