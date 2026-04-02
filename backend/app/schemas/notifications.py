from datetime import datetime

from app.models.enums import NotificationSeverity
from app.schemas.common import ORMModel


class NotificationRead(ORMModel):
    id: int
    type: str
    title: str
    description: str
    severity: NotificationSeverity
    resource_type: str | None
    resource_id: int | None
    read_at: datetime | None
    created_at: datetime
    updated_at: datetime
