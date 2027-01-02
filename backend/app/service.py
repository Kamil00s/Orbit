import hashlib
import json
import secrets
from collections.abc import Callable
from dataclasses import dataclass, replace
from datetime import date, datetime, time, timedelta
from functools import partial
from typing import Any, get_args
from zoneinfo import ZoneInfo

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from pydantic import TypeAdapter
from sqlalchemy.orm import Session

from app import repository
from app.domain import (
    ASK_AGAIN_AFTER,
    Activity,
    IcsEntry,
    ImportedEvent,
    ImportedTask,
    Language,
    LoginLimiter,
    Occurrence,
    Repeat,
    Series,
    SkippedEvent,
    SuggestedStep,
    TimeSlot,
    Visit,
    count_activities,
    day_reminders,
    event_reminder,
    find_category,
    is_ahead,
    most_common_locations,
    own_choice,
    parse_quick_add,
    pick_for_today,
    read_ics,
    reminder_text,
    slot_for_days,
    stats_first_day,
    suggest_categories,
    suggest_steps,
    to_ics,
)
from app.models import (
    AgentKey,
    CalendarShare,
    Category,
    Invitation,
    Item,
    PushDevice,
    PushKeys,
    User,
)
from app.push import new_keys
from app.schemas import (
    AgentKeyWrite,
    CategoryRead,
    CategoryWrite,
    EventCreate,
    EventRead,
    ExportedItem,
    ExportRead,
    InvitationStatus,
    ItemCreate,
    Permission,
    PresetColor,
    PushDeviceWrite,
    Scope,
    SuggestionAnswer,
    TaskCreate,
    UserRead,
)

# --- errors: each one knows its HTTP status; main.py turns them into responses in one place ---


class AppError(Exception):
    status_code = 400
    message = "Invalid request"


class NotAuthenticated(AppError):
    status_code = 401
    message = "You are not logged in"


class WrongAgentKey(AppError):
    status_code = 401
    message = "This agent key does not work"


class NotForAgents(AppError):
    status_code = 403
    message = "This agent key does not allow that. See /api/agent-guide"


class AgentKeyNotFound(AppError):
    status_code = 404
    message = "This agent key does not exist"


class InvalidCredentials(AppError):
    status_code = 401
    message = "Wrong username or password"


class TooManyAttempts(AppError):
    status_code = 429
    message = "Too many failed attempts. Try again in a few minutes."


class ItemNotFound(AppError):
    status_code = 404
    message = "This item does not exist"


class CategoryNotFound(AppError):
    status_code = 404
    message = "This category does not exist"


class UserNotFound(AppError):
    status_code = 404
    message = "There is no user with this name"


class CannotShareWithYourself(AppError):
    status_code = 422
    message = "You can't share your calendar with yourself"


class AlreadyShared(AppError):
    status_code = 409
    message = "This person already sees your calendar"


class ShareNotFound(AppError):
    status_code = 404
    message = "This calendar is not shared with you"


class CannotInvite(AppError):
    status_code = 422
    message = "You can invite only people you share a calendar with"


class InvitationNotFound(AppError):
    status_code = 404
    message = "This invitation does not exist anymore"


class FeedNotFound(AppError):
    status_code = 404
    message = "This calendar link does not work anymore"


class NotACalendarFile(AppError):
    status_code = 422
    message = "This is not a calendar file. Choose a file ending with .ics"


class CannotBeStep(AppError):
    status_code = 422
    message = "This can't be a step of that item"


class EventCannotBeCompleted(AppError):
    status_code = 422
    message = "An event can't be marked as done"


class OccurrenceNotFound(AppError):
    status_code = 404
    message = "This event does not happen on this day anymore"


class InvalidRepeat(AppError):
    status_code = 422
    message = "The first day must fit the repeat: one of its weekdays, not after its end"


class InvalidDayRange(AppError):
    status_code = 422
    message = "The last day can't be before the first one"


# --- items ---

MOST_FOUND = 50  # search results; whoever gets more will type another letter


def series_of(item: Item, timezone: ZoneInfo) -> Series | None:
    """The repeating event as a domain object, or None when it doesn't repeat."""
    if item.repeat is None or item.starts_at is None:
        return None
    return Series(
        item.starts_at, item.ends_at, item.repeat, item.skipped_days, timezone, item.all_day
    )


def occurrence_read(item: Item, occurrence: Occurrence) -> EventRead:
    """The series as it looks on one day: everything the same except the time."""
    return EventRead.model_validate(item).model_copy(
        update={
            "starts_at": occurrence.starts_at,
            "ends_at": occurrence.ends_at,
            "occurrence_day": occurrence.day,
        }
    )


def occurrences_of(items: list[Item], slot: TimeSlot, timezone: ZoneInfo) -> list[EventRead]:
    """Repeating events, worked out for the slot."""
    result = []
    for item in items:
        series = series_of(item, timezone)
        if series is not None:
            result += [occurrence_read(item, one) for one in series.occurrences_in(slot)]
    return result


