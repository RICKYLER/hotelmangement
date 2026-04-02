from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.api.deps import DBSession, require_permissions
from app.core.permissions import Permission
from app.schemas.common import PaginatedResponse, SortInfo
from app.schemas.audit import AuditLogRead
from app.services import audit as audit_service


router = APIRouter(dependencies=[Depends(require_permissions(Permission.AUDIT_VIEW))])


@router.get("", response_model=PaginatedResponse[AuditLogRead])
def list_audit_logs(
    db: DBSession,
    resource_type: Annotated[str | None, Query()] = None,
    resource_id: Annotated[int | None, Query()] = None,
    page: Annotated[int, Query()] = 1,
    page_size: Annotated[int, Query()] = 20,
    sort_by: Annotated[str, Query()] = "created_at",
    sort_dir: Annotated[str, Query()] = "desc",
) -> PaginatedResponse[AuditLogRead]:
    items, total, safe_page, safe_page_size = audit_service.list_audit_logs(
        db,
        resource_type,
        resource_id,
        page,
        page_size,
        sort_by,
        sort_dir,
    )
    return PaginatedResponse[AuditLogRead](
        items=[AuditLogRead.model_validate(item) for item in items],
        total=total,
        page=safe_page,
        page_size=safe_page_size,
        sort=SortInfo(by=sort_by, direction=sort_dir),
    )
