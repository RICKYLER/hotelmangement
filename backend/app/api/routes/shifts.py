from fastapi import APIRouter, Depends, status

from app.api.deps import CurrentUser, DBSession, require_permissions
from app.core.permissions import Permission
from app.schemas.night_audit import ShiftSessionHandover, ShiftSessionOpen, ShiftSessionRead
from app.services import live as live_service
from app.services import night_audit as night_audit_service
from app.services import notifications as notification_service


router = APIRouter()


@router.post(
    "/open",
    response_model=ShiftSessionRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permissions(Permission.NIGHTAUDIT_MANAGE))],
)
def open_shift(payload: ShiftSessionOpen, db: DBSession, current_user: CurrentUser) -> ShiftSessionRead:
    shift = night_audit_service.open_shift(db, current_user, payload)
    notification_service.create_notifications_for_permission(
        db,
        notification_type="shift",
        title="Shift opened",
        description=f"{current_user.full_name} opened a shift for {shift.business_date}.",
        resource_type="ShiftSession",
        resource_id=shift.id,
    )
    live_service.live_bus.publish_from_sync(
        "shift.opened",
        topics=["night_audit", "notifications"],
        resource_type="ShiftSession",
        resource_id=shift.id,
        permissions=[Permission.NIGHTAUDIT_VIEW, Permission.NOTIFICATIONS_VIEW],
        payload={"shift_id": shift.id},
    )
    return ShiftSessionRead.model_validate(shift)


@router.get(
    "/current",
    response_model=ShiftSessionRead | None,
    dependencies=[Depends(require_permissions(Permission.NIGHTAUDIT_VIEW))],
)
def current_shift(db: DBSession, current_user: CurrentUser) -> ShiftSessionRead | None:
    shift = night_audit_service.get_current_shift(db, current_user)
    return ShiftSessionRead.model_validate(shift) if shift else None


@router.post(
    "/{shift_id}/handover",
    response_model=ShiftSessionRead,
    dependencies=[Depends(require_permissions(Permission.NIGHTAUDIT_MANAGE))],
)
def handover_shift(shift_id: int, payload: ShiftSessionHandover, db: DBSession, current_user: CurrentUser) -> ShiftSessionRead:
    shift = night_audit_service.get_shift_or_404(db, shift_id)
    updated = night_audit_service.handover_shift(db, shift, payload, current_user)
    notification_service.create_notifications_for_permission(
        db,
        notification_type="shift",
        title="Shift handed over",
        description=f"{current_user.full_name} completed shift handover for {updated.business_date}.",
        resource_type="ShiftSession",
        resource_id=updated.id,
    )
    live_service.live_bus.publish_from_sync(
        "shift.handover_submitted",
        topics=["night_audit", "notifications"],
        resource_type="ShiftSession",
        resource_id=updated.id,
        permissions=[Permission.NIGHTAUDIT_VIEW, Permission.NOTIFICATIONS_VIEW],
        payload={"shift_id": updated.id},
    )
    return ShiftSessionRead.model_validate(updated)
