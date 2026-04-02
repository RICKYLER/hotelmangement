from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from app.api.deps import CurrentUser, DBSession, require_permissions
from app.core.permissions import Permission
from app.schemas.common import PaginatedResponse, SortInfo
from app.schemas.operations import (
    OperationTaskCreate,
    OperationTaskRead,
    OperationTaskUpdate,
    RoomOperationsRead,
    RoomOperationsUpdate,
)
from app.services import audit as audit_service
from app.services import live as live_service
from app.services import notifications as notification_service
from app.services import operations as operations_service


router = APIRouter()


@router.get("/tasks", response_model=PaginatedResponse[OperationTaskRead], dependencies=[Depends(require_permissions(Permission.TASKS_VIEW))])
def list_tasks(
    db: DBSession,
    status_filter: Annotated[str | None, Query(alias="status")] = None,
    assigned_staff_id: Annotated[int | None, Query()] = None,
    page: Annotated[int, Query()] = 1,
    page_size: Annotated[int, Query()] = 20,
    sort_by: Annotated[str, Query()] = "created_at",
    sort_dir: Annotated[str, Query()] = "desc",
) -> PaginatedResponse[OperationTaskRead]:
    tasks, total, safe_page, safe_page_size = operations_service.list_tasks(
        db,
        status_filter,
        assigned_staff_id,
        page,
        page_size,
        sort_by,
        sort_dir,
    )
    return PaginatedResponse[OperationTaskRead](
        items=[OperationTaskRead.model_validate(task) for task in tasks],
        total=total,
        page=safe_page,
        page_size=safe_page_size,
        sort=SortInfo(by=sort_by, direction=sort_dir),
    )


@router.post(
    "/tasks",
    response_model=OperationTaskRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permissions(Permission.TASKS_MANAGE))],
)
def create_task(payload: OperationTaskCreate, db: DBSession, current_user: CurrentUser) -> OperationTaskRead:
    task = operations_service.create_task(db, payload, current_user.id)
    audit_service.log_action(db, current_user, "task.created", "OperationTask", f"Created task {task.title}.", task.id)
    notification_service.create_notifications_for_permission(
        db,
        notification_type="task",
        title="New operational task",
        description=f"{task.title} was added to the task queue.",
        resource_type="OperationTask",
        resource_id=task.id,
    )
    live_service.live_bus.publish_from_sync(
        "task.created",
        topics=["operations", "dashboard", "notifications"],
        resource_type="OperationTask",
        resource_id=task.id,
        permissions=[Permission.TASKS_VIEW, Permission.NOTIFICATIONS_VIEW],
        payload={"task_id": task.id, "status": task.status},
    )
    return OperationTaskRead.model_validate(task)


@router.patch("/tasks/{task_id}", response_model=OperationTaskRead, dependencies=[Depends(require_permissions(Permission.TASKS_MANAGE))])
def update_task(
    task_id: int,
    payload: OperationTaskUpdate,
    db: DBSession,
    current_user: CurrentUser,
) -> OperationTaskRead:
    task = operations_service.get_task_or_404(db, task_id)
    updated = operations_service.update_task(db, task, payload)
    audit_service.log_action(db, current_user, "task.updated", "OperationTask", f"Updated task {updated.title} to {updated.status}.", updated.id)
    notification_service.create_notifications_for_permission(
        db,
        notification_type="task",
        title="Task updated",
        description=f"{updated.title} is now {updated.status.value}.",
        resource_type="OperationTask",
        resource_id=updated.id,
    )
    live_service.live_bus.publish_from_sync(
        "task.updated",
        topics=["operations", "dashboard", "notifications"],
        resource_type="OperationTask",
        resource_id=updated.id,
        permissions=[Permission.TASKS_VIEW, Permission.NOTIFICATIONS_VIEW],
        payload={"task_id": updated.id, "status": updated.status},
    )
    return OperationTaskRead.model_validate(updated)


@router.get("/rooms/{room_id}", response_model=RoomOperationsRead, dependencies=[Depends(require_permissions(Permission.TASKS_VIEW))])
def get_room_operations(room_id: int, db: DBSession) -> RoomOperationsRead:
    return RoomOperationsRead.model_validate(operations_service.get_room_operations(db, room_id))


@router.put("/rooms/{room_id}", response_model=RoomOperationsRead, dependencies=[Depends(require_permissions(Permission.TASKS_MANAGE))])
def update_room_operations(
    room_id: int,
    payload: RoomOperationsUpdate,
    db: DBSession,
    current_user: CurrentUser,
) -> RoomOperationsRead:
    operations = operations_service.update_room_operations(db, room_id, payload)
    audit_service.log_action(db, current_user, "room.operations.updated", "RoomOperations", f"Updated operational state for room {room_id}.", operations.id)
    notification_service.create_notifications_for_permission(
        db,
        notification_type="operations",
        title="Room operational state updated",
        description=f"Room {operations.room.room_number} is now {operations.housekeeping_status.value}.",
        resource_type="RoomOperations",
        resource_id=operations.id,
    )
    live_service.live_bus.publish_from_sync(
        "room.operations.updated",
        topics=["operations", "dashboard", "notifications"],
        resource_type="RoomOperations",
        resource_id=operations.id,
        permissions=[Permission.TASKS_VIEW, Permission.NOTIFICATIONS_VIEW],
        payload={"room_id": room_id, "housekeeping_status": operations.housekeeping_status},
    )
    return RoomOperationsRead.model_validate(operations)
