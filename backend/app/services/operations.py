from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.models.enums import HousekeepingStatus, RoomStatus, TaskStatus, TaskType
from app.models.operation_task import OperationTask
from app.models.room import Room
from app.models.room_operations import RoomOperations
from app.services.pagination import apply_direction, paginate_query
from app.schemas.operations import OperationTaskCreate, OperationTaskUpdate, RoomOperationsUpdate


def ensure_room_operations(db: Session, room: Room) -> RoomOperations:
    if room.operations:
        return room.operations
    operations = RoomOperations(room_id=room.id)
    db.add(operations)
    db.commit()
    db.refresh(operations)
    return operations


def get_room_operations(db: Session, room_id: int) -> RoomOperations:
    room = db.get(Room, room_id)
    if not room:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Room not found.")
    return ensure_room_operations(db, room)


def update_room_operations(db: Session, room_id: int, payload: RoomOperationsUpdate) -> RoomOperations:
    operations = get_room_operations(db, room_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(operations, field, value)
    if operations.housekeeping_status == HousekeepingStatus.CLEAN:
        operations.last_cleaned_at = datetime.now(timezone.utc)
    if operations.housekeeping_status == HousekeepingStatus.INSPECTED:
        operations.last_inspected_at = datetime.now(timezone.utc)
    if operations.housekeeping_status == HousekeepingStatus.OUT_OF_SERVICE:
        operations.room.status = RoomStatus.MAINTENANCE
    db.commit()
    if operations.housekeeping_status != HousekeepingStatus.OUT_OF_SERVICE:
        from app.services.room import refresh_room_status

        refresh_room_status(db, operations.room)
    db.refresh(operations)
    return operations


def list_tasks(
    db: Session,
    status_filter: str | None = None,
    assigned_staff_id: int | None = None,
    page: int | None = None,
    page_size: int | None = None,
    sort_by: str = "created_at",
    sort_dir: str = "desc",
) -> list[OperationTask] | tuple[list[OperationTask], int, int, int]:
    query = db.query(OperationTask).options(
        joinedload(OperationTask.room),
        joinedload(OperationTask.assigned_staff),
    )
    if status_filter:
        query = query.filter(OperationTask.status == status_filter)
    if assigned_staff_id:
        query = query.filter(OperationTask.assigned_staff_id == assigned_staff_id)
    sort_map = {
        "created_at": OperationTask.created_at,
        "priority": OperationTask.priority,
        "status": OperationTask.status,
        "due_at": OperationTask.due_at,
    }
    ordered_query = query.order_by(apply_direction(sort_map.get(sort_by, OperationTask.created_at), sort_dir))
    if page is None or page_size is None:
        return ordered_query.all()
    return paginate_query(ordered_query, page, page_size)


def get_task_or_404(db: Session, task_id: int) -> OperationTask:
    task = db.get(OperationTask, task_id)
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")
    return task


def create_task(db: Session, payload: OperationTaskCreate, created_by: int | None = None) -> OperationTask:
    task = OperationTask(**payload.model_dump(), created_by=created_by)
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


def update_task(db: Session, task: OperationTask, payload: OperationTaskUpdate) -> OperationTask:
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(task, field, value)
    if task.status == TaskStatus.COMPLETED and not task.completed_at:
        task.completed_at = datetime.now(timezone.utc)
        if task.room_id and task.task_type == TaskType.HOUSEKEEPING:
            operations = get_room_operations(db, task.room_id)
            operations.housekeeping_status = HousekeepingStatus.CLEAN
            operations.last_cleaned_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(task)
    return task
