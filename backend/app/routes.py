from datetime import UTC, date, datetime
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Cookie, Depends, Request, Response
from fastapi.responses import PlainTextResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_session
from app.domain import (
    Activity,
    Language,
    LoginLimiter,
    SuggestedStep,
)
from app.models import AgentKey, CalendarShare, Category, Item, User
from app.places import search_places
from app.push import send_push
from app.schemas import (
    ActivityRead,
    AgentKeyRead,
    AgentKeyWrite,
    CategoryRead,
    CategoryWrite,
    CompletedWrite,
    CountdownWrite,
    EventRead,
    ExportRead,
    FeedRead,
    ImportFile,
    ImportRead,
    ItemCreate,
    ItemRead,
    LoginRequest,
    NewAgentKey,
    NotificationsRead,
    NotificationsWrite,
    ParentWrite,
    Permission,
    PlaceSearch,
    PushDeviceWrite,
    QuickAddText,
    Scope,
    SearchText,
    ShareCreate,
    SharedEventRead,
    ShareRead,
    SuggestedStepRead,
    SuggestionWrite,
    TaskRead,
    UserRead,
)
from app.service import (
    SESSION_LIFETIME,
    AgentKeyService,
    AuthService,
    CategoryService,
    FeedService,
    ImportResult,
    InvitationService,
    ItemService,
    NotificationService,
    ShareService,
)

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


# Reads the header "Authorization: Bearer <key>"; None when there isn't one (auto_error=False)
AgentKeyHeader = Annotated[
    HTTPAuthorizationCredentials | None, Depends(HTTPBearer(auto_error=False))
]

# What a key must allow for each address. An address that isn't here is closed for every agent:
# sharing, export, settings and the keys themselves. A new one is closed until added here.
AGENT_ENDPOINTS: dict[tuple[str, str], Permission] = {
    ("GET", "/api/items"): "read",
    ("GET", "/api/items/without-hours"): "read",
    ("GET", "/api/items/{item_id}/steps"): "read",
    ("POST", "/api/items/search"): "read",
    ("GET", "/api/categories"): "read",
    ("POST", "/api/items"): "add",
    ("POST", "/api/items/quick-add"): "add",
    ("PUT", "/api/items/{item_id}"): "change",
    ("PUT", "/api/items/{item_id}/completed"): "change",
    ("PUT", "/api/items/{item_id}/occurrences/{day}"): "change",
    ("DELETE", "/api/items/{item_id}"): "delete",
    ("DELETE", "/api/items/{item_id}/occurrences/{day}"): "delete",
}


def get_current_user(
    request: Request, service: AuthServiceDep, agent_key: AgentKeyHeader, token: TokenCookie = None
) -> User:
    """The logged-in user, or the one whose agent sent its key. Any endpoint that depends on
    this returns 401 without a valid cookie or key."""
    if agent_key is None:
        return service.user_for_token(token)
    # the address as written in the decorator, with {item_id} instead of a number
    address = request.scope["route"].path
    needed = AGENT_ENDPOINTS.get((request.method, address))
    return service.user_for_agent_key(agent_key.credentials, needed)


CurrentUser = Annotated[User, Depends(get_current_user)]


def get_item_service(session: SessionDep, user: CurrentUser) -> ItemService:
    return ItemService(session, user, settings.timezone, now=lambda: datetime.now(UTC))


ItemServiceDep = Annotated[ItemService, Depends(get_item_service)]


def get_category_service(session: SessionDep, user: CurrentUser) -> CategoryService:
    return CategoryService(session, user)


CategoryServiceDep = Annotated[CategoryService, Depends(get_category_service)]


def get_agent_key_service(session: SessionDep, user: CurrentUser) -> AgentKeyService:
    return AgentKeyService(session, user)


AgentKeyServiceDep = Annotated[AgentKeyService, Depends(get_agent_key_service)]


def get_share_service(session: SessionDep, user: CurrentUser) -> ShareService:
    return ShareService(session, user, settings.timezone)


ShareServiceDep = Annotated[ShareService, Depends(get_share_service)]


def get_invitation_service(session: SessionDep, user: CurrentUser) -> InvitationService:
    return InvitationService(session, user)


InvitationServiceDep = Annotated[InvitationService, Depends(get_invitation_service)]


def get_feed_service(session: SessionDep) -> FeedService:
    return FeedService(session, settings.timezone, now=lambda: datetime.now(UTC))


FeedServiceDep = Annotated[FeedService, Depends(get_feed_service)]