def as_guest(event: Item | EventRead, owner: User) -> EventRead:
    """The event as its guest sees it: whose it is, without what is private: category, steps,
    and whether the owner counts down to it."""
    return EventRead.model_validate(event).model_copy(
        update={
            "category": None,
            "steps": [],
            "in_countdown": None,
            "invited_by": UserRead.model_validate(owner),
        }
    )


def item_fields(data: ItemCreate) -> dict[str, Any]:
    """The schema as columns of the table. They have the same names, except the repeat rule.
    Guests are not a column but rows of another table, see ItemService._set_guests."""
    fields = data.model_dump(exclude={"repeat", "guest_ids"})
    repeat = data.repeat if isinstance(data, EventCreate) else None  # only events repeat
    fields["rrule"] = None if repeat is None else str(repeat)
    return fields


@dataclass(frozen=True)
class ImportResult:
    added: int
    already_there: int
    skipped: list[SkippedEvent]
    split: list[str]


# TypeAdapter: lets us use Pydantic on a type that isn't a class, here "one of these schemas"
ITEM_CREATE: TypeAdapter[ItemCreate] = TypeAdapter(ItemCreate)


class ItemService:
    """Use cases for items: what the app does, not how the database stores it.

    The service decides when a change is final (commit). Repositories only prepare changes,
    so one use case can call several repository functions and save them all at once.
    """

    # session, user, timezone and clock come from outside -> easy to test
    def __init__(
        self, session: Session, user: User, timezone: ZoneInfo, now: Callable[[], datetime]
    ) -> None:
        self.session = session
        self.user = user  # everything below concerns only this person's items
        self.timezone = timezone
        self.now = now

    def list_items_between(self, first_day: date, last_day: date) -> list[Item | EventRead]:
        """Everything the calendar shows on these days (both included)."""
        if last_day < first_day:
            raise InvalidDayRange()
        slot = slot_for_days(first_day, last_day, self.timezone)
        items = repository.list_items_between(
            self.session, self.user.id, slot, first_day, last_day
        )
        series = repository.list_series(self.session, self.user.id, before=slot.end)
        return [
            *items,
            *occurrences_of(series, slot, self.timezone),
            *self._list_accepted(slot),
        ]

    def _list_accepted(self, slot: TimeSlot) -> list[EventRead]:
        """Other people's events, to which this person was invited and said yes."""
        events = repository.list_accepted_events(self.session, self.user.id, slot)
        result = [as_guest(event, event.owner) for event in events]
        for item in repository.list_accepted_series(self.session, self.user.id, before=slot.end):
            result += [
                as_guest(one, item.owner) for one in occurrences_of([item], slot, self.timezone)
            ]
        return result

    def list_activities(self) -> list[Activity]:
        """Statistics of events, worked out from the calendar. Nothing about them is saved."""
        now = self.now()
        today = now.astimezone(self.timezone).date()
        visits = [
            Visit(item.title, item.starts_at, item.category.color if item.category else None)
            for item in self.list_items_between(stats_first_day(today), today)
            if item.starts_at is not None
        ]
        return count_activities(visits, now, self.timezone)

    def list_countdown(self) -> list[Item | EventRead]:
        """Chosen items that are still ahead, the nearest first. Each series only once."""
        found = []
        for item in repository.list_countdown_items(self.session, self.user.id):
            shown = self._as_ahead(item)
            if shown is not None:
                # an occurrence changed on its own still belongs to its series
                found.append((item.series_id or item.id, shown))
        found.sort(key=lambda pair: self._begins_at(pair[1]))
        nearest: dict[int, Item | EventRead] = {}
        for series_id, shown in found:
            nearest.setdefault(series_id, shown)  # keeps the first one, so the nearest
        return list(nearest.values())

    def _as_ahead(self, item: Item) -> Item | EventRead | None:
        """The item if it is still ahead, and for a series its next occurrence. Otherwise None."""
        now = self.now()
        if item.starts_at is None:
            if item.due_at is None or item.completed_at is not None:
                return None
            return item if item.due_at >= self._today() else None
        shown: Item | EventRead = item
        series = series_of(item, self.timezone)
        if series is not None:
            # today's all-day occurrence began at midnight, and it still counts
            midnight = datetime.combine(self._today(), time.min, self.timezone)
            occurrence = series.nearest_to(midnight if item.all_day else now)
            if occurrence is None:
                return None
            shown = occurrence_read(item, occurrence)
        if shown.starts_at is None:
            return None  # never happens here, but the type allows it
        ahead = is_ahead(shown.starts_at, shown.ends_at, shown.all_day, now, self.timezone)
        return shown if ahead else None

    def _begins_at(self, item: Item | EventRead) -> datetime:
        """For sorting: a task with a day begins at its midnight."""
        if item.starts_at is not None:
            return item.starts_at
        due_at = None if isinstance(item, EventRead) else item.due_at
        return datetime.combine(due_at or self._today(), time.min, self.timezone)

    def set_countdown(self, item_id: int, in_countdown: bool) -> None:
        """Pins or unpins. A series goes whole, with occurrences changed on their own: otherwise
        the next one would take the place of the unpinned one."""
        item = self._get_item(item_id)
        series_id = item.series_id or item.id
        for one in repository.list_whole_series(self.session, self.user.id, series_id):
            category_pinned = one.category is not None and one.category.in_countdown
            one.in_countdown = own_choice(in_countdown, category_pinned)
        self.session.commit()

    def list_day_items(self) -> list[Item]:
        """Things without an hour, done or not (the Tasks tab)."""
        return repository.list_day_items(self.session, self.user.id)

    def search(self, text: str) -> list[Item | EventRead]:
        """Items with this text, the closest to now first. A series is found once."""
        items = repository.search_items(self.session, self.user.id, text)
        now = self.now()

        def distance(item: Item | EventRead) -> timedelta:
            if item.starts_at is not None:
                return abs(item.starts_at - now)
            if isinstance(item, EventRead) or item.due_at is None:
                return timedelta()  # a task without a day is always current
            return abs(datetime.combine(item.due_at, time.min, self.timezone) - now)

        return sorted(map(self._as_found, items), key=distance)[:MOST_FOUND]

    def _as_found(self, item: Item) -> Item | EventRead:
        """The same as in the calendar: a day of the series, and someone else's event as a guest."""
        series = series_of(item, self.timezone)
        nearest = None if series is None else series.nearest_to(self.now())
        shown = item if nearest is None else occurrence_read(item, nearest)
        return shown if item.owner_id == self.user.id else as_guest(shown, item.owner)

    def list_common_locations(self) -> list[str]:
        """Suggestions for the form. A repeating event is one row, so it counts once."""
        return most_common_locations(repository.list_locations(self.session, self.user.id))

    def create_item(self, data: ItemCreate) -> Item:
        item = self._add(data)
        self.session.commit()
        return item

    def import_ics(self, content: str, category_id: int | None) -> ImportResult:
        """Adds events and tasks from a calendar file. All or nothing: one commit at the end.

        `category_id` is for those that have no category of their own in the file.
        """
        self._check_category(category_id)
        try:
            # Postgres can't store the character \0 in a text
            file = read_ics(content.replace("\0", ""), self.timezone, self.now())
        except ValueError:
            raise NotACalendarFile() from None
        events, tasks = file.events, file.tasks

        known = repository.list_external_uids(self.session, self.user.id)
        # a dict keeps one event for each uid, also when the file repeats it
        new = {event.uid: event for event in events if event.uid not in known}
        new_tasks = {task.uid: task for task in tasks if task.uid not in known | new.keys()}
        changed = [change for event in new.values() for change in event.changes]
        names = [event.category for event in [*new.values(), *changed]]
        names += [task.category for task in new_tasks.values()]
        category_ids = self._categories_named(names)
        category_ids[None] = category_id

        items = {
            uid: self._imported_item(event, category_ids[event.category])
            for uid, event in new.items()
        }
        for uid, task in new_tasks.items():
            items[uid] = self._imported_task(task, category_ids[task.category])
        for uid, item in items.items():
            item.external_uid = uid
        repository.add_items(self.session, list(items.values()))

        changes = []
        for uid, event in new.items():
            for change in event.changes:
                item = self._imported_item(change, category_ids[change.category])
                item.series_id = items[uid].id
                changes.append(item)
        repository.add_items(self.session, changes)
        self.session.commit()
        already_there = len(events) + len(tasks) - len(items)
        return ImportResult(len(items), already_there, file.skipped, file.split)

    def _categories_named(self, names: list[str | None]) -> dict[str | None, int | None]:
        """Id for every name from the file. Categories that don't exist yet are created."""
        mine = repository.list_categories(self.session, self.user.id)
        ids = {category.name.lower(): category.id for category in mine}
        colors = get_args(PresetColor)
        result: dict[str | None, int | None] = {}
        for name in names:
            if name is None:
                continue
            if name.lower() not in ids:  # "Work" and "work" are the same category
                color = colors[len(ids) % len(colors)]  # % = after the last color, the first again
                category = Category(owner_id=self.user.id, name=name, color=color)
                repository.add_category(self.session, category)
                ids[name.lower()] = category.id
            result[name] = ids[name.lower()]
        return result

    def _imported_task(self, task: ImportedTask, category_id: int | None) -> Item:
        return Item(
            owner_id=self.user.id,
            type="task",
            title=task.title,
            notes=task.notes,
            due_at=task.due_at,
            completed_at=(task.completed_at or self.now()) if task.is_done else None,
            category_id=category_id,
        )

    def _imported_item(self, event: ImportedEvent, category_id: int | None) -> Item:
        return Item(
            owner_id=self.user.id,
            type="event",
            title=event.title,
            starts_at=event.starts_at,
            ends_at=event.ends_at,
            all_day=event.all_day,
            location=event.location,
            notes=event.notes,
            rrule=None if event.repeat is None else str(event.repeat),
            skipped_days=event.skipped_days,
            category_id=category_id,
        )

    def parse_quick_add(self, text: str) -> ItemCreate:
        """What would be created from this sentence. Saves nothing."""
        parsed = parse_quick_add(text, self.now(), self.timezone)
        # only filled fields: a task must not get starts_at, not even an empty one
        fields = {name: value for name, value in vars(parsed).items() if value is not None}
        categories = repository.list_categories(self.session, self.user.id)
        names = {category.id: category.name for category in categories}
        fields["category_id"] = find_category(parsed.title, names)
        return ITEM_CREATE.validate_python(fields)

    def update_item(self, item_id: int, data: ItemCreate) -> Item:
        """Replaces the whole item with what the form holds now, also its type."""
        item = self._get_item(item_id)
        self._replace(item, data)
        self.session.commit()
        return item

    def update_occurrence(self, item_id: int, day: date, data: ItemCreate, scope: Scope) -> Item:
        item, series, occurrence = self._get_occurrence(item_id, day)
        if scope == "this":
            if isinstance(data, EventCreate):
                data = data.model_copy(update={"repeat": None})  # one occurrence doesn't repeat
            changed = self._add(data, series=item)
            changed.series_id = item.id
            item.skipped_days = [*item.skipped_days, day]
        elif not series.has_occurrence_before(day):
            self._replace(item, data)  # nothing stays in the old series, so it isn't needed
            changed = item
        else:
            changed = self._add(data, series=item)
            changed.skipped_days = [skipped for skipped in item.skipped_days if skipped > day]
            for other in self._changed_since(item, occurrence):
                other.series_id = changed.id
            self._end_before(item, series.repeat, day)
        self.session.commit()
        return changed

    def delete_occurrence(self, item_id: int, day: date, scope: Scope) -> None:
        item, series, occurrence = self._get_occurrence(item_id, day)
        if scope == "this":
            item.skipped_days = [*item.skipped_days, day]
        else:
            for other in self._changed_since(item, occurrence):
                repository.delete_item(self.session, other)
            if series.has_occurrence_before(day):
                self._end_before(item, series.repeat, day)
            else:
                repository.delete_item(self.session, item)
        self.session.commit()

    def restore_occurrence(self, item_id: int, day: date) -> None:
        """Undo after deleting "only this event"."""
        item = self._get_item(item_id)
        item.skipped_days = [skipped for skipped in item.skipped_days if skipped != day]
        self.session.commit()

    def _add(self, data: ItemCreate, series: Item | None = None) -> Item:
        """`series`: the new item is cut out of it, so its guests don't have to answer again."""
        answers = {} if series is None else {one.user_id: one.status for one in series.guests}
        self._check(data, already_invited=set(answers))
        if isinstance(data, TaskCreate) and data.parent_id is not None:
            self._check_parent(data.parent_id)
        # ** passes the dict as arguments: Item(type="task", title="...", due_at=...)
        item = Item(owner_id=self.user.id, **item_fields(data))
        if series is not None:
            item.in_countdown = series.in_countdown
        self._set_guests(item, data, answers)
        return repository.add_item(self.session, item)

    def _set_guests(self, item: Item, data: ItemCreate, answers: dict[int, str]) -> None:
        """The item gets exactly the guests from `data`. Whoever is already there, stays."""
        guest_ids = data.guest_ids if isinstance(data, EventCreate) else []  # only events
        invited = {invitation.user_id: invitation for invitation in item.guests}
        item.guests = [
            invited.get(guest_id)
            or Invitation(user_id=guest_id, status=answers.get(guest_id, "waiting"))
            for guest_id in dict.fromkeys(guest_ids)  # each person once, in the same order
        ]

    def _replace(self, item: Item, data: ItemCreate) -> None:
        self._check(data, already_invited={invitation.user_id for invitation in item.guests})
        self._set_guests(item, data, answers={})
        fields = item_fields(data)
        item.type = fields["type"]
        item.title = fields["title"]
        item.category_id = fields["category_id"]
        item.notes = fields["notes"]
        # .get() gives None when the type doesn't have this field: an event changed into
        # a task loses its hours instead of keeping hidden ones
        item.starts_at = fields.get("starts_at")
        item.ends_at = fields.get("ends_at")
        item.all_day = fields.get("all_day", False)
        item.location = fields.get("location")
        item.due_at = fields.get("due_at")
        item.rrule = fields["rrule"]
        if item.rrule is None:
            item.skipped_days = []  # nothing to skip anymore
        if item.starts_at is not None:
            item.completed_at = None  # became an event, and events are never "done"
            item.parent_id = None  # nor steps
        if item.rrule is not None:
            item.steps = []  # which day would they belong to? They become ordinary tasks

    def _get_occurrence(self, item_id: int, day: date) -> tuple[Item, Series, Occurrence]:
        item = self._get_item(item_id)
        series = series_of(item, self.timezone)
        occurrence = None if series is None else series.occurrence_on(day)
        if series is None or occurrence is None:
            raise OccurrenceNotFound()
        return item, series, occurrence

    def _changed_since(self, item: Item, occurrence: Occurrence) -> list[Item]:
        return repository.list_changed_occurrences(
            self.session, self.user.id, item.id, since=occurrence.starts_at
        )

    def _end_before(self, item: Item, repeat: Repeat, day: date) -> None:
        # replace() = a copy of a dataclass with some fields changed
        item.rrule = str(replace(repeat, until=day - timedelta(days=1)))

    def set_completed(self, item_id: int, completed: bool) -> Item:
        item = self._get_item(item_id)
        if item.starts_at is not None:
            raise EventCannotBeCompleted()
        item.completed_at = self.now() if completed else None
        self.session.commit()
        return item

    def list_steps(self, item_id: int) -> list[Item]:
        self._get_item(item_id)
        return repository.list_steps(self.session, self.user.id, item_id)

    def set_parent(self, item_id: int, parent_id: int | None) -> Item:
        """Makes the task a step of another item, or an ordinary task again."""
        item = self._get_item(item_id)
        if parent_id is not None:
            self._check_parent(parent_id)
            if item.starts_at is not None or item.steps or parent_id == item_id:
                raise CannotBeStep()
        item.parent_id = parent_id
        self.session.commit()
        return item

    def _check_parent(self, parent_id: int) -> None:
        # One level is enough for a goal with steps, and it can never make a circle.
        # A repeating event has no steps: it wouldn't be clear which day they belong to.
        parent = self._get_item(parent_id)
        if parent.parent_id is not None or parent.rrule is not None:
            raise CannotBeStep()

    def suggest_steps(self, item_id: int, language: Language) -> list[SuggestedStep]:
        """How to get ready for an exam. Saves nothing."""
        item = self._get_item(item_id)
        starts_on = item.starts_at.astimezone(self.timezone).date() if item.starts_at else None
        day = starts_on or item.due_at
        if day is None or item.parent_id is not None or item.rrule is not None:
            return []
        category = None if item.category is None else item.category.name
        return suggest_steps(item.title, category, day, self._today(), language)

    def _today(self) -> date:
        return self.now().astimezone(self.timezone).date()

    def suggestion(self) -> Item | None:
        """One task without a day, so it isn't forgotten. After an answer: none until tomorrow."""
        today = self._today()
        if self.user.suggestion_answered_on == today:
            return None
        waiting = {
            item.id: item
            for item in repository.list_day_items(self.session, self.user.id)
            if item.due_at is None
            and item.completed_at is None
            and item.parent_id is None
            and (item.hidden_until is None or item.hidden_until <= today)
            and item.created_at.astimezone(self.timezone).date() < today  # not just added
        }
        chosen = pick_for_today(list(waiting), today)
        return None if chosen is None else waiting[chosen]

    def answer_suggestion(self, item_id: int, answer: SuggestionAnswer) -> None:
        item = self._get_item(item_id)
        today = self._today()
        if answer == "today":
            item.due_at = today
        elif answer == "later":
            item.hidden_until = today + ASK_AGAIN_AFTER
        else:
            repository.delete_item(self.session, item)
        self.user.suggestion_answered_on = today
        self.session.commit()

    def export(self) -> ExportRead:
        """Everything this person has in Orbit."""
        items = repository.list_all_items(self.session, self.user.id)
        categories = repository.list_categories(self.session, self.user.id)
        return ExportRead(
            username=self.user.username,
            exported_at=self.now(),
            categories=[CategoryRead.model_validate(category) for category in categories],
            items=[ExportedItem.model_validate(item) for item in items],
        )

    def delete_item(self, item_id: int) -> None:
        repository.delete_item(self.session, self._get_item(item_id))
        self.session.commit()

    def _get_item(self, item_id: int) -> Item:
        item = repository.get_item(self.session, self.user.id, item_id)
        if item is None:
            raise ItemNotFound()
        return item

    def _check(self, data: ItemCreate, already_invited: set[int]) -> None:
        """What the schema can't check by itself, because it needs the database or timezone."""
        self._check_category(data.category_id)
        if isinstance(data, EventCreate):
            for guest_id in set(data.guest_ids) - already_invited:
                if not self._shares_with(guest_id):
                    raise CannotInvite()
        if isinstance(data, EventCreate) and data.repeat is not None:
            first_day = data.starts_at.astimezone(self.timezone).date()
            if not data.repeat.allows_start_on(first_day):
                raise InvalidRepeat()

    def _check_category(self, category_id: int | None) -> None:
        if category_id is not None:
            if repository.get_category(self.session, self.user.id, category_id) is None:
                raise CategoryNotFound()

    def _shares_with(self, other_id: int) -> bool:
        """Does one of us see the other's calendar? The direction doesn't matter."""
        given = repository.find_share(self.session, self.user.id, other_id)
        received = repository.find_share(self.session, other_id, self.user.id)
        return given is not None or received is not None


