from datetime import datetime

from app.models.enums import ApprovalStatus, ApprovalType
from app.schemas.common import ORMModel


class ApprovalRequestBase(ORMModel):
    request_type: ApprovalType
    resource_type: str
    resource_id: int | None = None
    amount: float | None = None
    reason: str
    payload: str | None = None


class ApprovalRequestCreate(ApprovalRequestBase):
    pass


class ApprovalRequestUpdate(ORMModel):
    status: ApprovalStatus
    review_note: str | None = None


class ApprovalRequestRead(ApprovalRequestBase):
    id: int
    status: ApprovalStatus
    requested_by: int | None
    reviewed_by: int | None
    reviewed_at: datetime | None
    review_note: str | None
    created_at: datetime
    updated_at: datetime
