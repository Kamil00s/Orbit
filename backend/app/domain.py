"""Pure logic: no database, no network, current time comes in as an argument."""

from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from zoneinfo import ZoneInfo


@dataclass(frozen=True, order=True)
class TimeSlot:
    """A piece of time from `start` (included) to `end` (not included)."""

    start: datetime
    end: datetime

    def __post_init__(self) -> None:  # runs right after creation, so a wrong slot can't exist
        if self.end <= self.start:
            raise ValueError("the end must be after the start")

    def __contains__(self, moment: datetime) -> bool:  # lets us write: moment in slot
        return self.start <= moment < self.end

    def __str__(self) -> str:
        return f"{self.start:%H:%M}–{self.end:%H:%M}"


def slot_for_days(first_day: date, last_day: date, timezone: ZoneInfo) -> TimeSlot:
    """Whole days (both included) as one slot: midnight to midnight in the user's timezone.

    Not `start + 7 * 24h`: in the week of a clock change the days add up to 167 or 169 hours.
    We add days to the calendar date and only then ask what moment that midnight is, in UTC.
    """
    day_after = last_day + timedelta(days=1)
    return TimeSlot(
        start=datetime.combine(first_day, time.min, tzinfo=timezone).astimezone(UTC),
        end=datetime.combine(day_after, time.min, tzinfo=timezone).astimezone(UTC),
    )


class LoginLimiter:
    """Blocks logging in after too many wrong passwords in a short time.

    Remembers when the recent failures happened. Only a few people use one Orbit, so the limit
    is common: after 5 wrong passwords in 15 minutes nobody can log in until the oldest
    failure is 15 minutes old. Kept in memory — a server restart clears it, which is fine.
    """

    def __init__(self, max_failures: int = 5, window: timedelta = timedelta(minutes=15)) -> None:
        self.max_failures = max_failures
        self.window = window
        self.failures: list[datetime] = []

    def is_blocked(self, now: datetime) -> bool:
        return len(self._recent(now)) >= self.max_failures

    def record_failure(self, now: datetime) -> None:
        self.failures = self._recent(now) + [now]  # forget old ones so the list stays short

    def reset(self) -> None:
        self.failures = []

    def _recent(self, now: datetime) -> list[datetime]:
        return [moment for moment in self.failures if now - moment < self.window]
