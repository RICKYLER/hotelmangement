from fastapi import APIRouter, Depends

from app.api.deps import DBSession, require_permissions
from app.core.permissions import Permission
from app.schemas.reports import DashboardResponse, ReportsResponse
from app.services import reports as reports_service


router = APIRouter(dependencies=[Depends(require_permissions(Permission.REPORTS_VIEW))])


@router.get("/dashboard", response_model=DashboardResponse)
def dashboard(db: DBSession) -> DashboardResponse:
    return DashboardResponse.model_validate(reports_service.build_dashboard(db))


@router.get("/analytics", response_model=ReportsResponse)
def analytics(db: DBSession) -> ReportsResponse:
    return ReportsResponse.model_validate(reports_service.build_reports(db))
