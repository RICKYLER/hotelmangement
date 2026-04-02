from datetime import datetime

from app.schemas.common import ORMModel


class AuditLogRead(ORMModel):
    id: int
    actor_id: int | None
    actor_name: str | None
    action: str
    resource_type: str
    resource_id: int | None
    detail: str
    created_at: datetime
