from datetime import date, datetime
from typing import Annotated, Literal, Self

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, model_validator

from app.domain import TimeSlot

# Every item type has its own schema (CLAUDE.md, rule 7): an event always has an hour,
# a task can't have one. The fields repeat, so they live in shared parent classes,
# and each type below only says what it is called.

# --- creating: what the client sends ---


class NewItem(BaseModel):
    """Common to all types. Only the title is required."""

    # forbid: a field the type doesn't have (e.g. starts_at in a task) is an error,
    # instead of being silently ignored
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1, max_length=500)


class NewDayItem(NewItem):
    """Types that can have a day, but never an hour."""

    due_at: date | None = None


class EventCreate(NewItem):
    type: Literal["event"]
    # AwareDatetime: a datetime without a timezone is rejected — we couldn't tell when it is
    starts_at: AwareDatetime
    ends_at: AwareDatetime | None = None

    @model_validator(mode="after")  # runs after all fields were read and checked one by one
    def check_end_after_start(self) -> Self:
        if self.ends_at is not None:
            TimeSlot(self.starts_at, self.ends_at)  # raises ValueError -> Pydantic sends 422
        return self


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
    created_at: datetime


class SavedDayItem(SavedItem):
    due_at: date | None


class EventRead(SavedItem):
    type: Literal["event"]
    starts_at: datetime
    ends_at: datetime | None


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


# discriminator="type": look at `type` first and use exactly that schema
ItemRead = Annotated[
    EventRead
    | TaskRead
    | DeadlineRead
    | ExamRead
    | GoalRead
    | SparkRead
    | HabitRead
    | NoteRead,
    Field(discriminator="type"),
]

# --- login ---


class LoginRequest(BaseModel):
    username: str
    password: str


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    username: str
