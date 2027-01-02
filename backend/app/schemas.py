from datetime import date, datetime
from typing import Annotated, Literal, Self

from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    model_validator,
)

from app.domain import (
    Language,
    Repeat,
    TimeSlot,
)

# --- login and users ---


class LoginRequest(BaseModel):
    username: str
    password: str


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str


class FeedRead(BaseModel):
    """The link for calendar apps, without the server's address: the browser knows that."""

    path: str | None  # empty = turned off


# --- keys for AI agents ---

# What a key allows. Which address needs which one: AGENT_ENDPOINTS in routes.py
Permission = Literal["read", "add", "change", "delete"]


class AgentKeyWrite(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
    permissions: list[Permission] = Field(min_length=1)  # a key that opens nothing is a mistake


class AgentKeyRead(BaseModel):
    """Without the key itself: it isn't in the database, so it can't be shown again."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    permissions: list[Permission]
    last_used_at: datetime | None


class NewAgentKey(BaseModel):
    key: str  # the only moment when it can be seen


# --- import from a calendar file ---


class ImportFile(BaseModel):
    """The browser reads the file and sends its text, so it's ordinary JSON."""

    content: str = Field(max_length=20_000_000)  # about 20 MB
    category_id: int | None = None


class SkippedEventRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    title: str
    day: date | None
    reason: str


class ImportRead(BaseModel):
    """What happened with the events from the file."""

    model_config = ConfigDict(from_attributes=True)

    added: int
    already_there: int  # imported before, so left alone
    # titles of events that repeat in a way Orbit can't keep: each time is a separate event
    split: list[str]
    skipped: list[SkippedEventRead]


# --- notifications ---

ReminderMinutes = Literal[10, 30, 60, 1440]  # 1440 = a day


class NotificationsRead(BaseModel):
    public_key: str  # the browser needs it to accept notifications from this server
    reminder_minutes: int | None


class NotificationsWrite(BaseModel):
    reminder_minutes: ReminderMinutes | None  # null = no reminders before events


class PushDeviceWrite(BaseModel):
    """What the browser gives us when someone allows notifications."""

    endpoint: Annotated[str, StringConstraints(pattern=r"^https://", max_length=2000)]
    p256dh: Annotated[str, StringConstraints(min_length=1, max_length=200)]
    auth: Annotated[str, StringConstraints(min_length=1, max_length=100)]
    language: Language


# --- statistics ---


class WeekRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    first_day: date
    days: list[int]  # Monday to Sunday


class ActivityRead(BaseModel):
    """How many times something happened. `weeks` always has the same length."""

    model_config = ConfigDict(from_attributes=True)

    title: str
    color: str | None
    total: int
    this_week: int
    this_month: int
    weeks_in_a_row: int
    weeks: list[WeekRead]


class CountdownWrite(BaseModel):
    """Should the countdown have this item, or everything in this category?"""

    in_countdown: bool


# --- categories ---

# Ready-made colors are saved by name; their exact shades live in web/src/styles/tokens.css.
PresetColor = Literal["blue", "green", "yellow", "orange", "red", "pink", "purple", "gray"]
# A custom color is saved as #rrggbb
CustomColor = Annotated[str, StringConstraints(pattern=r"^#[0-9a-f]{6}$")]


class CategoryWrite(BaseModel):
    """What the client sends to create or edit a category."""

    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
    color: PresetColor | CustomColor


class CategoryRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    color: str
    in_countdown: bool  # everything in it is counted down to


# --- items ---

# Every item type has its own schema (CLAUDE.md, rule 7): an event always has an hour,
# a task can't have one. The fields repeat, so they live in shared parent classes,
# and each type below only says what it is called.

# --- creating and editing: what the client sends ---


# Empty text is an error, so "no notes" is saved in only one way: as null
Notes = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=20_000)]


class NewItem(BaseModel):
    """Common to all types. Only the title is required."""

    # forbid: a field the type doesn't have (e.g. starts_at in a task) is an error,
    # instead of being silently ignored
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1, max_length=500)
    category_id: int | None = None
    notes: Notes | None = None


class NewTimes(BaseModel):
    """Start and end of an event, checked in one place."""

    # AwareDatetime: a datetime without a timezone is rejected — we couldn't tell when it is
    starts_at: AwareDatetime
    ends_at: AwareDatetime | None = None
    # starts_at = midnight that begins the first day, ends_at = midnight that ends the last one.
    # No end = one day.
    all_day: bool = False

    @model_validator(mode="after")  # runs after all fields were read and checked one by one
    def check_end(self) -> Self:
        if self.ends_at is not None:
            TimeSlot(self.starts_at, self.ends_at)  # raises ValueError -> Pydantic sends 422
        return self


