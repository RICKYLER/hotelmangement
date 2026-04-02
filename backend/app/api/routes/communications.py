from fastapi import APIRouter, Depends, status

from app.api.deps import CurrentUser, DBSession, require_permissions
from app.core.permissions import Permission
from app.schemas.communications import (
    MessageDeliveryRead,
    MessagePreviewRead,
    MessagePreviewRequest,
    MessageSendRequest,
    MessageTemplateRead,
)
from app.services import communications as communication_service


router = APIRouter()


@router.get(
    "/templates",
    response_model=list[MessageTemplateRead],
    dependencies=[Depends(require_permissions(Permission.COMMUNICATIONS_VIEW))],
)
def list_templates(db: DBSession) -> list[MessageTemplateRead]:
    return [MessageTemplateRead.model_validate(item) for item in communication_service.list_templates(db)]


@router.post(
    "/preview",
    response_model=MessagePreviewRead,
    dependencies=[Depends(require_permissions(Permission.COMMUNICATIONS_VIEW))],
)
def preview(payload: MessagePreviewRequest, db: DBSession) -> MessagePreviewRead:
    return MessagePreviewRead.model_validate(communication_service.preview_message(db, payload))


@router.post(
    "/send",
    response_model=MessageDeliveryRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permissions(Permission.COMMUNICATIONS_MANAGE))],
)
def send(payload: MessageSendRequest, db: DBSession, current_user: CurrentUser) -> MessageDeliveryRead:
    return MessageDeliveryRead.model_validate(communication_service.send_message(db, payload, current_user))
