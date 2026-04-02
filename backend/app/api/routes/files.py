from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, UploadFile, status

from app.api.deps import CurrentUser, DBSession, require_permissions
from app.core.permissions import Permission
from app.models.enums import FileAssetCategory
from app.schemas.files import FileAssetRead
from app.services import files as file_service


router = APIRouter(dependencies=[Depends(require_permissions(Permission.FILES_MANAGE))])


@router.get("", response_model=list[FileAssetRead])
def list_files(
    db: DBSession,
    owner_type: str | None = None,
    owner_id: int | None = None,
    category: FileAssetCategory | None = None,
) -> list[FileAssetRead]:
    return [
        FileAssetRead.model_validate(item)
        for item in file_service.list_assets(db, owner_type=owner_type, owner_id=owner_id, category=category)
    ]


@router.post("/upload", response_model=FileAssetRead, status_code=status.HTTP_201_CREATED)
async def upload_file(
    db: DBSession,
    current_user: CurrentUser,
    upload: Annotated[UploadFile, File(...)],
    owner_type: Annotated[str, Form(...)],
    owner_id: Annotated[int, Form(...)],
    category: Annotated[FileAssetCategory, Form(...)],
) -> FileAssetRead:
    asset = await file_service.save_asset(
        db,
        upload=upload,
        owner_type=owner_type,
        owner_id=owner_id,
        category=category,
        uploaded_by=current_user,
    )
    return FileAssetRead.model_validate(asset)


@router.get("/{asset_id}")
def get_file(asset_id: int, db: DBSession):
    asset = file_service.get_asset_or_404(db, asset_id)
    return file_service.file_response(asset)


@router.delete("/{asset_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_file(asset_id: int, db: DBSession) -> None:
    asset = file_service.get_asset_or_404(db, asset_id)
    file_service.delete_asset(db, asset)
