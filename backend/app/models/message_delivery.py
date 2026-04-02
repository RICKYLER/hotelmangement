from sqlalchemy import Enum, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.enums import MessageChannel, MessageDeliveryStatus
from app.models.mixins import TimestampMixin


class MessageDelivery(TimestampMixin, Base):
    __tablename__ = "message_deliveries"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    template_id: Mapped[int | None] = mapped_column(ForeignKey("message_templates.id"), nullable=True, index=True)
    channel: Mapped[MessageChannel] = mapped_column(Enum(MessageChannel), nullable=False)
    status: Mapped[MessageDeliveryStatus] = mapped_column(
        Enum(MessageDeliveryStatus),
        default=MessageDeliveryStatus.QUEUED,
        nullable=False,
    )
    to_address: Mapped[str] = mapped_column(String(255), nullable=False)
    subject: Mapped[str | None] = mapped_column(String(255), nullable=True)
    rendered_body: Mapped[str] = mapped_column(Text, nullable=False)
    resource_type: Mapped[str | None] = mapped_column(String(80), nullable=True)
    resource_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    sent_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    provider_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    provider_response: Mapped[str | None] = mapped_column(Text, nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)

    template = relationship("MessageTemplate", back_populates="deliveries")
    sent_by_user = relationship("User", back_populates="message_deliveries")