# --- categories ---


class CategoryService:
    """Use cases for one person's categories."""

    def __init__(self, session: Session, user: User) -> None:
        self.session = session
        self.user = user

    def list_categories(self) -> list[Category]:
        return repository.list_categories(self.session, self.user.id)

    def suggest(self, title: str) -> list[Category]:
        """The best categories for an item with this title, the best one first."""
        categories = {one.id: one for one in self.list_categories()}
        names = {category.id: category.name for category in categories.values()}
        history = repository.list_category_uses(self.session, self.user.id)
        return [categories[one] for one in suggest_categories(title.strip(), names, history)]

    def create_category(self, data: CategoryWrite) -> Category:
        category = Category(owner_id=self.user.id, name=data.name, color=data.color)
        repository.add_category(self.session, category)
        self.session.commit()
        return category

    def update_category(self, category_id: int, data: CategoryWrite) -> Category:
        category = self._get_category(category_id)
        category.name = data.name
        category.color = data.color
        self.session.commit()
        return category

    def set_countdown(self, category_id: int, in_countdown: bool) -> None:
        """Pinning brings everything in it, also what was unpinned before."""
        self._get_category(category_id).in_countdown = in_countdown
        if in_countdown:
            repository.forget_unpinned(self.session, self.user.id, category_id)
        self.session.commit()

    def delete_category(self, category_id: int) -> None:
        """Its items stay — the database clears their category (SET NULL)."""
        repository.delete_category(self.session, self._get_category(category_id))
        self.session.commit()

    def _get_category(self, category_id: int) -> Category:
        category = repository.get_category(self.session, self.user.id, category_id)
        if category is None:
            raise CategoryNotFound()
        return category


