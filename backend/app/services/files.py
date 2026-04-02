import mimetypes
from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException, UploadFile, status
from fastapi.responses import FileResponse, RedirectResponse, Response
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.enums import FileAssetCategory
from app.models.file_asset import FileAsset
from app.models.guest import Guest
from app.models.operation_task import OperationTask
from app.models.user import User


settings = get_settings()


class StorageBackend:
    provider_name = "local"

    async def save(self, upload: UploadFile, category: FileAssetCategory) -> tuple[str, int, str]:
        raise NotImplementedError

    def delete(self, asset: FileAsset) -> None:
        raise NotImplementedError

    def response(self, asset: FileAsset) -> Response:
        raise NotImplementedError


class LocalFileStorage(StorageBackend):
    provider_name = "local"

    async def save(self, upload: UploadFile, category: FileAssetCategory) -> tuple[str, int, str]:
        base_dir = Path(settings.local_storage_dir).resolve()
        target_dir = base_dir / category.value
        target_dir.mkdir(parents=True, exist_ok=True)
        suffix = Path(upload.filename or "upload.bin").suffix
        filename = f"{uuid4().hex}{suffix}"
        target_path = target_dir / filename
        content = await upload.read()
        target_path.write_bytes(content)
        mime_type = upload.content_type or mimetypes.guess_type(str(target_path))[0] or "application/octet-stream"
        return str(target_path), len(content), mime_type

    def delete(self, asset: FileAsset) -> None:
        file_path = Path(asset.path_or_url)
        if file_path.exists():
            file_path.unlink()

    def response(self, asset: FileAsset) -> Response:
        return FileResponse(asset.path_or_url, media_type=asset.mime_type, filename=asset.original_name)


class S3CompatibleStorage(StorageBackend):
    provider_name = "s3"

    async def save(self, upload: UploadFile, category: FileAssetCategory) -> tuple[str, int, str]:
        raise RuntimeError("S3-compatible storage is not configured for this environment.")

    def delete(self, asset: FileAsset) -> None:
        return None

    def response(self, asset: FileAsset) -> Response:
        return RedirectResponse(asset.path_or_url)


def get_storage_backend() -> StorageBackend:
    if settings.s3_bucket and settings.s3_endpoint_url:
        return S3CompatibleStorage()
    return LocalFileStorage()


def _ensure_owner_exists(db: Session, owner_type: str, owner_id: int) -> None:
    normalized = owner_type.lower()
    if normalized == "guest" and not db.get(Guest, owner_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Guest not found.")
    if normalized == "operationtask" and not db.get(OperationTask, owner_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")
    if normalized == "invoice":
        from app.models.invoice import Invoice

        if not db.get(Invoice, owner_id):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invoice not found.")


async def save_asset(
    db: Session,
    *,
    upload: UploadFile,
    owner_type: str,
    owner_id: int,
    category: FileAssetCategory,
    uploaded_by: User | None,
) -> FileAsset:
    _ensure_owner_exists(db, owner_type, owner_id)
    backend = get_storage_backend()
    path_or_url, size_bytes, mime_type = await backend.save(upload, category)
    asset = FileAsset(
        owner_type=owner_type,
        owner_id=owner_id,
        category=category,
        storage_provider=backend.provider_name,
        mime_type=mime_type,
        size_bytes=size_bytes,
        original_name=upload.filename or f"{category.value}.bin",
        path_or_url=path_or_url,
        uploaded_by=uploaded_by.id if uploaded_by else None,
    )
    db.add(asset)
    db.commit()
    db.refresh(asset)
    return asset


def list_assets(
    db: Session,
    *,
    owner_type: str | None = None,
    owner_id: int | None = None,
    category: FileAssetCategory | None = None,
) -> list[FileAsset]:
    query = db.query(FileAsset)
    if owner_type:
        query = query.filter(FileAsset.owner_type == owner_type)
    if owner_id is not None:
        query = query.filter(FileAsset.owner_id == owner_id)
    if category:
        query = query.filter(FileAsset.category == category)
    return query.order_by(FileAsset.created_at.desc()).all()


def get_asset_or_404(db: Session, asset_id: int) -> FileAsset:
    asset = db.get(FileAsset, asset_id)
    if not asset:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found.")
    return asset


def delete_asset(db: Session, asset: FileAsset) -> None:
    backend = get_storage_backend() if asset.storage_provider == "local" else S3CompatibleStorage()
    backend.delete(asset)
    db.delete(asset)
    db.commit()


def file_response(asset: FileAsset) -> Response:
    backend = get_storage_backend() if asset.storage_provider == "local" else S3CompatibleStorage()
    return backend.response(asset)