# Empty text is an error, so "no location" is saved in only one way: as null
Location = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


class EventCreate(NewItem, NewTimes):
    type: Literal["event"]
    location: Location | None = None
    repeat: Repeat | None = None  # Pydantic understands our dataclass and checks it too
    guest_ids: list[int] = []  # everyone invited; a person missing here is no longer invited


class TaskCreate(NewItem):
    """Can have a day, but never an hour."""

    type: Literal["task"] = "task"  # the default: {"title": "..."} alone makes a task
    due_at: date | None = None
    # Makes it a step of that item. Matters only when creating: editing the task leaves it where
    # it is, and PUT /api/items/{id}/parent moves it.
    parent_id: int | None = None


# "One of these". Pydantic tries them and takes the one that fits.
ItemCreate = EventCreate | TaskCreate

# --- reading: what the API sends back ---


class StepRead(BaseModel):
    """Enough to show progress: 2 of 5 done. Whole steps are under /api/items/{id}/steps."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    completed_at: datetime | None


class ParentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str


class SavedItem(BaseModel):
    """Common to all types."""

    # from_attributes: lets Pydantic read fields straight from an SQLAlchemy Item object
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    category: CategoryRead | None
    notes: str | None
    in_countdown: bool | None  # null = the same as its category
    steps: list[StepRead]
    created_at: datetime


InvitationStatus = Literal["waiting", "accepted", "declined"]


class GuestRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user: UserRead
    status: InvitationStatus


class EventRead(SavedItem):
    type: Literal["event"]
    starts_at: datetime
    ends_at: datetime | None
    all_day: bool
    location: str | None
    repeat: Repeat | None
    # Filled = one occurrence of a repeating event. All of them share the id of the series,
    # so this day is what tells them apart.
    occurrence_day: date | None
    guests: list[GuestRead]
    invited_by: UserRead | None  # filled = someone else's event, and I am a guest


class TaskRead(SavedItem):
    type: Literal["task"]
    due_at: date | None
    completed_at: datetime | None
    parent: ParentRead | None  # filled = it's a step of this item


# discriminator="type": look at `type` first and use exactly that schema
ItemRead = Annotated[EventRead | TaskRead, Field(discriminator="type")]


class ParentWrite(BaseModel):
    parent_id: int | None  # null = not a step anymore


class SuggestedStepRead(BaseModel):
    """A step that could be added. Only a day, never an hour."""

    model_config = ConfigDict(from_attributes=True)

    title: str
    due_at: date


# today = its day becomes today, later = ask again in two weeks, never = delete it
SuggestionAnswer = Literal["today", "later", "never"]


class SuggestionWrite(BaseModel):
    answer: SuggestionAnswer


class ExportedItem(BaseModel):
    """Everything that is known about an item, also what the page doesn't show."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    type: str
    title: str
    notes: str | None
    starts_at: datetime | None
    ends_at: datetime | None
    all_day: bool
    location: str | None
    due_at: date | None
    completed_at: datetime | None
    rrule: str | None
    skipped_days: list[date]
    series_id: int | None
    parent_id: int | None
    category_id: int | None
    in_countdown: bool | None
    guests: list[GuestRead]
    created_at: datetime


class ExportRead(BaseModel):
    username: str
    exported_at: datetime
    categories: list[CategoryRead]
    items: list[ExportedItem]


class CompletedWrite(BaseModel):
    completed: bool


class SearchText(BaseModel):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


class QuickAddText(BaseModel):
    """One sentence, like "lekarz jutro 9:00"."""

    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


# "this" = only this one occurrence, "following" = this and all future ones
Scope = Literal["this", "following"]


class PlaceSearch(BaseModel):
    """The beginning of an address or a city."""

    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=200)]


# --- sharing ---


class ShareCreate(BaseModel):
    username: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class ShareRead(BaseModel):
    """One share seen from one side. `user` is the other person."""

    id: int
    user: UserRead


class SharedEventRead(BaseModel):
    """An event in someone else's calendar. Only what the viewer needs: no category or notes."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    type: Literal["event"]
    title: str
    starts_at: datetime
    ends_at: datetime | None
    all_day: bool
    location: str | None
    occurrence_day: date | None
    created_at: datetime
