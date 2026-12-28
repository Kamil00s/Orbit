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

from app.domain import Repeat, TimeSlot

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
    skipped: list[SkippedEventRead]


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


# --- items ---

# Every item type has its own schema (CLAUDE.md, rule 7): an event always has an hour,
# a task can't have one. The fields repeat, so they live in shared parent classes,
# and each type below only says what it is called.

# --- creating and editing: what the client sends ---


class NewItem(BaseModel):
    """Common to all types. Only the title is required."""

    # forbid: a field the type doesn't have (e.g. starts_at in a task) is an error,
    # instead of being silently ignored
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1, max_length=500)
    category_id: int | None = None


class NewDayItem(NewItem):
    """Types that can have a day, but never an hour."""

    due_at: date | None = None


class NewTimes(BaseModel):
    """Start and end of an event, checked in one place."""

    # AwareDatetime: a datetime without a timezone is rejected — we couldn't tell when it is
    starts_at: AwareDatetime
    ends_at: AwareDatetime | None = None
    all_day: bool = False  # starts_at = midnight of that day

    @model_validator(mode="after")  # runs after all fields were read and checked one by one
    def check_end(self) -> Self:
        if self.all_day and self.ends_at is not None:
            raise ValueError("an all-day event has no end hour")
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


class TaskCreate(NewDayItem):
    type: Literal["task"] = "task"  # the default: {"title": "..."} alone makes a task


class DeadlineCreate(NewDayItem):
    type: Literal["deadline"]


class ExamCreate(NewDayItem):
    type: Literal["exam"]


class GoalCreate(NewDayItem):
    type: Literal["goal"]


class SparkCreate(NewDayItem):
    type: Literal["spark"]


class HabitCreate(NewDayItem):
    type: Literal["habit"]


class NoteCreate(NewDayItem):
    type: Literal["note"]


# "One of these". Pydantic tries them and takes the one that fits.
ItemCreate = (
    EventCreate
    | TaskCreate
    | DeadlineCreate
    | ExamCreate
    | GoalCreate
    | SparkCreate
    | HabitCreate
    | NoteCreate
)

# --- reading: what the API sends back ---


class SavedItem(BaseModel):
    """Common to all types."""

    # from_attributes: lets Pydantic read fields straight from an SQLAlchemy Item object
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    category: CategoryRead | None
    created_at: datetime


class SavedDayItem(SavedItem):
    due_at: date | None
    completed_at: datetime | None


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
    proposed_by: UserRead | None  # filled = waits for the owner's approval
    repeat: Repeat | None
    # Filled = one occurrence of a repeating event. All of them share the id of the series,
    # so this day is what tells them apart.
    occurrence_day: date | None
    guests: list[GuestRead]
    invited_by: UserRead | None  # filled = someone else's event, and I am a guest


class TaskRead(SavedDayItem):
    type: Literal["task"]


class DeadlineRead(SavedDayItem):
    type: Literal["deadline"]


class ExamRead(SavedDayItem):
    type: Literal["exam"]


class GoalRead(SavedDayItem):
    type: Literal["goal"]


class SparkRead(SavedDayItem):
    type: Literal["spark"]


class HabitRead(SavedDayItem):
    type: Literal["habit"]


class NoteRead(SavedDayItem):
    type: Literal["note"]


AnyDayItem = TaskRead | DeadlineRead | ExamRead | GoalRead | SparkRead | HabitRead | NoteRead

# discriminator="type": look at `type` first and use exactly that schema
DayItemRead = Annotated[AnyDayItem, Field(discriminator="type")]
ItemRead = Annotated[EventRead | AnyDayItem, Field(discriminator="type")]


class CompletedWrite(BaseModel):
    completed: bool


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


class SuggestionCreate(NewTimes):
    """An event for someone else's calendar. No category: categories belong to the owner."""

    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1, max_length=500)
    location: Location | None = None


class SharedEventRead(BaseModel):
    """An event in someone else's calendar. Only what the viewer needs, no category."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    type: Literal["event"]
    title: str
    starts_at: datetime
    ends_at: datetime | None
    all_day: bool
    location: str | None
    proposed_by: UserRead | None
    occurrence_day: date | None
    created_at: datetime
