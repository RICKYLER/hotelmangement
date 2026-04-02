from datetime import datetime

from app.models.enums import RoomStatus, RoomType
from app.schemas.common import ORMModel
from app.schemas.operations import RoomOperationsRead


class RoomBase(ORMModel):
    room_number: str
    room_type: RoomType
    floor: int
    price_per_night: float
    capacity: int
    status: RoomStatus = RoomStatus.AVAILABLE
    description: str | None = None


class RoomCreate(RoomBase):
    pass


class RoomUpdate(ORMModel):
    room_number: str | None = None
    room_type: RoomType | None = None
    floor: int | None = None
    price_per_night: float | None = None
    capacity: int | None = None
    status: RoomStatus | None = None
    description: str | None = None


class RoomRead(RoomBase):
    id: int
    operations: RoomOperationsRead | None = None
    created_at: datetime
    updated_at: datetime
