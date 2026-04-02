import json

from fastapi import APIRouter, Depends, status

from app.api.deps import CurrentUser, DBSession, require_permissions
from app.core.permissions import Permission
from app.schemas.saved_filters import SavedFilterCreate, SavedFilterRead
from app.services import saved_filters as saved_filter_service


router = APIRouter(dependencies=[Depends(require_permissions(Permission.SEARCH_VIEW))])


@router.get("", response_model=list[SavedFilterRead])
def list_saved_filters(resource: str | None, db: DBSession, current_user: CurrentUser) -> list[SavedFilterRead]:
    filters = saved_filter_service.list_saved_filters(db, current_user, resource)
    return [
        SavedFilterRead(
            id=item.id,
            resource=item.resource,
            name=item.name,
            query=json.loads(item.query_json),
            created_at=item.created_at,
            updated_at=item.updated_at,
        )
        for item in filters
    ]


@router.post("", response_model=SavedFilterRead, status_code=status.HTTP_201_CREATED)
def create_saved_filter(payload: SavedFilterCreate, db: DBSession, current_user: CurrentUser) -> SavedFilterRead:
    saved_filter = saved_filter_service.create_saved_filter(db, current_user, payload)
    return SavedFilterRead(
        id=saved_filter.id,
        resource=saved_filter.resource,
        name=saved_filter.name,
        query=payload.query,
        created_at=saved_filter.created_at,
        updated_at=saved_filter.updated_at,
    )


@router.delete("/{saved_filter_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_saved_filter(saved_filter_id: int, db: DBSession, current_user: CurrentUser) -> None:
    saved_filter = saved_filter_service.get_saved_filter_or_404(db, saved_filter_id, current_user)
    saved_filter_service.delete_saved_filter(db, saved_filter)
