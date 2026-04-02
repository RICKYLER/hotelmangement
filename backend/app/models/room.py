from sqlalchemy import Enum, Float, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.enums import RoomStatus, RoomType
from app.models.mixins import TimestampMixin


class Room(TimestampMixin, Base):
    __tablename__ = "rooms"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    room_number: Mapped[str] = mapped_column(String(20), unique=True, nullable=False, index=True)
    room_type: Mapped[RoomType] = mapped_column(Enum(RoomType), nullable=False)
    floor: Mapped[int] = mapped_column(Integer, nullable=False)
    price_per_night: Mapped[float] = mapped_column(Float, nullable=False)
    capacity: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[RoomStatus] = mapped_column(Enum(RoomStatus), default=RoomStatus.AVAILABLE, nullable=False)
    description: Mapped[str | None] = mapped_column(String(500), nullable=True)

    reservations = relationship("Reservation", back_populates="room")
    operations = relationship(
        "RoomOperations",
        back_populates="room",
        uselist=False,
        cascade="all, delete-orphan",
    )
    tasks = relationship("OperationTask", back_populates="room")
