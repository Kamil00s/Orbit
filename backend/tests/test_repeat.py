"""Repeating events: the pure logic, without a database."""

from datetime import UTC, date, datetime, time, timedelta
from typing import Any
from zoneinfo import ZoneInfo

import pytest

from app.domain import Repeat, Series, parse_repeat, slot_for_days

WARSAW = ZoneInfo("Europe/Warsaw")
EVERY_WEDNESDAY = Repeat("weekly", weekdays=(2,))
FIRST = datetime(2026, 11, 25, 10, 0, tzinfo=WARSAW)  # a Wednesday


def series(repeat: Repeat = EVERY_WEDNESDAY, **changes: Any) -> Series:
    fields = {"starts_at": FIRST, "ends_at": None, "skipped_days": [], "timezone": WARSAW}
    return Series(repeat=repeat, **{**fields, **changes})


def days(series: Series, first_day: date, last_day: date) -> list[date]:
    slot = slot_for_days(first_day, last_day, WARSAW)
    return [occurrence.day for occurrence in series.occurrences_in(slot)]


@pytest.mark.parametrize(
    ("repeat", "rrule"),
    [
        (Repeat("daily"), "FREQ=DAILY;INTERVAL=1"),
        (Repeat("weekly", 2, (0, 4)), "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,FR"),
        (Repeat("monthly"), "FREQ=MONTHLY;INTERVAL=1"),
        (
            Repeat("yearly", until=date(2030, 1, 31)),
            "FREQ=YEARLY;INTERVAL=1;UNTIL=20300131T235959",
        ),
    ],
)
def test_rule_becomes_text_and_back(repeat: Repeat, rrule: str) -> None:
    assert str(repeat) == rrule
    assert parse_repeat(rrule) == repeat


@pytest.mark.parametrize(
    "fields",
    [
        {"frequency": "daily", "interval": 0},
        {"frequency": "daily", "interval": 100},
        {"frequency": "weekly"},  # on which days?
        {"frequency": "weekly", "weekdays": (7,)},
        {"frequency": "monthly", "weekdays": (1,)},
    ],
)
def test_wrong_rule_cannot_exist(fields: dict[str, Any]) -> None:
    with pytest.raises(ValueError):
        Repeat(**fields)


def test_start_must_fit_the_rule() -> None:
    until_november = Repeat("daily", until=date(2026, 11, 30))

    assert EVERY_WEDNESDAY.allows_start_on(date(2026, 11, 25))
    assert not EVERY_WEDNESDAY.allows_start_on(date(2026, 11, 26))
    assert until_november.allows_start_on(date(2026, 11, 30))  # the last day is included
    assert not until_november.allows_start_on(date(2026, 12, 1))


def test_weekly_happens_once_a_week_and_never_before_it_began() -> None:
    assert days(series(), date(2026, 11, 1), date(2026, 12, 9)) == [
        date(2026, 11, 25),
        date(2026, 12, 2),
        date(2026, 12, 9),
    ]


def test_range_without_occurrences_is_empty() -> None:
    assert days(series(), date(2026, 11, 26), date(2026, 12, 1)) == []


def test_every_second_week_and_several_weekdays() -> None:
    repeat = Repeat("weekly", interval=2, weekdays=(2, 4))  # Wednesday and Friday

    assert days(series(repeat), date(2026, 11, 23), date(2026, 12, 13)) == [
        date(2026, 11, 25),
        date(2026, 11, 27),
        date(2026, 12, 9),
        date(2026, 12, 11),
    ]


def test_last_day_is_included_and_skipped_days_are_not() -> None:
    repeat = Repeat("weekly", weekdays=(2,), until=date(2026, 12, 9))

    found = days(
        series(repeat, skipped_days=[date(2026, 12, 2)]), date(2026, 11, 1), date(2027, 1, 31)
    )

    assert found == [date(2026, 11, 25), date(2026, 12, 9)]


def test_monthly_on_the_31st_happens_only_in_long_months() -> None:
    long_month = series(Repeat("monthly"), starts_at=datetime(2027, 1, 31, 10, tzinfo=WARSAW))

    assert days(long_month, date(2027, 1, 1), date(2027, 5, 31)) == [
        date(2027, 1, 31),
        date(2027, 3, 31),
        date(2027, 5, 31),
    ]


