from datetime import datetime, timedelta, timezone
from typing import Any

from jose import JWTError, jwt
from passlib.context import CryptContext

from app.core.config import get_settings


pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
settings = get_settings()


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)


def create_token(subject: str, expires_delta: timedelta | None = None, extra_claims: dict[str, Any] | None = None) -> str:
    expire = datetime.now(timezone.utc) + (
        expires_delta or timedelta(minutes=settings.access_token_expire_minutes)
    )
    to_encode: dict[str, Any] = {"sub": subject, "exp": expire}
    if extra_claims:
        to_encode.update(extra_claims)
    return jwt.encode(to_encode, settings.secret_key, algorithm=settings.algorithm)


def create_access_token(subject: str, expires_delta: timedelta | None = None) -> str:
    return create_token(subject, expires_delta=expires_delta, extra_claims={"kind": "access"})


def create_socket_token(subject: str, user_id: int, expires_delta: timedelta | None = None) -> str:
    return create_token(
        subject,
        expires_delta=expires_delta or timedelta(minutes=settings.websocket_token_expire_minutes),
        extra_claims={"kind": "ws", "user_id": user_id},
    )


def decode_access_token(token: str) -> dict[str, Any]:
    return jwt.decode(token, settings.secret_key, algorithms=[settings.algorithm])


class InvalidCredentialsError(Exception):
    pass


def parse_token_subject(token: str) -> str:
    try:
        payload = decode_access_token(token)
        subject = payload.get("sub")
        kind = payload.get("kind")
    except JWTError as exc:  # pragma: no cover - exercised by auth failures
        raise InvalidCredentialsError("Invalid authentication token.") from exc
    if kind and kind != "access":
        raise InvalidCredentialsError("Invalid authentication token.")
    if not subject:
        raise InvalidCredentialsError("Invalid authentication token.")
    return str(subject)


def parse_socket_token(token: str) -> tuple[str, int]:
    try:
        payload = decode_access_token(token)
        subject = payload.get("sub")
        kind = payload.get("kind")
        user_id = payload.get("user_id")
    except JWTError as exc:  # pragma: no cover - exercised by auth failures
        raise InvalidCredentialsError("Invalid realtime token.") from exc
    if kind != "ws" or not subject or user_id is None:
        raise InvalidCredentialsError("Invalid realtime token.")
    return str(subject), int(user_id)
