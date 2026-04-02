from datetime import datetime

from app.schemas.common import ORMModel


class SavedFilterCreate(ORMModel):
    resource: str
    name: str
    query: dict


class SavedFilterRead(ORMModel):
    id: int
    resource: str
    name: str
    query: dict
    created_at: datetime
    updated_at: datetime
