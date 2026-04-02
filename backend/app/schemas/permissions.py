from pydantic import BaseModel


class PermissionAssignment(BaseModel):
    permissions: list[str]


class PermissionRead(BaseModel):
    permissions: list[str]
