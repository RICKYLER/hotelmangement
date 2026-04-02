from datetime import date, timedelta

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.pricing_rule import PricingRule
from app.models.room import Room
from app.schemas.pricing import PricingRuleCreate, PricingRuleUpdate


def list_pricing_rules(db: Session) -> list[PricingRule]:
    return db.query(PricingRule).order_by(PricingRule.effective_from.desc()).all()


def create_pricing_rule(db: Session, payload: PricingRuleCreate) -> PricingRule:
    rule = PricingRule(**payload.model_dump())
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return rule


def get_pricing_rule_or_404(db: Session, rule_id: int) -> PricingRule:
    rule = db.get(PricingRule, rule_id)
    if not rule:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pricing rule not found.")
    return rule


def update_pricing_rule(db: Session, rule: PricingRule, payload: PricingRuleUpdate) -> PricingRule:
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(rule, field, value)
    db.commit()
    db.refresh(rule)
    return rule


def get_applicable_rule(db: Session, room_type, stay_date: date) -> PricingRule | None:
    return (
        db.query(PricingRule)
        .filter(
            PricingRule.room_type == room_type,
            PricingRule.effective_from <= stay_date,
            PricingRule.effective_to >= stay_date,
        )
        .order_by(PricingRule.effective_from.desc())
        .first()
    )


def resolve_room_rate(db: Session, room: Room, check_in_date: date, check_out_date: date) -> float:
    total = 0.0
    nights = (check_out_date - check_in_date).days
    if nights <= 0:
        return room.price_per_night

    cursor = check_in_date
    while cursor < check_out_date:
        rule = get_applicable_rule(db, room.room_type, cursor)
        if rule:
            nightly_rate = rule.weekend_price if rule.weekend_price and cursor.weekday() >= 4 else rule.base_price
        else:
            nightly_rate = room.price_per_night
        total += nightly_rate
        cursor += timedelta(days=1)

    return round(total / nights, 2)
