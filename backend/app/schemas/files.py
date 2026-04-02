from datetime import datetime

from app.models.enums import FileAssetCategory
from app.schemas.common import ORMModel


class FileAssetRead(ORMModel):
    id: int
    owner_type: str
    owner_id: int
    category: FileAssetCategory
    storage_provider: str
    mime_type: str
    size_bytes: int
    original_name: str
    path_or_url: str
    uploaded_by: int | None
    created_at: datetime
    updated_at: datetime