# --- sharing ---


class ShareService:
    """Use cases for sharing calendars.

    `user` is always the person who is asking: sometimes the owner of a shared calendar,
    sometimes the one looking at it.
    """

    def __init__(self, session: Session, user: User, timezone: ZoneInfo) -> None:
        self.session = session
        self.user = user
        self.timezone = timezone

    def list_given(self) -> list[CalendarShare]:
        return repository.list_shares_given(self.session, self.user.id)

    def list_received(self) -> list[CalendarShare]:
        return repository.list_shares_received(self.session, self.user.id)

    def share_with(self, username: str) -> CalendarShare:
        viewer = repository.get_user_by_username(self.session, username)
        if viewer is None:
            raise UserNotFound()
        if viewer.id == self.user.id:
            raise CannotShareWithYourself()
        if repository.find_share(self.session, self.user.id, viewer.id) is not None:
            raise AlreadyShared()
        share = repository.add_share(self.session, self.user.id, viewer.id)
        self.session.commit()
        return share

    def delete_share(self, share_id: int) -> None:
        """The owner takes the access back, or the viewer doesn't want it anymore."""
        share = repository.get_share(self.session, share_id)
        if share is None or self.user.id not in (share.owner_id, share.viewer_id):
            raise ShareNotFound()
        repository.delete_share(self.session, share)
        self.session.commit()

    def list_events(
        self, owner_id: int, first_day: date, last_day: date
    ) -> list[Item | EventRead]:
        """Events from someone else's calendar."""
        self._check_access(owner_id)
        if last_day < first_day:
            raise InvalidDayRange()
        slot = slot_for_days(first_day, last_day, self.timezone)
        events = repository.list_shared_events(self.session, owner_id, slot)
        series = repository.list_series(self.session, owner_id, before=slot.end)
        return [*events, *occurrences_of(series, slot, self.timezone)]

    def _check_access(self, owner_id: int) -> None:
        if repository.find_share(self.session, owner_id, self.user.id) is None:
            raise ShareNotFound()


