from fastapi import APIRouter, Depends

from app.api.deps import DBSession, require_permissions
from app.core.permissions import Permission
from app.schemas.search import SearchResponse
from app.services import search as search_service


router = APIRouter(dependencies=[Depends(require_permissions(Permission.SEARCH_VIEW))])


@router.get("", response_model=SearchResponse)
def search(q: str, db: DBSession) -> SearchResponse:
    return SearchResponse.model_validate(search_service.search_resources(db, q))