@pytest.mark.parametrize(
    ("first_day", "clock_change"),
    [(date(2026, 3, 25), date(2026, 3, 29)), (date(2026, 10, 21), date(2026, 10, 25))],
)
def test_hour_stays_the_same_after_the_clock_change(first_day: date, clock_change: date) -> None:
    start = datetime(first_day.year, first_day.month, first_day.day, 10, tzinfo=WARSAW)
    end = start.replace(hour=11, minute=30)
    weekly = series(starts_at=start.astimezone(UTC), ends_at=end.astimezone(UTC))

    before, after = weekly.occurrences_in(slot_for_days(first_day, date(2026, 11, 3), WARSAW))[:2]

    assert before.day < clock_change < after.day
    assert before.starts_at.hour != after.starts_at.hour  # different in UTC...
    for occurrence in (before, after):  # ...because it is the same on the wall
        assert occurrence.ends_at is not None
        assert f"{occurrence.starts_at.astimezone(WARSAW):%H:%M}" == "10:00"
        assert f"{occurrence.ends_at.astimezone(WARSAW):%H:%M}" == "11:30"


def test_hour_that_does_not_exist_still_gives_a_correct_event() -> None:
    # every day 2:30–3:15; on 29 March 2026 clocks jump from 2:00 to 3:00
    nightly = series(
        Repeat("daily"),
        starts_at=datetime(2026, 3, 27, 2, 30, tzinfo=WARSAW),
        ends_at=datetime(2026, 3, 27, 3, 15, tzinfo=WARSAW),
    )

    occurrence = nightly.occurrence_on(date(2026, 3, 29))

    assert occurrence is not None and occurrence.ends_at is not None
    assert occurrence.starts_at < occurrence.ends_at


def test_event_over_midnight_is_visible_on_the_second_day_too() -> None:
    night = series(ends_at=datetime(2026, 11, 26, 2, 0, tzinfo=WARSAW))

    thursday = date(2026, 12, 3)
    assert days(night, thursday, thursday) == [date(2026, 12, 2)]  # named after its first day
    assert days(night, date(2026, 12, 4), date(2026, 12, 4)) == []


def test_event_until_midnight_is_not_on_the_next_day() -> None:
    evening = series(ends_at=datetime(2026, 11, 26, 0, 0, tzinfo=WARSAW))

    assert days(evening, date(2026, 11, 26), date(2026, 11, 26)) == []


@pytest.mark.parametrize("saturday", [date(2026, 10, 24), date(2027, 3, 27)])
def test_whole_days_stay_whole_when_the_clock_changes_between_them(saturday: date) -> None:
    weekend = series(
        Repeat("weekly", weekdays=(5,)),
        starts_at=datetime(2026, 9, 5, 0, 0, tzinfo=WARSAW),
        ends_at=datetime(2026, 9, 7, 0, 0, tzinfo=WARSAW),
        all_day=True,
    )
    sunday, monday = saturday + timedelta(days=1), saturday + timedelta(days=2)

    occurrence = weekend.occurrence_on(saturday)

    assert occurrence is not None
    assert occurrence.ends_at == datetime.combine(monday, time.min, WARSAW)
    assert days(weekend, sunday, sunday) == [saturday]
    assert days(weekend, monday, monday) == []


def test_day_is_local_also_when_utc_still_has_the_day_before() -> None:
    after_midnight = series(
        Repeat("daily"), starts_at=datetime(2026, 11, 24, 23, 30, tzinfo=UTC)  # 00:30 on the 25th
    )

    assert days(after_midnight, date(2026, 11, 24), date(2026, 11, 25)) == [date(2026, 11, 25)]


def test_finding_one_occurrence() -> None:
    weekly = series(skipped_days=[date(2026, 12, 2)])

    found = weekly.occurrence_on(date(2026, 12, 9))

    assert found is not None
    assert found.starts_at == datetime(2026, 12, 9, 10, 0, tzinfo=WARSAW)
    assert weekly.occurrence_on(date(2026, 12, 10)) is None  # a Thursday
    assert weekly.occurrence_on(date(2026, 12, 2)) is None  # skipped


def test_is_there_anything_before() -> None:
    assert not series().has_occurrence_before(date(2026, 11, 25))
    assert series().has_occurrence_before(date(2026, 12, 2))
    first_skipped = series(skipped_days=[date(2026, 11, 25)])
    assert not first_skipped.has_occurrence_before(date(2026, 12, 2))