# --- invitations ---


class InvitationService:
    """What a guest can do: see invitations and answer them. Inviting is a part of saving
    an event, so it lives in ItemService."""

    def __init__(self, session: Session, user: User) -> None:
        self.session = session
        self.user = user  # the guest

    def list_waiting(self) -> list[EventRead]:
        events = repository.list_events_waiting_for(self.session, self.user.id)
        return [as_guest(event, event.owner) for event in events]

    def accept(self, item_id: int) -> None:
        self._answer(item_id, "accepted")

    def decline(self, item_id: int) -> None:
        """Also after accepting: the guest changed their mind and leaves."""
        self._answer(item_id, "declined")

    def _answer(self, item_id: int, status: InvitationStatus) -> None:
        # Several when it's a series with some occurrences changed on their own:
        # one answer is for all of them
        invitations = repository.list_invitations(self.session, self.user.id, item_id)
        if not invitations:
            raise InvitationNotFound()
        for invitation in invitations:
            invitation.status = status
        self.session.commit()


# --- link for calendar apps ---

FEED_PAST = timedelta(days=90)
FEED_FUTURE = timedelta(days=365)


def ics_entry(item: Item | EventRead, timezone: ZoneInfo) -> IcsEntry | None:
    """An item as a line of the file. None = it has no date, or it's a finished task."""
    if item.starts_at is not None:
        # days of one series share the id, so the day makes them different
        day = "" if item.occurrence_day is None else f"-{item.occurrence_day}"
        uid = f"{item.id}{day}@orbit"
        if item.all_day:  # a plain date in the file means "all day"
            day_only = item.starts_at.astimezone(timezone).date()
            end_day = None if item.ends_at is None else item.ends_at.astimezone(timezone).date()
            return IcsEntry(uid, item.title, day_only, end_day, item.location, item.notes)
        return IcsEntry(
            uid, item.title, item.starts_at, item.ends_at, item.location, item.notes
        )
    if isinstance(item, EventRead) or item.due_at is None or item.completed_at is not None:
        return None
    return IcsEntry(f"{item.id}@orbit", item.title, item.due_at, notes=item.notes)


