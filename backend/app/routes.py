from datetime import UTC, date, datetime
from typing import Annotated

from fastapi import APIRouter, Cookie, Depends, Response
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_session
from app.domain import LoginLimiter
from app.models import Item, User
from app.schemas import ItemCreate, ItemRead, LoginRequest, UserRead
from app.service import SESSION_LIFETIME, AuthService, ItemService

SESSION_COOKIE = "orbit_session"

SessionDep = Annotated[Session, Depends(get_session)]
# The cookie value, or None when the browser didn't send one
TokenCookie = Annotated[str | None, Cookie(alias=SESSION_COOKIE)]

# --- dependencies: FastAPI builds these for every request ---

login_limiter = LoginLimiter()  # one for the whole app: it must remember failures between requests


def get_login_limiter() -> LoginLimiter:
    return login_limiter


def get_auth_service(
    session: SessionDep, limiter: Annotated[LoginLimiter, Depends(get_login_limiter)]
) -> AuthService:
    return AuthService(session, limiter, now=lambda: datetime.now(UTC))


AuthServiceDep = Annotated[AuthService, Depends(get_auth_service)]


def get_current_user(service: AuthServiceDep, token: TokenCookie = None) -> User:
    """The logged-in user. Any endpoint that depends on this returns 401 without a valid cookie."""
    return service.user_for_token(token)


def get_item_service(session: SessionDep) -> ItemService:
    return ItemService(session, settings.timezone)


ItemServiceDep = Annotated[ItemService, Depends(get_item_service)]

# --- /api/auth ---

auth_router = APIRouter(prefix="/api/auth", tags=["auth"])


@auth_router.post("/login", status_code=204)
def login(data: LoginRequest, response: Response, service: AuthServiceDep) -> None:
    token = service.login(data.username, data.password)
    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=int(SESSION_LIFETIME.total_seconds()),
        httponly=True,  # JavaScript can't read it -> a script injected into the page can't steal it
        samesite="lax",  # not sent with requests started by other websites
        secure=settings.session_cookie_secure,  # HTTPS only (turn on with Tailscale)
    )


@auth_router.post("/logout", status_code=204)
def logout(response: Response, service: AuthServiceDep, token: TokenCookie = None) -> None:
    if token is not None:
        service.logout(token)
    response.delete_cookie(SESSION_COOKIE)


@auth_router.get("/me")
def me(user: Annotated[User, Depends(get_current_user)]) -> UserRead:
    return UserRead.model_validate(user)


# --- /api/items: every endpoint here requires login ---

items_router = APIRouter(
    prefix="/api/items", tags=["items"], dependencies=[Depends(get_current_user)]
)


# response_model: FastAPI turns database objects into this schema before sending them.
# With ItemRead it picks the right schema by `type`.


@items_router.get("", response_model=list[ItemRead])
def list_items_between(first_day: date, last_day: date, service: ItemServiceDep) -> list[Item]:
    return service.list_items_between(first_day, last_day)


@items_router.get("/undated", response_model=list[ItemRead])
def list_undated_items(service: ItemServiceDep) -> list[Item]:
    return service.list_undated_items()


@items_router.post("", status_code=201, response_model=ItemRead)
def create_item(data: ItemCreate, service: ItemServiceDep) -> Item:
    return service.create_item(data)


@items_router.delete("/{item_id}", status_code=204)
def delete_item(item_id: int, service: ItemServiceDep) -> None:
    service.delete_item(item_id)
