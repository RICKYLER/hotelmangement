from fastapi import APIRouter

from app.api.routes import (
    approvals,
    audit,
    auth,
    billing,
    communications,
    files,
    guests,
    live,
    night_audit,
    notifications,
    operations,
    reports,
    reservations,
    rooms,
    saved_filters,
    search,
    settings,
    shifts,
    staff,
    users,
)


api_router = APIRouter()
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(live.router, tags=["live"])
api_router.include_router(users.router, prefix="/users", tags=["users"])
api_router.include_router(staff.router, prefix="/staff", tags=["staff"])
api_router.include_router(rooms.router, prefix="/rooms", tags=["rooms"])
api_router.include_router(guests.router, prefix="/guests", tags=["guests"])
api_router.include_router(reservations.router, prefix="/reservations", tags=["reservations"])
api_router.include_router(billing.router, prefix="/billing", tags=["billing"])
api_router.include_router(notifications.router, prefix="/notifications", tags=["notifications"])
api_router.include_router(reports.router, prefix="/reports", tags=["reports"])
api_router.include_router(settings.router, prefix="/settings", tags=["settings"])
api_router.include_router(operations.router, prefix="/operations", tags=["operations"])
api_router.include_router(shifts.router, prefix="/shifts", tags=["shifts"])
api_router.include_router(night_audit.router, prefix="/night-audit", tags=["night-audit"])
api_router.include_router(files.router, prefix="/files", tags=["files"])
api_router.include_router(communications.router, prefix="/communications", tags=["communications"])
api_router.include_router(search.router, prefix="/search", tags=["search"])
api_router.include_router(saved_filters.router, prefix="/saved-filters", tags=["saved-filters"])
api_router.include_router(approvals.router, prefix="/approvals", tags=["approvals"])
api_router.include_router(audit.router, prefix="/audit-logs", tags=["audit"])
