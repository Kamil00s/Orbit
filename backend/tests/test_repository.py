from datetime import UTC, date, datetime, timedelta

from sqlalchemy.orm import Session

from app import repository
from app.domain import TimeSlot
from app.models import Item

MONDAY = date(2026, 11, 23)
SUNDAY = date(2026, 11, 29)
WEEK = TimeSlot(datetime(2026, 11, 22, 23, tzinfo=UTC), datetime(2026, 11, 29, 23, tzinfo=UTC))


def add_event(session: Session, starts_at: datetime, ends_at: datetime | None = None) -> Item:
    item = Item(type="event", title="x", starts_at=starts_at, ends_at=ends_at)
    return repository.add_item(session, item)


def items_in_week(session: Session) -> list[Item]:
    return repository.list_items_between(session, WEEK, MONDAY, SUNDAY)


def test_add_item_gets_id_and_utc_created_at(session: Session) -> None:
    item = repository.add_item(session, Item(title="Odnowić legitymację", type="task"))

    assert item.id is not None
    # timezone-aware and in UTC (CLAUDE.md, rule 5)
    assert item.created_at.utcoffset() == timedelta(0)


def test_add_item_is_not_saved_without_commit(session: Session) -> None:
    repository.add_item(session, Item(title="szkic", type="note"))
    session.rollback()  # the service never committed -> the change disappears

    assert repository.list_undated_items(session) == []


def test_empty_calendar(session: Session) -> None:
    assert items_in_week(session) == []
    assert repository.list_undated_items(session) == []


def test_event_at_the_start_of_the_week_is_in_and_at_the_end_is_out(session: Session) -> None:
    first = add_event(session, WEEK.start)
    add_event(session, WEEK.end)  # this is already next Monday

    assert items_in_week(session) == [first]


def test_event_over_the_week_boundary_is_in(session: Session) -> None:
    hour = timedelta(hours=1)
    party = add_event(session, WEEK.start - hour, WEEK.start + hour)

    assert items_in_week(session) == [party]


def test_event_that_ended_before_the_week_is_out(session: Session) -> None:
    hour = timedelta(hours=1)
    add_event(session, WEEK.start - hour, WEEK.start)  # ends exactly when the week starts
    add_event(session, WEEK.start - hour)  # no end at all

    assert items_in_week(session) == []


def test_due_day_is_matched_including_both_ends(session: Session) -> None:
    for day in (MONDAY - timedelta(days=1), MONDAY, SUNDAY, SUNDAY + timedelta(days=1)):
        repository.add_item(session, Item(type="task", title="x", due_at=day))

    assert [item.due_at for item in items_in_week(session)] == [MONDAY, SUNDAY]


def test_undated_items_are_only_those_without_any_date(session: Session) -> None:
    undated = repository.add_item(session, Item(type="task", title="kiedyś"))
    repository.add_item(session, Item(type="task", title="do piątku", due_at=MONDAY))
    add_event(session, WEEK.start)

    assert repository.list_undated_items(session) == [undated]
    assert undated not in items_in_week(session)