class FeedService:
    """The calendar as a file behind a secret link. A calendar app can't log in with
    a cookie, so whoever knows the link can read (and only read) the calendar."""

    def __init__(self, session: Session, timezone: ZoneInfo, now: Callable[[], datetime]) -> None:
        self.session = session
        self.timezone = timezone
        self.now = now

    def renew(self, user: User) -> str:
        """A new link. The old one stops working at once."""
        user.feed_token = secrets.token_urlsafe(32)
        self.session.commit()
        return user.feed_token

    def turn_off(self, user: User) -> None:
        user.feed_token = None
        self.session.commit()

    def file_for(self, token: str) -> str:
        user = repository.get_user_by_feed_token(self.session, token)
        if user is None:
            raise FeedNotFound()
        today = self.now().astimezone(self.timezone).date()
        # Exactly what this person's calendar shows, with repeating events already worked out
        items = ItemService(self.session, user, self.timezone, self.now).list_items_between(
            today - FEED_PAST, today + FEED_FUTURE
        )
        entries = [
            entry for item in items if (entry := ics_entry(item, self.timezone)) is not None
        ]
        return to_ics(entries, self.now())


# --- notifications ---

LATEST = timedelta(hours=1)  # after a longer break (computer off) older reminders are dropped
TEST_TEXT: dict[Language, str] = {"en": "Notifications work.", "pl": "Powiadomienia działają."}

