from datetime import timedelta

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import create_access_token, create_socket_token, verify_password
from app.models.user import User
from app.schemas.auth import AuthUser, SocketTokenResponse, TokenResponse
from app.services.permissions import get_permissions_for_user


settings = get_settings()


def authenticate_user(db: Session, username: str, password: str) -> User:
    user = db.query(User).filter(User.username == username).first()
    if not user or not verify_password(password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password.",
        )
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User account is disabled.")
    return user


def issue_token(user: User) -> TokenResponse:
    token = create_access_token(user.username)
    return TokenResponse(
        access_token=token,
        expires_in_minutes=settings.access_token_expire_minutes,
    )


def issue_socket_token(user: User) -> SocketTokenResponse:
    token = create_socket_token(
        user.username,
        user.id,
        expires_delta=timedelta(minutes=settings.websocket_token_expire_minutes),
    )
    return SocketTokenResponse(
        socket_token=token,
        expires_in_minutes=settings.websocket_token_expire_minutes,
    )


def build_auth_user(db: Session, user: User) -> AuthUser:
    return AuthUser(
        id=user.id,
        username=user.username,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
        is_active=user.is_active,
        permissions=get_permissions_for_user(db, user),
    )
