from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from app.api.deps import CurrentUser, DBSession, require_permissions
from app.core.permissions import Permission
from app.schemas.approvals import ApprovalRequestCreate, ApprovalRequestRead, ApprovalRequestUpdate
from app.services import approvals as approvals_service
from app.services import audit as audit_service
from app.services import live as live_service
from app.services import notifications as notification_service


router = APIRouter()


@router.get("", response_model=list[ApprovalRequestRead], dependencies=[Depends(require_permissions(Permission.APPROVALS_VIEW))])
def list_approvals(
    db: DBSession,
    status_filter: Annotated[str | None, Query(alias="status")] = None,
) -> list[ApprovalRequestRead]:
    return [
        ApprovalRequestRead.model_validate(item)
        for item in approvals_service.list_approval_requests(db, status_filter)
    ]


@router.post(
    "",
    response_model=ApprovalRequestRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permissions(Permission.APPROVALS_VIEW))],
)
def create_approval(
    payload: ApprovalRequestCreate,
    db: DBSession,
    current_user: CurrentUser,
) -> ApprovalRequestRead:
    approval = approvals_service.create_approval_request(db, payload, current_user)
    audit_service.log_action(db, current_user, "approval.requested", "ApprovalRequest", f"Created {approval.request_type} approval request.", approval.id)
    notification_service.create_notifications_for_permission(
        db,
        notification_type="approval",
        title="Approval request submitted",
        description=f"{approval.request_type.value} approval #{approval.id} is pending review.",
        resource_type="ApprovalRequest",
        resource_id=approval.id,
    )
    live_service.live_bus.publish_from_sync(
        "approval.updated",
        topics=["approvals", "dashboard", "notifications", "billing"],
        resource_type="ApprovalRequest",
        resource_id=approval.id,
        permissions=[Permission.APPROVALS_VIEW, Permission.NOTIFICATIONS_VIEW],
        payload={"approval_id": approval.id, "status": approval.status},
    )
    return ApprovalRequestRead.model_validate(approval)


@router.patch(
    "/{approval_id}",
    response_model=ApprovalRequestRead,
    dependencies=[Depends(require_permissions(Permission.APPROVALS_REVIEW))],
)
def review_approval(
    approval_id: int,
    payload: ApprovalRequestUpdate,
    db: DBSession,
    current_user: CurrentUser,
) -> ApprovalRequestRead:
    approval = approvals_service.get_approval_or_404(db, approval_id)
    reviewed = approvals_service.review_approval_request(db, approval, payload, current_user)
    audit_service.log_action(db, current_user, "approval.reviewed", "ApprovalRequest", f"Marked approval {reviewed.id} as {reviewed.status}.", reviewed.id)
    notification_service.create_notifications_for_permission(
        db,
        notification_type="approval",
        title="Approval reviewed",
        description=f"Approval #{reviewed.id} was marked {reviewed.status.value}.",
        resource_type="ApprovalRequest",
        resource_id=reviewed.id,
    )
    live_service.live_bus.publish_from_sync(
        "approval.updated",
        topics=["approvals", "dashboard", "notifications", "billing"],
        resource_type="ApprovalRequest",
        resource_id=reviewed.id,
        permissions=[Permission.APPROVALS_VIEW, Permission.NOTIFICATIONS_VIEW],
        payload={"approval_id": reviewed.id, "status": reviewed.status},
    )
    return ApprovalRequestRead.model_validate(reviewed)