# How to send: a device, a message and our keys -> False when the device is gone (push.send_push)
SendPush = Callable[[PushDevice, str, PushKeys], bool]


class NotificationService:
    """Settings of one person, and sending something to all their devices."""

    def __init__(self, session: Session, user: User, send: SendPush) -> None:
        self.session = session
        self.user = user
        self.send = send

    def keys(self) -> PushKeys:
        """Our keys. Made on first use, so there is nothing to set up on the server."""
        keys = repository.get_push_keys(self.session)
        if keys is None:
            keys = repository.add_push_keys(self.session, new_keys())
            self.session.commit()
        return keys

    def set_reminder_minutes(self, minutes: int | None) -> None:
        self.user.reminder_minutes = minutes
        self.session.commit()

    def save_device(self, data: PushDeviceWrite) -> None:
        """Adds this browser, or updates it: another person or another language."""
        device = repository.get_push_device(self.session, data.endpoint)
        if device is None:
            device = PushDevice(user_id=self.user.id, **data.model_dump())
            repository.add_push_device(self.session, device)
        else:
            device.user_id = self.user.id
            device.p256dh, device.auth = data.p256dh, data.auth
            device.language = data.language
        self.session.commit()

    def send_test(self) -> None:
        self.notify("Orbit", lambda language: TEST_TEXT[language])

    def notify(self, title: str, text_in: Callable[[Language], str]) -> None:
        """Every device gets the text in its own language."""
        for device in repository.list_push_devices(self.session, self.user.id):
            language: Language = "pl" if device.language == "pl" else "en"
            message = json.dumps({"title": title, "body": text_in(language)})
            if not self.send(device, message, self.keys()):
                repository.delete_push_device(self.session, device)
                self.session.commit()


class ReminderService:
    """Finds what everyone should be reminded about now. The worker calls it all the time."""

    def __init__(
        self,
        session: Session,
        timezone: ZoneInfo,
        now: Callable[[], datetime],
        send: SendPush,
    ) -> None:
        self.session = session
        self.timezone = timezone
        self.now = now
        self.send = send

    def send_due(self) -> None:
        now = self.now()
        for user in repository.list_users_with_devices(self.session):
            since = max(user.reminded_until or now, now - LATEST)
            # Saved before sending: after a crash one reminder may be missing, which is better
            # than the same one coming again and again
            user.reminded_until = now
            self.session.commit()
            if since < now:
                self._remind(user, TimeSlot(since, now))

    def _remind(self, user: User, slot: TimeSlot) -> None:
        """Sends the reminders whose moment is in the slot."""
        today = slot.end.astimezone(self.timezone).date()
        items = ItemService(self.session, user, self.timezone, self.now).list_items_between(
            # the earliest reminder: a day before, moved back to 22:00 of the evening before that
            today,
            today + timedelta(days=2),
        )
        notifications = NotificationService(self.session, user, self.send)
        for item in items:
            if any(moment in slot for moment in self._moments(item, user.reminder_minutes)):
                notifications.notify(item.title, partial(self._text, item, today))

    def _moments(self, item: Item | EventRead, minutes: int | None) -> list[datetime]:
        """When to remind about this item."""
        if item.starts_at is None:
            if isinstance(item, EventRead) or item.due_at is None or item.completed_at is not None:
                return []
            return day_reminders(item.due_at, self.timezone)
        if item.all_day:
            return day_reminders(item.starts_at.astimezone(self.timezone).date(), self.timezone)
        if minutes is None or item.starts_at <= self.now():
            return []
        return [event_reminder(item.starts_at, minutes, self.timezone)]

    def _text(self, item: Item | EventRead, today: date, language: Language) -> str:
        if item.starts_at is None:
            # only a task with a day gets here (see _moments)
            due_at = None if isinstance(item, EventRead) else item.due_at
            return reminder_text(due_at or today, None, None, today, language)
        local = item.starts_at.astimezone(self.timezone)
        hour = None if item.all_day else local.time()
        return reminder_text(local.date(), hour, item.location, today, language)


