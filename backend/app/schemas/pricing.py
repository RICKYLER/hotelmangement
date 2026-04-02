from datetime import date, datetime

from app.models.enums import RoomType
from app.schemas.common import ORMModel


class PricingRuleBase(ORMModel):
    room_type: RoomType
    season_name: str
    effective_from: date
    effective_to: date
    base_price: float
    weekend_price: float | None = None
    corporate_discount_rate: float = 0.0
    early_check_in_fee: float = 0.0
    late_check_out_fee: float = 0.0


class PricingRuleCreate(PricingRuleBase):
    pass


class PricingRuleUpdate(ORMModel):
    season_name: str | None = None
    effective_from: date | None = None
    effective_to: date | None = None
    base_price: float | None = None
    weekend_price: float | None = None
    corporate_discount_rate: float | None = None
    early_check_in_fee: float | None = None
    late_check_out_fee: float | None = None


class PricingRuleRead(PricingRuleBase):
    id: int
    created_at: datetime
    updated_at: datetime
