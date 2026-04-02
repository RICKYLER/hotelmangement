from collections.abc import Iterable

from app.models.enums import UserRole


class Permission:
    DASHBOARD_VIEW = "dashboard.view"
    NOTIFICATIONS_VIEW = "notifications.view"
    ROOMS_VIEW = "rooms.view"
    ROOMS_MANAGE = "rooms.manage"
    GUESTS_VIEW = "guests.view"
    GUESTS_MANAGE = "guests.manage"
    RESERVATIONS_VIEW = "reservations.view"
    RESERVATIONS_MANAGE = "reservations.manage"
    BILLING_VIEW = "billing.view"
    BILLING_MANAGE = "billing.manage"
    REPORTS_VIEW = "reports.view"
    STAFF_VIEW = "staff.view"
    STAFF_MANAGE = "staff.manage"
    SETTINGS_VIEW = "settings.view"
    SETTINGS_MANAGE = "settings.manage"
    TASKS_VIEW = "tasks.view"
    TASKS_MANAGE = "tasks.manage"
    APPROVALS_VIEW = "approvals.view"
    APPROVALS_REVIEW = "approvals.review"
    AUDIT_VIEW = "audit.view"
    USERS_MANAGE = "users.manage"
    NIGHTAUDIT_VIEW = "nightaudit.view"
    NIGHTAUDIT_MANAGE = "nightaudit.manage"
    FILES_MANAGE = "files.manage"
    COMMUNICATIONS_VIEW = "communications.view"
    COMMUNICATIONS_MANAGE = "communications.manage"
    SEARCH_VIEW = "search.view"


ALL_PERMISSIONS = {
    Permission.DASHBOARD_VIEW,
    Permission.NOTIFICATIONS_VIEW,
    Permission.ROOMS_VIEW,
    Permission.ROOMS_MANAGE,
    Permission.GUESTS_VIEW,
    Permission.GUESTS_MANAGE,
    Permission.RESERVATIONS_VIEW,
    Permission.RESERVATIONS_MANAGE,
    Permission.BILLING_VIEW,
    Permission.BILLING_MANAGE,
    Permission.REPORTS_VIEW,
    Permission.STAFF_VIEW,
    Permission.STAFF_MANAGE,
    Permission.SETTINGS_VIEW,
    Permission.SETTINGS_MANAGE,
    Permission.TASKS_VIEW,
    Permission.TASKS_MANAGE,
    Permission.APPROVALS_VIEW,
    Permission.APPROVALS_REVIEW,
    Permission.AUDIT_VIEW,
    Permission.USERS_MANAGE,
    Permission.NIGHTAUDIT_VIEW,
    Permission.NIGHTAUDIT_MANAGE,
    Permission.FILES_MANAGE,
    Permission.COMMUNICATIONS_VIEW,
    Permission.COMMUNICATIONS_MANAGE,
    Permission.SEARCH_VIEW,
}


ROLE_PERMISSIONS: dict[UserRole, set[str]] = {
    UserRole.ADMIN: ALL_PERMISSIONS,
    UserRole.RECEPTIONIST: {
        Permission.DASHBOARD_VIEW,
        Permission.NOTIFICATIONS_VIEW,
        Permission.ROOMS_VIEW,
        Permission.ROOMS_MANAGE,
        Permission.GUESTS_VIEW,
        Permission.GUESTS_MANAGE,
        Permission.RESERVATIONS_VIEW,
        Permission.RESERVATIONS_MANAGE,
        Permission.BILLING_VIEW,
        Permission.BILLING_MANAGE,
        Permission.REPORTS_VIEW,
        Permission.STAFF_VIEW,
        Permission.SETTINGS_VIEW,
        Permission.TASKS_VIEW,
        Permission.APPROVALS_VIEW,
        Permission.NIGHTAUDIT_VIEW,
        Permission.NIGHTAUDIT_MANAGE,
        Permission.FILES_MANAGE,
        Permission.COMMUNICATIONS_VIEW,
        Permission.COMMUNICATIONS_MANAGE,
        Permission.SEARCH_VIEW,
    },
    UserRole.STAFF: {
        Permission.DASHBOARD_VIEW,
        Permission.NOTIFICATIONS_VIEW,
        Permission.ROOMS_VIEW,
        Permission.GUESTS_VIEW,
        Permission.RESERVATIONS_VIEW,
        Permission.TASKS_VIEW,
        Permission.TASKS_MANAGE,
        Permission.REPORTS_VIEW,
        Permission.STAFF_VIEW,
        Permission.FILES_MANAGE,
        Permission.SEARCH_VIEW,
    },
}


def merge_permissions(base_permissions: Iterable[str], extra_permissions: Iterable[str]) -> list[str]:
    return sorted(set(base_permissions).union(extra_permissions))