# --- login ---

SESSION_LIFETIME = timedelta(days=30)
password_hasher = PasswordHasher()  # argon2: slow on purpose, so guessing passwords is slow too


def hash_token(token: str) -> str:
    """sha256 of the session token. Fast is fine here: the token is long and random."""
    return hashlib.sha256(token.encode()).hexdigest()


class AuthService:
    """Logging in and out, and checking who is logged in.

    `now` is a function returning the current time — in tests we pass a fake clock.
    """

    def __init__(
        self, session: Session, limiter: LoginLimiter, now: Callable[[], datetime]
    ) -> None:
        self.session = session
        self.limiter = limiter
        self.now = now

    def set_user(self, username: str, password: str) -> User:
        """Creates the user, or changes the password if the user already exists."""
        password_hash = password_hasher.hash(password)
        user = repository.get_user_by_username(self.session, username)
        if user is None:
            user = repository.add_user(self.session, username, password_hash)
        else:
            user.password_hash = password_hash
        self.session.commit()
        return user

    def login(self, username: str, password: str) -> str:
        """Checks the password and starts a session. Returns the token for the cookie."""
        now = self.now()
        if self.limiter.is_blocked(now):
            raise TooManyAttempts()

        user = repository.get_user_by_username(self.session, username)
        if user is None or not password_matches(user.password_hash, password):
            self.limiter.record_failure(now)
            raise InvalidCredentials()  # same error for both: don't reveal which part was wrong

        self.limiter.reset()
        token = secrets.token_urlsafe(32)  # 32 random bytes — impossible to guess
        repository.add_user_session(
            self.session, user.id, hash_token(token), expires_at=now + SESSION_LIFETIME
        )
        self.session.commit()
        return token

    def logout(self, token: str) -> None:
        repository.delete_user_session(self.session, hash_token(token))
        self.session.commit()

    def user_for_token(self, token: str | None) -> User:
        """Who sent this cookie? Raises NotAuthenticated if nobody (or the session expired)."""
        if token is None:
            raise NotAuthenticated()
        user = repository.get_user_by_token(self.session, hash_token(token), self.now())
        if user is None:
            raise NotAuthenticated()
        return user

    def user_for_agent_key(self, key: str, needed: Permission | None) -> User:
        """Whose agent is it, and may it do this? `needed` = None: no agent may."""
        agent_key = repository.find_agent_key(self.session, hash_token(key))
        if agent_key is None:
            raise WrongAgentKey()
        if needed not in agent_key.permissions:
            raise NotForAgents()
        agent_key.last_used_at = self.now()
        self.session.commit()
        user = repository.get_user(self.session, agent_key.owner_id)
        if user is None:
            raise WrongAgentKey()
        return user


class AgentKeyService:
    """One person's keys for AI agents. Each agent gets its own, so one can be cut off alone."""

    def __init__(self, session: Session, user: User) -> None:
        self.session = session
        self.user = user

    def list_keys(self) -> list[AgentKey]:
        return repository.list_agent_keys(self.session, self.user.id)

    def create(self, data: AgentKeyWrite) -> str:
        """Returns the key. Later nobody can read it, we keep only its hash."""
        key = secrets.token_urlsafe(32)
        self.session.add(
            AgentKey(
                owner_id=self.user.id,
                name=data.name,
                key_hash=hash_token(key),
                permissions=data.permissions,
            )
        )
        self.session.commit()
        return key

    def update(self, key_id: int, data: AgentKeyWrite) -> AgentKey:
        """Another name or permissions; the agent keeps using the same key."""
        agent_key = self._get_key(key_id)
        agent_key.name = data.name
        agent_key.permissions = list(data.permissions)
        self.session.commit()
        return agent_key

    def delete(self, key_id: int) -> None:
        self.session.delete(self._get_key(key_id))
        self.session.commit()

    def _get_key(self, key_id: int) -> AgentKey:
        agent_key = repository.get_agent_key(self.session, self.user.id, key_id)
        if agent_key is None:
            raise AgentKeyNotFound()
        return agent_key


def password_matches(password_hash: str, password: str) -> bool:
    try:
        return password_hasher.verify(password_hash, password)
    except VerifyMismatchError:  # argon2 signals "wrong password" with an exception
        return False
