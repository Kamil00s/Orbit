from datetime import UTC, date, datetime, timedelta
from zoneinfo import ZoneInfo

import pytest

from app.domain import LoginLimiter, TimeSlot, slot_for_days

NOON = datetime(2026, 11, 17, 12, 0, tzinfo=UTC)
WARSAW = ZoneInfo("Europe/Warsaw")

# --- TimeSlot ---


def test_slot_contains_start_but_not_end() -> None:
    slot = TimeSlot(NOON, NOON + timedelta(hours=1))

    assert NOON in slot
    assert NOON + timedelta(minutes=59) in slot
    assert NOON + timedelta(hours=1) not in slot


@pytest.mark.parametrize("length", [timedelta(0), timedelta(hours=-1)])
def test_slot_must_end_after_start(length: timedelta) -> None:
    with pytest.raises(ValueError):
        TimeSlot(NOON, NOON + length)


def test_slot_is_readable_as_text() -> None:
    assert str(TimeSlot(NOON, NOON + timedelta(minutes=90))) == "12:00–13:30"


# --- slot_for_days ---


def test_one_day_is_from_local_midnight_to_local_midnight() -> None:
    day = date(2026, 11, 24)

    slot = slot_for_days(day, day, WARSAW)

    # Poland in winter is UTC+1, so local midnight is 23:00 UTC the day before
    assert slot.start == datetime(2026, 11, 23, 23, 0, tzinfo=UTC)
    assert slot.end == datetime(2026, 11, 24, 23, 0, tzinfo=UTC)


@pytest.mark.parametrize(
    ("day", "hours"),
    [
        (date(2026, 3, 29), 23),  # clocks go forward: one hour is missing
        (date(2026, 10, 25), 25),  # clocks go back: one hour happens twice
    ],
)
def test_day_of_clock_change_has_other_length(day: date, hours: int) -> None:
    slot = slot_for_days(day, day, WARSAW)

    assert slot.end - slot.start == timedelta(hours=hours)


def test_week_with_clock_change_starts_and_ends_at_local_midnight() -> None:
    slot = slot_for_days(date(2026, 10, 19), date(2026, 10, 25), WARSAW)

    assert slot.start.astimezone(WARSAW).hour == 0
    assert slot.end.astimezone(WARSAW).hour == 0
    assert slot.end - slot.start == timedelta(days=7, hours=1)


def test_last_day_before_first_is_an_error() -> None:
    with pytest.raises(ValueError):
        slot_for_days(date(2026, 11, 24), date(2026, 11, 22), WARSAW)


# --- LoginLimiter ---


def test_not_blocked_without_failures() -> None:
    assert not LoginLimiter().is_blocked(NOON)


def test_blocked_after_max_failures() -> None:
    limiter = LoginLimiter(max_failures=3)
    for minute in range(3):
        limiter.record_failure(NOON + timedelta(minutes=minute))

    assert limiter.is_blocked(NOON + timedelta(minutes=3))


def test_not_blocked_below_max_failures() -> None:
    limiter = LoginLimiter(max_failures=3)
    limiter.record_failure(NOON)
    limiter.record_failure(NOON)

    assert not limiter.is_blocked(NOON)


def test_unblocked_when_failures_get_old() -> None:
    limiter = LoginLimiter(max_failures=2, window=timedelta(minutes=15))
    limiter.record_failure(NOON)
    limiter.record_failure(NOON)

    assert limiter.is_blocked(NOON + timedelta(minutes=14))
    assert not limiter.is_blocked(NOON + timedelta(minutes=15))


def test_reset_clears_failures() -> None:
    limiter = LoginLimiter(max_failures=1)
    limiter.record_failure(NOON)
    limiter.reset()

    assert not limiter.is_blocked(NOON)


def test_works_across_midnight() -> None:
    limiter = LoginLimiter(max_failures=1, window=timedelta(minutes=15))
    just_before_midnight = datetime(2026, 11, 17, 23, 55, tzinfo=UTC)
    limiter.record_failure(just_before_midnight)

    assert limiter.is_blocked(just_before_midnight + timedelta(minutes=10))
    assert not limiter.is_blocked(just_before_midnight + timedelta(minutes=20))


def test_works_across_dst_change() -> None:
    # 2026-10-25 01:00 UTC: Poland goes from 03:00 summer time back to 02:00 winter time.
    # The limiter compares moments in UTC, so the local clock jumping back doesn't matter.
    limiter = LoginLimiter(max_failures=1, window=timedelta(minutes=15))
    before_change = datetime(2026, 10, 25, 0, 55, tzinfo=UTC)
    limiter.record_failure(before_change)

    assert limiter.is_blocked(before_change + timedelta(minutes=10))
    assert not limiter.is_blocked(before_change + timedelta(minutes=16))
