from app.schemas.common import ORMModel


class SearchGroupItem(ORMModel):
    id: int
    label: str
    subtitle: str
    href: str
    resource_type: str


class SearchResponse(ORMModel):
    guests: list[SearchGroupItem]
    reservations: list[SearchGroupItem]
    rooms: list[SearchGroupItem]
    staff: list[SearchGroupItem]