def get_notification_service(session: SessionDep, user: CurrentUser) -> NotificationService:
    return NotificationService(session, user, send=send_push)


NotificationServiceDep = Annotated[NotificationService, Depends(get_notification_service)]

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
def me(user: CurrentUser) -> UserRead:
    return UserRead.model_validate(user)


# --- /api/agent-keys and /api/agent-guide: letting AI agents in ---

agent_router = APIRouter(prefix="/api", tags=["agent"])
AGENT_GUIDE = Path(__file__).with_name("agent_guide.md")


@agent_router.get("/agent-keys", response_model=list[AgentKeyRead])
def list_agent_keys(service: AgentKeyServiceDep) -> list[AgentKey]:
    return service.list_keys()


@agent_router.post("/agent-keys", status_code=201)
def create_agent_key(data: AgentKeyWrite, service: AgentKeyServiceDep) -> NewAgentKey:
    return NewAgentKey(key=service.create(data))


@agent_router.put("/agent-keys/{key_id}", response_model=AgentKeyRead)
def update_agent_key(key_id: int, data: AgentKeyWrite, service: AgentKeyServiceDep) -> AgentKey:
    return service.update(key_id, data)


@agent_router.delete("/agent-keys/{key_id}", status_code=204)
def delete_agent_key(key_id: int, service: AgentKeyServiceDep) -> None:
    """The agent with this key can't get in anymore."""
    service.delete(key_id)


@agent_router.get("/agent-guide", response_class=PlainTextResponse)
def get_agent_guide() -> str:
    """Instructions that the agent reads by itself. Without login: there is nobody's data in it."""
    return AGENT_GUIDE.read_text(encoding="utf-8").replace("{timezone}", settings.timezone.key)


# --- /api/items: every endpoint here requires login ---

items_router = APIRouter(
    prefix="/api/items", tags=["items"], dependencies=[Depends(get_current_user)]
)


# response_model: FastAPI turns database objects into this schema before sending them.
# With ItemRead it picks the right schema by `type`.


@items_router.get("", response_model=list[ItemRead])
def list_items_between(
    first_day: date, last_day: date, service: ItemServiceDep
) -> list[Item | EventRead]:
    return service.list_items_between(first_day, last_day)


@items_router.get("/without-hours", response_model=list[TaskRead])
def list_day_items(service: ItemServiceDep) -> list[Item]:
    return service.list_day_items()


@items_router.get("/locations")
def list_common_locations(service: ItemServiceDep) -> list[str]:
    """Where my events usually are, the most frequent first."""
    return service.list_common_locations()


@items_router.get("/suggestion", response_model=TaskRead | None)
def get_suggestion(service: ItemServiceDep) -> Item | None:
    """One task without a day, or null when there's nothing to suggest today."""
    return service.suggestion()


@items_router.post("/{item_id}/suggestion", status_code=204)
def answer_suggestion(item_id: int, data: SuggestionWrite, service: ItemServiceDep) -> None:
    service.answer_suggestion(item_id, data.answer)


@items_router.get("/{item_id}/steps", response_model=list[TaskRead])
def list_steps(item_id: int, service: ItemServiceDep) -> list[Item]:
    return service.list_steps(item_id)


@items_router.get("/{item_id}/suggested-steps", response_model=list[SuggestedStepRead])
def list_suggested_steps(
    item_id: int, language: Language, service: ItemServiceDep
) -> list[SuggestedStep]:
    """Steps before an exam. Nothing is saved: whoever likes them, adds them."""
    return service.suggest_steps(item_id, language)


@items_router.put("/{item_id}/parent", response_model=TaskRead)
def set_parent(item_id: int, data: ParentWrite, service: ItemServiceDep) -> Item:
    return service.set_parent(item_id, data.parent_id)


@items_router.post("", status_code=201, response_model=ItemRead)
def create_item(data: ItemCreate, service: ItemServiceDep) -> Item:
    return service.create_item(data)


# POST, although it saves nothing: the text goes in the body, so it doesn't land in server logs
@items_router.post("/quick-add", response_model=ItemCreate)
def parse_quick_add(data: QuickAddText, service: ItemServiceDep) -> ItemCreate:
    """What we understood from a sentence, ready to be sent to POST /api/items."""
    return service.parse_quick_add(data.text)


# POST for the same reason
@items_router.post("/search", response_model=list[ItemRead])
def search_items(data: SearchText, service: ItemServiceDep) -> list[Item | EventRead]:
    """Items with this text in the title, location or notes, the closest to now first."""
    return service.search(data.text)


