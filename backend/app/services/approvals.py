from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.approval_request import ApprovalRequest
from app.models.enums import ApprovalStatus
from app.models.user import User
from app.schemas.approvals import ApprovalRequestCreate, ApprovalRequestUpdate


def list_approval_requests(db: Session, status_filter: str | None = None) -> list[ApprovalRequest]:
    query = db.query(ApprovalRequest)
    if status_filter:
        query = query.filter(ApprovalRequest.status == status_filter)
    return query.order_by(ApprovalRequest.created_at.desc()).all()


def create_approval_request(
    db: Session,
    payload: ApprovalRequestCreate,
    requested_by: User | None,
) -> ApprovalRequest:
    approval = ApprovalRequest(
        **payload.model_dump(),
        requested_by=requested_by.id if requested_by else None,
    )
    db.add(approval)
    db.commit()
    db.refresh(approval)
    return approval


def get_approval_or_404(db: Session, approval_id: int) -> ApprovalRequest:
    approval = db.get(ApprovalRequest, approval_id)
    if not approval:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Approval request not found.")
    return approval


def review_approval_request(
    db: Session,
    approval: ApprovalRequest,
    payload: ApprovalRequestUpdate,
    reviewer: User,
) -> ApprovalRequest:
    if approval.status != ApprovalStatus.PENDING:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Approval request has already been reviewed.")
    approval.status = payload.status
    approval.review_note = payload.review_note
    approval.reviewed_by = reviewer.id
    approval.reviewed_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(approval)
    if approval.status == ApprovalStatus.APPROVED:
        from app.services import billing as billing_service

        billing_service.process_approved_refund(db, approval, reviewer)
        db.refresh(approval)
    return approval
