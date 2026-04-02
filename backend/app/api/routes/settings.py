from fastapi import APIRouter, Depends, status

from app.api.deps import CurrentUser, DBSession, require_permissions
from app.core.permissions import Permission
from app.schemas.pricing import PricingRuleCreate, PricingRuleRead, PricingRuleUpdate
from app.schemas.settings import HotelSettingsRead, HotelSettingsUpdate
from app.services import audit as audit_service
from app.services import settings as settings_service


router = APIRouter()


@router.get("", response_model=HotelSettingsRead, dependencies=[Depends(require_permissions(Permission.SETTINGS_VIEW))])
def get_settings(db: DBSession) -> HotelSettingsRead:
    return HotelSettingsRead.model_validate(settings_service.get_or_create_settings(db))


@router.patch("", response_model=HotelSettingsRead, dependencies=[Depends(require_permissions(Permission.SETTINGS_MANAGE))])
def update_settings(payload: HotelSettingsUpdate, db: DBSession, current_user: CurrentUser) -> HotelSettingsRead:
    updated = settings_service.update_settings(db, payload)
    audit_service.log_action(db, current_user, "settings.updated", "HotelSettings", "Updated hotel settings.", updated.id)
    return HotelSettingsRead.model_validate(updated)


@router.get("/pricing-rules", response_model=list[PricingRuleRead], dependencies=[Depends(require_permissions(Permission.SETTINGS_VIEW))])
def list_pricing_rules(db: DBSession) -> list[PricingRuleRead]:
    return [PricingRuleRead.model_validate(rule) for rule in settings_service.list_pricing_rules(db)]


@router.post(
    "/pricing-rules",
    response_model=PricingRuleRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permissions(Permission.SETTINGS_MANAGE))],
)
def create_pricing_rule(
    payload: PricingRuleCreate,
    db: DBSession,
    current_user: CurrentUser,
) -> PricingRuleRead:
    rule = settings_service.create_pricing_rule(db, payload)
    audit_service.log_action(db, current_user, "pricing_rule.created", "PricingRule", f"Created pricing rule {rule.season_name}.", rule.id)
    return PricingRuleRead.model_validate(rule)


@router.patch(
    "/pricing-rules/{rule_id}",
    response_model=PricingRuleRead,
    dependencies=[Depends(require_permissions(Permission.SETTINGS_MANAGE))],
)
def update_pricing_rule(
    rule_id: int,
    payload: PricingRuleUpdate,
    db: DBSession,
    current_user: CurrentUser,
) -> PricingRuleRead:
    rule = settings_service.get_pricing_rule_or_404(db, rule_id)
    updated = settings_service.update_pricing_rule(db, rule, payload)
    audit_service.log_action(db, current_user, "pricing_rule.updated", "PricingRule", f"Updated pricing rule {updated.season_name}.", updated.id)
    return PricingRuleRead.model_validate(updated)
