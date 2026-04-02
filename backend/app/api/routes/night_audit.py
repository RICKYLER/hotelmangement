from fastapi import APIRouter, Depends, status

from app.api.deps import CurrentUser, DBSession, require_permissions
from app.core.permissions import Permission
from app.schemas.night_audit import NightAuditRead, NightAuditRun, NightAuditSummary
from app.services import live as live_service
from app.services import night_audit as night_audit_service
from app.services import notifications as notification_service


router = APIRouter()


@router.get(
    "/current",
    response_model=NightAuditSummary,
    dependencies=[Depends(require_permissions(Permission.NIGHTAUDIT_VIEW))],
)
def current_audit(db: DBSession) -> NightAuditSummary:
    return NightAuditSummary.model_validate(night_audit_service.get_current_audit(db))


@router.post(
    "/run",
    response_model=NightAuditRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permissions(Permission.NIGHTAUDIT_MANAGE))],
)
def run_night_audit(payload: NightAuditRun, db: DBSession, current_user: CurrentUser) -> NightAuditRead:
    audit, approval = night_audit_service.run_night_audit(db, current_user, payload.shift_session_id)
    notification_service.create_notifications_for_permission(
        db,
        notification_type="night_audit",
        title="Night audit completed",
        description=f"Night audit for {audit.business_date} finished with status {audit.status.value}.",
        resource_type="NightAudit",
        resource_id=audit.id,
    )
    live_service.live_bus.publish_from_sync(
        "night_audit.completed",
        topics=["night_audit", "notifications"],
        resource_type="NightAudit",
        resource_id=audit.id,
        permissions=[Permission.NIGHTAUDIT_VIEW, Permission.NOTIFICATIONS_VIEW],
        payload={"audit_id": audit.id, "review_required": audit.review_required},
    )
    if approval:
        live_service.live_bus.publish_from_sync(
            "night_audit.variance_approval_required",
            topics=["approvals", "night_audit", "notifications"],
            resource_type="ApprovalRequest",
            resource_id=approval.id,
            permissions=[Permission.APPROVALS_VIEW, Permission.NIGHTAUDIT_VIEW, Permission.NOTIFICATIONS_VIEW],
            payload={"approval_id": approval.id, "audit_id": audit.id},
        )
    return NightAuditRead.model_validate(audit)


@router.get(
    "/history",
    response_model=list[NightAuditRead],
    dependencies=[Depends(require_permissions(Permission.NIGHTAUDIT_VIEW))],
)
def history(db: DBSession) -> list[NightAuditRead]:
    return [NightAuditRead.model_validate(item) for item in night_audit_service.list_night_audits(db)]
