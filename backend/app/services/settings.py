from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.hotel_settings import HotelSettings
from app.models.pricing_rule import PricingRule
from app.schemas.pricing import PricingRuleCreate, PricingRuleUpdate
from app.schemas.settings import HotelSettingsUpdate


settings = get_settings()


def get_or_create_settings(db: Session) -> HotelSettings:
    hotel_settings = db.query(HotelSettings).first()
    if hotel_settings:
        return hotel_settings

    hotel_settings = HotelSettings(
        hotel_name="Harbor Light Hotel",
        address="88 Bayfront Avenue, Singapore",
        phone_number="+65 6000 1200",
        email="ops@harborlighthotel.com",
        currency=settings.currency,
        tax_rate=settings.default_tax_rate,
        service_fee_rate=settings.default_service_fee_rate,
        low_availability_threshold=5,
        check_in_time="14:00",
        check_out_time="12:00",
    )
    db.add(hotel_settings)
    db.commit()
    db.refresh(hotel_settings)
    return hotel_settings


def update_settings(db: Session, payload: HotelSettingsUpdate) -> HotelSettings:
    hotel_settings = get_or_create_settings(db)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(hotel_settings, field, value)
    db.commit()
    db.refresh(hotel_settings)
    return hotel_settings


def get_settings_or_404(db: Session, settings_id: int) -> HotelSettings:
    hotel_settings = db.get(HotelSettings, settings_id)
    if not hotel_settings:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Settings not found.")
    return hotel_settings


def list_pricing_rules(db: Session) -> list[PricingRule]:
    return db.query(PricingRule).order_by(PricingRule.effective_from.desc()).all()


def create_pricing_rule(db: Session, payload: PricingRuleCreate) -> PricingRule:
    pricing_rule = PricingRule(**payload.model_dump())
    db.add(pricing_rule)
    db.commit()
    db.refresh(pricing_rule)
    return pricing_rule


def get_pricing_rule_or_404(db: Session, rule_id: int) -> PricingRule:
    pricing_rule = db.get(PricingRule, rule_id)
    if not pricing_rule:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pricing rule not found.")
    return pricing_rule


def update_pricing_rule(db: Session, pricing_rule: PricingRule, payload: PricingRuleUpdate) -> PricingRule:
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(pricing_rule, field, value)
    db.commit()
    db.refresh(pricing_rule)
    return pricing_rule
