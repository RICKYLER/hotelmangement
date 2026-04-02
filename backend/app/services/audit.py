from sqlalchemy.orm import Session

from app.models.audit_log import AuditLog
from app.models.user import User
from app.services.pagination import apply_direction, paginate_query


def log_action(
    db: Session,
    actor: User | None,
    action: str,
    resource_type: str,
    detail: str,
    resource_id: int | None = None,
) -> AuditLog:
    audit_log = AuditLog(
        actor_id=actor.id if actor else None,
        actor_name=actor.full_name if actor else "System",
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        detail=detail,
    )
    db.add(audit_log)
    db.commit()
    db.refresh(audit_log)
    return audit_log


def list_audit_logs(
    db: Session,
    resource_type: str | None = None,
    resource_id: int | None = None,
    page: int | None = None,
    page_size: int | None = None,
    sort_by: str = "created_at",
    sort_dir: str = "desc",
) -> list[AuditLog] | tuple[list[AuditLog], int, int, int]:
    query = db.query(AuditLog)
    if resource_type:
        query = query.filter(AuditLog.resource_type == resource_type)
    if resource_id is not None:
        query = query.filter(AuditLog.resource_id == resource_id)
    sort_map = {
        "created_at": AuditLog.created_at,
        "action": AuditLog.action,
        "resource_type": AuditLog.resource_type,
    }
    ordered_query = query.order_by(apply_direction(sort_map.get(sort_by, AuditLog.created_at), sort_dir))
    if page is None or page_size is None:
        return ordered_query.limit(200).all()
    return paginate_query(ordered_query, page, page_size)