# PUT = "replace the whole thing", so it takes the same data as creating
@items_router.post("/import", response_model=ImportRead)
def import_ics(data: ImportFile, service: ItemServiceDep) -> ImportResult:
    """Adds events and tasks from an .ics file. Doing it again with the same file adds nothing."""
    return service.import_ics(data.content, data.category_id)


@items_router.put("/{item_id}", response_model=ItemRead)
def update_item(item_id: int, data: ItemCreate, service: ItemServiceDep) -> Item:
    return service.update_item(item_id, data)


@items_router.put("/{item_id}/completed", response_model=TaskRead)
def set_completed(item_id: int, data: CompletedWrite, service: ItemServiceDep) -> Item:
    return service.set_completed(item_id, data.completed)


@items_router.put("/{item_id}/countdown", status_code=204)
def set_item_countdown(item_id: int, data: CountdownWrite, service: ItemServiceDep) -> None:
    """Adds the item to the countdown in the Stats tab, or takes it out. A series goes whole."""
    service.set_countdown(item_id, data.in_countdown)


@items_router.delete("/{item_id}", status_code=204)
def delete_item(item_id: int, service: ItemServiceDep) -> None:
    service.delete_item(item_id)


# One occurrence of a repeating event. `day` says which one, `scope` is in the address: ?scope=this


@items_router.put("/{item_id}/occurrences/{day}", response_model=ItemRead)
def update_occurrence(
    item_id: int, day: date, scope: Scope, data: ItemCreate, service: ItemServiceDep
) -> Item:
    return service.update_occurrence(item_id, day, data, scope)


@items_router.delete("/{item_id}/occurrences/{day}", status_code=204)
def delete_occurrence(item_id: int, day: date, scope: Scope, service: ItemServiceDep) -> None:
    service.delete_occurrence(item_id, day, scope)


@items_router.post("/{item_id}/occurrences/{day}/restore", status_code=204)
def restore_occurrence(item_id: int, day: date, service: ItemServiceDep) -> None:
    """Undo after deleting only this one occurrence."""
    service.restore_occurrence(item_id, day)


# --- /api/categories: every endpoint here requires login ---

categories_router = APIRouter(
    prefix="/api/categories", tags=["categories"], dependencies=[Depends(get_current_user)]
)


@categories_router.get("", response_model=list[CategoryRead])
def list_categories(service: CategoryServiceDep) -> list[Category]:
    return service.list_categories()


@categories_router.get("/suggested", response_model=list[CategoryRead])
def list_suggested_categories(service: CategoryServiceDep, title: str = "") -> list[Category]:
    return service.suggest(title)


@categories_router.post("", status_code=201, response_model=CategoryRead)
def create_category(data: CategoryWrite, service: CategoryServiceDep) -> Category:
    return service.create_category(data)


@categories_router.put("/{category_id}", response_model=CategoryRead)
def update_category(
    category_id: int, data: CategoryWrite, service: CategoryServiceDep
) -> Category:
    return service.update_category(category_id, data)


@categories_router.put("/{category_id}/countdown", status_code=204)
def set_category_countdown(
    category_id: int, data: CountdownWrite, service: CategoryServiceDep
) -> None:
    """The same as for an item, but for everything in this category, also added later."""
    service.set_countdown(category_id, data.in_countdown)


@categories_router.delete("/{category_id}", status_code=204)
def delete_category(category_id: int, service: CategoryServiceDep) -> None:
    service.delete_category(category_id)


# --- /api/shares: who sees whose calendar ---

shares_router = APIRouter(
    prefix="/api/shares", tags=["sharing"], dependencies=[Depends(get_current_user)]
)


def share_read(share: CalendarShare, other: User) -> ShareRead:
    return ShareRead(id=share.id, user=UserRead.model_validate(other))


@shares_router.get("/given")
def list_shares_given(service: ShareServiceDep) -> list[ShareRead]:
    """People who see my calendar."""
    return [share_read(share, share.viewer) for share in service.list_given()]


@shares_router.get("/received")
def list_shares_received(service: ShareServiceDep) -> list[ShareRead]:
    """People whose calendars I see."""
    return [share_read(share, share.owner) for share in service.list_received()]


@shares_router.post("", status_code=201)
def create_share(data: ShareCreate, service: ShareServiceDep) -> ShareRead:
    share = service.share_with(data.username)
    return share_read(share, share.viewer)


@shares_router.delete("/{share_id}", status_code=204)
def delete_share(share_id: int, service: ShareServiceDep) -> None:
    service.delete_share(share_id)


