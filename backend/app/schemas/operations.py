from datetime import datetime

from app.models.enums import HousekeepingStatus, TaskPriority, TaskStatus, TaskType
from app.schemas.common import ORMModel


class RoomOperationsBase(ORMModel):
    housekeeping_status: HousekeepingStatus = HousekeepingStatus.CLEAN
    notes: str | None = None


class RoomOperationsUpdate(RoomOperationsBase):
    pass


class RoomOperationsRead(RoomOperationsBase):
    id: int
    room_id: int
    last_cleaned_at: datetime | None
    last_inspected_at: datetime | None
    created_at: datetime
    updated_at: datetime


class OperationTaskBase(ORMModel):
    room_id: int | None = None
    assigned_staff_id: int | None = None
    task_type: TaskType
    title: str
    description: str | None = None
    priority: TaskPriority = TaskPriority.MEDIUM
    status: TaskStatus = TaskStatus.OPEN
    due_at: datetime | None = None
    incident_notes: str | None = None
    photo_url: str | None = None


class OperationTaskCreate(OperationTaskBase):
    pass


class OperationTaskUpdate(ORMModel):
    assigned_staff_id: int | None = None
    title: str | None = None
    description: str | None = None
    priority: TaskPriority | None = None
    status: TaskStatus | None = None
    due_at: datetime | None = None
    incident_notes: str | None = None
    photo_url: str | None = None


class OperationTaskRead(OperationTaskBase):
    id: int
    created_by: int | None
    completed_at: datetime | None
    created_at: datetime
    updated_at: datetime
