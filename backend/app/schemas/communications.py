from datetime import datetime

from app.models.enums import MessageChannel, MessageDeliveryStatus
from app.schemas.common import ORMModel


class MessageTemplateRead(ORMModel):
    id: int
    key: str
    channel: MessageChannel
    subject_template: str | None
    body_template: str
    is_active: bool
    created_at: datetime
    updated_at: datetime


class MessagePreviewRequest(ORMModel):
    template_key: str
    resource_type: str
    resource_id: int
    to_address: str | None = None


class MessagePreviewRead(ORMModel):
    channel: MessageChannel
    template_key: str
    to_address: str
    subject: str | None
    body: str


class MessageSendRequest(MessagePreviewRequest):
    pass


class MessageDeliveryRead(ORMModel):
    id: int
    template_id: int | None
    channel: MessageChannel
    status: MessageDeliveryStatus
    to_address: str
    subject: str | None
    rendered_body: str
    resource_type: str | None
    resource_id: int | None
    sent_by: int | None
    provider_name: str | None
    provider_response: str | None
    error_message: str | None
    created_at: datetime
    updated_at: datetime