# --- /api/shared-calendars: looking into someone else's calendar ---

shared_calendars_router = APIRouter(
    prefix="/api/shared-calendars", tags=["sharing"], dependencies=[Depends(get_current_user)]
)


@shared_calendars_router.get("/{owner_id}/events", response_model=list[SharedEventRead])
def list_shared_events(
    owner_id: int, first_day: date, last_day: date, service: ShareServiceDep
) -> list[Item | EventRead]:
    return service.list_events(owner_id, first_day, last_day)


# --- /api/invitations: events I'm invited to. Inviting itself = guest_ids in an event ---

invitations_router = APIRouter(
    prefix="/api/invitations", tags=["invitations"], dependencies=[Depends(get_current_user)]
)


@invitations_router.get("")
def list_invitations(service: InvitationServiceDep) -> list[EventRead]:
    """The ones I haven't answered yet."""
    return service.list_waiting()


@invitations_router.post("/{item_id}/accept", status_code=204)
def accept_invitation(item_id: int, service: InvitationServiceDep) -> None:
    service.accept(item_id)


@invitations_router.delete("/{item_id}", status_code=204)
def decline_invitation(item_id: int, service: InvitationServiceDep) -> None:
    service.decline(item_id)


# --- /api/calendar-feed: the calendar for Apple Calendar and other apps ---

feed_router = APIRouter(prefix="/api/calendar-feed", tags=["calendar feed"])


def feed_read(token: str | None) -> FeedRead:
    return FeedRead(path=None if token is None else f"/api/calendar-feed/{token}.ics")


@feed_router.get("")
def get_feed(user: CurrentUser) -> FeedRead:
    return feed_read(user.feed_token)


@feed_router.post("")
def renew_feed(user: CurrentUser, service: FeedServiceDep) -> FeedRead:
    """Makes the link, or a new one in place of the old."""
    return feed_read(service.renew(user))


@feed_router.delete("", status_code=204)
def turn_off_feed(user: CurrentUser, service: FeedServiceDep) -> None:
    service.turn_off(user)


# The only address with someone's data and without login: the secret is in the address itself
@feed_router.get("/{token}.ics")
def get_feed_file(token: str, service: FeedServiceDep) -> Response:
    return Response(service.file_for(token), media_type="text/calendar")


# --- /api/notifications ---

notifications_router = APIRouter(prefix="/api/notifications", tags=["notifications"])


@notifications_router.get("")
def get_notifications(user: CurrentUser, service: NotificationServiceDep) -> NotificationsRead:
    return NotificationsRead(
        public_key=service.keys().public_key, reminder_minutes=user.reminder_minutes
    )


@notifications_router.put("", status_code=204)
def set_notifications(data: NotificationsWrite, service: NotificationServiceDep) -> None:
    service.set_reminder_minutes(data.reminder_minutes)


# PUT, not POST: sending the same browser again changes nothing
@notifications_router.put("/device", status_code=204)
def save_push_device(data: PushDeviceWrite, service: NotificationServiceDep) -> None:
    """This browser wants notifications. There is no "delete": the browser cancels them on its
    own side, and then the push service tells us that the device is gone."""
    service.save_device(data)


@notifications_router.post("/test", status_code=204)
def send_test_notification(service: NotificationServiceDep) -> None:
    service.send_test()


# --- /api/export ---

export_router = APIRouter(prefix="/api/export", tags=["export"])


@export_router.get("")
def export_everything(response: Response, service: ItemServiceDep) -> ExportRead:
    # tells the browser to save it as a file instead of showing it
    response.headers["Content-Disposition"] = 'attachment; filename="orbit.json"'
    return service.export()


# --- /api/stats ---

stats_router = APIRouter(prefix="/api/stats", tags=["stats"])


@stats_router.get("/activities", response_model=list[ActivityRead])
def list_activities(service: ItemServiceDep) -> list[Activity]:
    return service.list_activities()


@stats_router.get("/countdown", response_model=list[ItemRead])
def list_countdown(service: ItemServiceDep) -> list[Item | EventRead]:
    """Items chosen for the countdown that are still ahead, the nearest first."""
    return service.list_countdown()


# --- /api/places ---

places_router = APIRouter(
    prefix="/api/places", tags=["places"], dependencies=[Depends(get_current_user)]
)


# POST for the same reason as quick-add: the typed address doesn't land in server logs
@places_router.post("/search")
def find_places(data: PlaceSearch) -> list[str]:
    """Addresses and cities matching the text. Empty when the search doesn't work."""
    return search_places(data.text, settings.geocoder_url)
