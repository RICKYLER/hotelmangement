from fastapi import APIRouter

from app.api.deps import CurrentUser, DBSession
from app.schemas.auth import AuthUser, LoginRequest, SocketTokenResponse, TokenResponse
from app.services.auth import authenticate_user, build_auth_user, issue_socket_token, issue_token


router = APIRouter()


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: DBSession) -> TokenResponse:
    user = authenticate_user(db, payload.username, payload.password)
    return issue_token(user)


@router.get("/me", response_model=AuthUser)
def me(current_user: CurrentUser, db: DBSession) -> AuthUser:
    return build_auth_user(db, current_user)


@router.post("/ws-token", response_model=SocketTokenResponse)
def ws_token(current_user: CurrentUser) -> SocketTokenResponse:
    return issue_socket_token(current_user)
