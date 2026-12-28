"""Pure logic: no database, no network, current time comes in as an argument."""

import re
from collections import Counter
from dataclasses import dataclass, field, replace
from datetime import UTC, date, datetime, time, timedelta
from typing import Literal, get_args
from zoneinfo import ZoneInfo

from dateutil.rrule import rrulestr
from icalendar import Calendar, Event, Todo, vRecur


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


# --- repeating events ---

Frequency = Literal["daily", "weekly", "monthly", "yearly"]
FREQUENCIES: tuple[Frequency, ...] = get_args(Frequency)  # the same words as a normal tuple
WEEKDAY_CODES = ("MO", "TU", "WE", "TH", "FR", "SA", "SU")  # as RRULE calls them


@dataclass(frozen=True)
class Repeat:
    """How an event repeats: "every 2 weeks on Monday and Wednesday, until 31 January"."""

    frequency: Frequency
    interval: int = 1  # 2 = every second day / week / month / year
    weekdays: tuple[int, ...] = ()  # 0 = Monday; only for weekly
    until: date | None = None  # the last day, included; empty = forever

    def __post_init__(self) -> None:
        if not 1 <= self.interval <= 99:
            raise ValueError("the interval must be between 1 and 99")
        if (self.frequency == "weekly") != (len(self.weekdays) > 0):
            raise ValueError("weekly needs weekdays, other frequencies can't have them")
        if any(weekday not in range(7) for weekday in self.weekdays):
            raise ValueError("weekdays are numbers from 0 (Monday) to 6 (Sunday)")

    def __str__(self) -> str:
        """As an RRULE, the standard text that calendars use. This is what the database keeps."""
        parts = [f"FREQ={self.frequency.upper()}", f"INTERVAL={self.interval}"]
        if self.weekdays:
            parts.append("BYDAY=" + ",".join(WEEKDAY_CODES[day] for day in self.weekdays))
        if self.until is not None:
            parts.append(f"UNTIL={self.until:%Y%m%d}T235959")
        return ";".join(parts)

    def allows_start_on(self, day: date) -> bool:
        """The first occurrence must fit the rule, otherwise it would never be shown."""
        fits_weekday = not self.weekdays or day.weekday() in self.weekdays
        return fits_weekday and (self.until is None or day <= self.until)


def parse_repeat(rrule: str) -> Repeat:
    """The opposite of str(repeat). Reads only texts made by Repeat, not any RRULE."""
    parts = dict(part.split("=") for part in rrule.split(";"))  # {"FREQ": "WEEKLY", ...}
    [frequency] = [name for name in FREQUENCIES if name.upper() == parts["FREQ"]]
    codes = parts["BYDAY"].split(",") if "BYDAY" in parts else []
    until = parts.get("UNTIL")
    return Repeat(
        frequency=frequency,
        interval=int(parts["INTERVAL"]),
        weekdays=tuple(WEEKDAY_CODES.index(code) for code in codes),
        until=datetime.strptime(until[:8], "%Y%m%d").date() if until else None,
    )


@dataclass(frozen=True)
class Occurrence:
    """One time when a repeating event happens. `day` is its name: at most one a day exists."""

    day: date
    starts_at: datetime
    ends_at: datetime | None

    def overlaps(self, slot: TimeSlot) -> bool:
        if self.starts_at in slot:
            return True
        # started earlier, still lasts
        return (
            self.ends_at is not None and self.starts_at < slot.start and self.ends_at > slot.start
        )


@dataclass(frozen=True)
class Series:
    """A repeating event. Its occurrences are never saved: we work them out when asked."""

    starts_at: datetime  # the first occurrence
    ends_at: datetime | None
    repeat: Repeat
    skipped_days: list[date]  # occurrences that were deleted or changed on their own
    timezone: ZoneInfo

    def occurrences_in(self, slot: TimeSlot) -> list[Occurrence]:
        """Occurrences that overlap with the slot, also those that started before it."""
        duration = self.ends_at - self.starts_at if self.ends_at is not None else timedelta()
        first_day = (slot.start - duration).astimezone(self.timezone).date()
        last_day = slot.end.astimezone(self.timezone).date()
        return [
            occurrence
            for occurrence in self._between(first_day, last_day)
            if occurrence.overlaps(slot)
        ]

    def occurrence_on(self, day: date) -> Occurrence | None:
        found = self._between(day, day)
        return found[0] if found else None

    def has_occurrence_before(self, day: date) -> bool:
        first_day = self.starts_at.astimezone(self.timezone).date()
        return len(self._between(first_day, day - timedelta(days=1))) > 0

    def _between(self, first_day: date, last_day: date) -> list[Occurrence]:
        # The rule is worked out on the clock on the wall (no timezone), and only then we ask
        # what moment that is. That's why 10:00 stays 10:00 after the clock change.
        local_start = self.starts_at.astimezone(self.timezone).replace(tzinfo=None)
        rule = rrulestr(str(self.repeat), dtstart=local_start)
        moments = rule.between(
            datetime.combine(first_day, time.min),
            datetime.combine(last_day, time.max),
            inc=True,  # include the edges
        )
        return [
            self._occurrence(moment) for moment in moments if moment.date() not in self.skipped_days
        ]

    def _occurrence(self, local_start: datetime) -> Occurrence:
        starts_at = local_start.replace(tzinfo=self.timezone).astimezone(UTC)
        # The same length every time. Not "the same end hour": at night of the clock change
        # the end could land before the start.
        ends_at = starts_at + (self.ends_at - self.starts_at) if self.ends_at is not None else None
        return Occurrence(day=local_start.date(), starts_at=starts_at, ends_at=ends_at)


# --- quick add: "egzamin z analizy 12 lutego" -> an event or a task, and when ---

MONTHS = (
    "stycznia lutego marca kwietnia maja czerwca "
    "lipca sierpnia września października listopada grudnia"
).split()
WEEKDAYS = (  # from Monday; every form that people write
    "pn|pon|poniedziałek|poniedziałku|poniedziałki",
    "wt|wtorek|wtorku|wtorki",
    "śr|środa|środę|środy",
    "czw|czwartek|czwartku|czwartki",
    "pt|piątek|piątku|piątki",
    "sob|sobota|sobotę|soboty",
    "nd|ndz|niedziela|niedzielę|niedzieli|niedziele",
)
RELATIVE_DAYS = {"dziś": 0, "dzisiaj": 0, "jutro": 1, "jutra": 1, "pojutrze": 2}
QuickAddType = Literal["event", "task"]

# Regular expressions: patterns of text. (?:...) groups without remembering, (...) remembers,
# \b and (?!\w) = the word starts/ends here, so "pt" is not found inside "optyk".
CLOCK = r"([01]?\d|2[0-3]):([0-5]\d)"
HOUR = r"([01]?\d|2[0-3])(?::([0-5]\d))?"  # like CLOCK, but ":30" may be missing
# after an end hour: not a longer number, and not a date ("9:00 do 12 lutego", "10-12.02")
NOT_A_DATE = rf"(?![\w:]|[.-]\d| (?:{'|'.join(MONTHS)})(?!\w))"
WEEKDAY = f"(?:{'|'.join(WEEKDAYS)})"
PREFIX = r"\b(?:(?:do|na|w|we) )?"  # "do piątku": the small word goes away with the day
HOUR_RANGE = re.compile(  # "9:00-10:30", "10-12", "od 10 do 12"
    rf"(?<![\w:.-])(?:(?:o|od) )?{HOUR} ?(?:-|–|do) ?{HOUR}{NOT_A_DATE}", re.I
)
ONE_HOUR = re.compile(rf"(?<![\d:])(?:\b(?:o|od) )?{CLOCK}(?![\d:])", re.I)  # "9:00", "o 9:00"
FULL_HOUR = re.compile(r"\bo ([01]?\d|2[0-3])(?![\w:.])", re.I)  # "o 17"
DATE_IN_WORDS = re.compile(rf"{PREFIX}(\d{{1,2}}) ({'|'.join(MONTHS)})(?: (\d{{4}}))?(?!\w)", re.I)
DATE_IN_NUMBERS = re.compile(rf"{PREFIX}(\d{{1,2}})\.(\d{{2}})(?:\.(\d{{4}}))?(?![\w.])", re.I)
RELATIVE_DAY = re.compile(rf"{PREFIX}({'|'.join(RELATIVE_DAYS)})(?!\w)", re.I)
IN_SOME_TIME = re.compile(r"\bza (?:(\d{1,3}) )?(dzień|dni|tydzień|tygodnie|tygodni)(?!\w)", re.I)
ONE_WEEKDAY = re.compile(rf"{PREFIX}({WEEKDAY})(?!\w)", re.I)
EVERY_DAY = re.compile(r"\bcodziennie(?!\w)", re.I)
NEXT_WEEKDAY = rf"(?:,? (?:i )?{WEEKDAY})"  # " śr", ", śr", " i środy"
EVERY_WEEKDAY = re.compile(  # "co środę" or at least two days: "pn śr pt", "wtorki i czwartki"
    rf"\b(?:co {WEEKDAY}{NEXT_WEEKDAY}*|{WEEKDAY}{NEXT_WEEKDAY}+)(?!\w)", re.I
)
ANY_DAY = (DATE_IN_WORDS, DATE_IN_NUMBERS, RELATIVE_DAY, IN_SOME_TIME, ONE_WEEKDAY, EVERY_DAY)


@dataclass(frozen=True)
class QuickAdd:
    """What we understood from one sentence. Either an hour (event), or at most a day."""

    type: QuickAddType
    title: str
    due_at: date | None = None
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    repeat: Repeat | None = None


def parse_quick_add(text: str, now: datetime, timezone: ZoneInfo) -> QuickAdd:
    """Cuts the recognized pieces (hours, then days) out of the text; what stays is the title.

    Anything not understood just stays in the title, so nothing the user typed gets lost.
    """
    text = " ".join(text.split())  # single spaces, so the patterns stay simple
    today = now.astimezone(timezone).date()

    hours, rest = find_hours(text)
    if hours is None:
        day, rest = find_day(text, today, earliest=today)
        return QuickAdd(type="task", title=clean_title(rest, text), due_at=day)

    start, end = hours
    is_still_ahead = datetime.combine(today, start, timezone) > now
    earliest = today if is_still_ahead else today + timedelta(days=1)
    repeat, rest = find_repeat(rest)
    if repeat is not None:
        day = next_weekday(earliest, repeat.weekdays or tuple(range(7)))
    else:
        day, rest = find_day(rest, today, earliest)

    starts_at = datetime.combine(day or earliest, start, timezone).astimezone(UTC)
    ends_at = None
    if end is not None:
        ends_at = datetime.combine(day or earliest, end, timezone).astimezone(UTC)
        if ends_at <= starts_at:  # 22:00-1:00 ends on the next day
            next_day = (day or earliest) + timedelta(days=1)
            ends_at = datetime.combine(next_day, end, timezone).astimezone(UTC)
    return QuickAdd("event", clean_title(rest, text), None, starts_at, ends_at, repeat)


def cut(pattern: re.Pattern[str], text: str) -> tuple[re.Match[str] | None, str]:
    """Finds the pattern and returns it together with the text without it."""
    match = pattern.search(text)
    if match is None:
        return None, text
    return match, " ".join((text[: match.start()] + " " + text[match.end() :]).split())


def clean_title(rest: str, text: str) -> str:
    return rest.strip(" ,.-–") or text  # only "jutro" was typed -> better than no title


def find_hours(text: str) -> tuple[tuple[time, time | None] | None, str]:
    match, rest = cut(HOUR_RANGE, text)
    if match is not None and is_surely_hours(match[0], rest):
        hour, minute, end_hour, end_minute = match.groups()  # minutes not typed are None
        start = time(int(hour), int(minute or 0))
        return (start, time(int(end_hour), int(end_minute or 0))), rest
    match, rest = cut(ONE_HOUR, text)
    if match is not None:
        return (time(int(match[1]), int(match[2])), None), rest
    match, rest = cut(FULL_HOUR, text)
    if match is not None:
        return (time(int(match[1])), None), rest
    return None, text


def is_surely_hours(hours: str, rest: str) -> bool:
    """Just "10-12" can also be a number of things: "kupić 10-12 jajek".

    It means hours when written with minutes or after "o"/"od", or when there's also a day.
    """
    if ":" in hours or hours.lower().startswith("o"):
        return True
    return any(pattern.search(rest) for pattern in ANY_DAY)


def find_repeat(text: str) -> tuple[Repeat | None, str]:
    match, rest = cut(EVERY_DAY, text)
    if match is not None:
        return Repeat("daily"), rest
    match, rest = cut(EVERY_WEEKDAY, text)
    if match is not None:
        words = re.findall(WEEKDAY + r"(?!\w)", match[0], re.I)
        weekdays = sorted({weekday_number(word) for word in words})  # a set: no duplicates
        return Repeat("weekly", weekdays=tuple(weekdays)), rest
    return None, text


def find_day(text: str, today: date, earliest: date) -> tuple[date | None, str]:
    """`earliest` matters for weekdays: at 10:00 on Tuesday "wt 9:00" is the next Tuesday."""
    match, rest = cut(DATE_IN_WORDS, text)
    if match is not None:
        day = make_date(match[3], MONTHS.index(match[2].lower()) + 1, int(match[1]), today)
        return day, (text if day is None else rest)  # "31 lutego" stays in the title
    match, rest = cut(DATE_IN_NUMBERS, text)
    if match is not None:
        day = make_date(match[3], int(match[2]), int(match[1]), today)
        return day, (text if day is None else rest)
    match, rest = cut(RELATIVE_DAY, text)
    if match is not None:
        return today + timedelta(days=RELATIVE_DAYS[match[1].lower()]), rest
    match, rest = cut(IN_SOME_TIME, text)
    if match is not None:
        days_in_unit = 1 if match[2].lower() in ("dzień", "dni") else 7
        return today + timedelta(days=int(match[1] or 1) * days_in_unit), rest
    match, rest = cut(ONE_WEEKDAY, text)
    if match is not None:
        return next_weekday(earliest, (weekday_number(match[1]),)), rest
    return None, text


def make_date(year: str | None, month: int, day: int, today: date) -> date | None:
    """Without a year: the nearest such day, today or later. None when there's no such day."""
    try:
        if year is not None:
            return date(int(year), month, day)
        this_year = date(today.year, month, day)
        return this_year if this_year >= today else date(today.year + 1, month, day)
    except ValueError:
        return None


def weekday_number(word: str) -> int:
    [number] = [index for index, forms in enumerate(WEEKDAYS) if word.lower() in forms.split("|")]
    return number


def next_weekday(earliest: date, weekdays: tuple[int, ...]) -> date:
    """The nearest day, `earliest` included, that is one of these weekdays."""
    next_week = [earliest + timedelta(days=count) for count in range(7)]
    return next(day for day in next_week if day.weekday() in weekdays)


# --- statistics: how many times something happened ---

STATS_WEEKS = 52  # how far back we count, with the current week as the last one


@dataclass(frozen=True)
class Visit:
    """One event seen as "I was there": the gym on Monday at 7:00."""

    title: str
    starts_at: datetime
    color: str | None = None  # of its category


@dataclass(frozen=True)
class Week:
    first_day: date  # Monday
    days: list[int]  # seven numbers: how many times on Monday, Tuesday...

    def __len__(self) -> int:  # lets us write: len(week)
        return sum(self.days)


@dataclass(frozen=True)
class Activity:
    """Everything with the same title, counted. Always has STATS_WEEKS weeks, also empty ones."""

    title: str
    color: str | None
    this_month: int
    weeks: list[Week]  # the oldest first

    @property
    def total(self) -> int:
        return sum(len(week) for week in self.weeks)

    @property
    def this_week(self) -> int:
        return len(self.weeks[-1])

    @property
    def weeks_in_a_row(self) -> int:
        """The current week isn't over, so when it's still empty it doesn't break the row."""
        weeks = self.weeks if self.this_week > 0 else self.weeks[:-1]
        count = 0
        for week in reversed(weeks):
            if len(week) == 0:
                break
            count += 1
        return count


def stats_first_day(today: date) -> date:
    """Monday of the oldest week that we count."""
    monday = today - timedelta(days=today.weekday())
    return monday - timedelta(weeks=STATS_WEEKS - 1)


def count_activities(visits: list[Visit], now: datetime, timezone: ZoneInfo) -> list[Activity]:
    """Groups visits by title ("Gym" and "gym" are the same), the most frequent first.

    We don't ask "were you there?": an event that has begun and is still in the calendar
    counts. Something that happened only once is not an activity yet.
    """
    today = now.astimezone(timezone).date()
    first_day = stats_first_day(today)
    groups: dict[str, list[Visit]] = {}
    for visit in sorted(visits, key=lambda visit: visit.starts_at):
        day = visit.starts_at.astimezone(timezone).date()
        if visit.starts_at <= now and day >= first_day:
            groups.setdefault(visit.title.strip().lower(), []).append(visit)

    activities = []
    for group in groups.values():
        if len(group) < 2:
            continue
        days = [visit.starts_at.astimezone(timezone).date() for visit in group]
        activities.append(
            Activity(
                title=group[-1].title.strip(),  # the newest one decides about the look
                color=group[-1].color,
                this_month=sum((day.year, day.month) == (today.year, today.month) for day in days),
                weeks=count_by_week(days, first_day),
            )
        )
    return sorted(activities, key=lambda activity: (-activity.total, activity.title))


def count_by_week(days: list[date], first_day: date) -> list[Week]:
    counts = [[0] * 7 for _ in range(STATS_WEEKS)]
    for day in days:
        week, weekday = divmod((day - first_day).days, 7)  # 15 days later = week 2, weekday 1
        counts[week][weekday] += 1
    return [
        Week(first_day + timedelta(weeks=index), week_counts)
        for index, week_counts in enumerate(counts)
    ]


# --- suggested locations ---


def most_common_locations(locations: list[str], limit: int = 5) -> list[str]:
    """The most frequent ones first. "Gym" and "gym" are the same place.

    `locations`: the newest first. The newest spelling is shown, and wins when there is a tie.
    """
    counts = Counter(location.lower() for location in locations)
    spelling: dict[str, str] = {}
    for location in locations:
        spelling.setdefault(location.lower(), location)  # keeps the first one, so the newest
    return [spelling[key] for key, _count in counts.most_common(limit)]


# --- which category a title belongs to ---

SHORT_WORD = 4  # letters; a word this short must be written exactly like the category


def find_category(title: str, categories: dict[int, str]) -> int | None:
    """The category whose name is in the title: "egzamin z analizy" -> "Egzamin".

    `categories`: id -> name. When several fit, the longest name wins: it says the most.
    """
    for category_id, name in sorted(categories.items(), key=lambda one: -len(one[1])):
        words = r"\s+".join(any_ending(word) for word in name.split())
        if re.search(rf"(?<!\w){words}(?!\w)", title, re.I):  # whole words only
            return category_id
    return None


def any_ending(word: str) -> str:
    """A pattern for the word in other forms: "Siłownia" is also found in "na siłownię".

    Polish words change at the end, so the last letter is replaced by up to three others.
    """
    if len(word) <= SHORT_WORD:
        return re.escape(word)  # escape: "C++" are ordinary characters here, not a pattern
    return re.escape(word[:-1]) + r"\w{0,3}"


def suggest_categories(
    title: str, categories: dict[int, str], history: list[tuple[str, int]], limit: int = 3
) -> list[int]:
    """Ids of the best categories: named in the title, then used for the same title before,
    then the most used ones.

    `history`: title and category of everything that has one, the newest first.
    """
    named = find_category(title, categories)
    same_title = [used for old_title, used in history if old_title.lower() == title.lower()]
    most_used = [used for used, _count in Counter(used for _title, used in history).most_common()]
    best = ([] if named is None else [named]) + same_title + most_used
    return list(dict.fromkeys(best))[:limit]  # dict.fromkeys: no repetitions, order stays


# --- addresses found while typing ---


@dataclass(frozen=True)
class Place:
    """An address, a street or a city. The search gives only the parts that it knows."""

    name: str = ""  # of a city, a street, a restaurant...
    street: str = ""
    housenumber: str = ""
    city: str = ""
    country: str = ""

    def __str__(self) -> str:
        # small villages have no street names, only numbers: "Wola 12"
        address = self.street
        if self.housenumber != "":
            address = f"{self.street or self.city} {self.housenumber}"
        parts = [self.name, address, self.city, self.country]
        # dict.fromkeys = without repetitions, in the same order
        return ", ".join(dict.fromkeys(part for part in parts if part != ""))


# --- ICS: the calendar as a text file that Apple Calendar and others can read ---


@dataclass(frozen=True)
class IcsEntry:
    """One thing in the file. `start` with an hour = an event, a plain date = all day."""

    uid: str  # the same in every download, so the calendar app updates it instead of adding a copy
    title: str
    start: datetime | date
    end: datetime | None = None
    location: str | None = None


def to_ics(entries: list[IcsEntry], now: datetime) -> str:
    lines = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//Orbit//Orbit//EN",  # which program made the file; required
        "X-WR-CALNAME:Orbit",  # the name shown in the calendar app
        "REFRESH-INTERVAL;VALUE=DURATION:PT1H",  # please ask again in an hour (only a hint)
    ]
    for entry in entries:
        lines += [
            "BEGIN:VEVENT",
            f"UID:{entry.uid}",
            f"DTSTAMP:{ics_moment(now)}",
            f"DTSTART{ics_time(entry.start)}",
        ]
        if entry.end is not None:
            lines.append(f"DTEND{ics_time(entry.end)}")
        if entry.location is not None:
            lines.append(f"LOCATION:{ics_text(entry.location)}")
        lines += [f"SUMMARY:{ics_text(entry.title)}", "END:VEVENT"]
    lines.append("END:VCALENDAR")
    # The standard wants Windows line endings, also after the last line
    return "".join(fold(line) + "\r\n" for line in lines)


def ics_moment(moment: datetime) -> str:
    return f"{moment.astimezone(UTC):%Y%m%dT%H%M%SZ}"  # Z = UTC; the phone shows local time


def ics_time(value: datetime | date) -> str:
    # datetime is a kind of date in Python, so it has to be checked first
    if isinstance(value, datetime):
        return f":{ics_moment(value)}"
    return f";VALUE=DATE:{value:%Y%m%d}"


def ics_text(text: str) -> str:
    """Characters that mean something in the file get a backslash. Split and join turn a new
    line into a space: otherwise a title could add its own lines to the file."""
    one_line = " ".join(text.split())
    return one_line.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,")


def fold(line: str) -> str:
    """The standard allows 75 bytes in a line. A longer one goes on in the next line,
    after a space. Bytes, not letters: "ż" takes two."""
    parts = [""]
    for letter in line:
        if len((parts[-1] + letter).encode()) > 74:  # one byte is left for the space
            parts.append("")
        parts[-1] += letter
    return "\r\n ".join(parts)


# --- import: events and tasks from a file made by Apple Calendar or another app ---

CHECKED_TIME = timedelta(days=3653)  # ten years: how far we compare a repeat rule from the file
NO_TITLE = "Untitled"
DAMAGED = "This entry is damaged"
# as in the database
LONGEST_TITLE = 500
LONGEST_LOCATION = 200
LONGEST_CATEGORY = 100


@dataclass(frozen=True)
class ImportedEvent:
    """One event from the file, already in the shape Orbit can keep."""

    uid: str  # the same in every export, so we know what was imported before
    title: str
    starts_at: datetime
    ends_at: datetime | None
    all_day: bool
    repeat: Repeat | None
    location: str | None = None
    category: str | None = None  # its name in the file
    skipped_days: list[date] = field(default_factory=list)
    # occurrences changed on their own; in Orbit they are separate items
    changes: list["ImportedEvent"] = field(default_factory=list)


@dataclass(frozen=True)
class ImportedTask:
    """One task from the file. Tasks have no hour in Orbit, so only the day stays."""

    uid: str
    title: str
    due_at: date | None
    is_done: bool
    completed_at: datetime | None  # can be empty also when it's done: not every app writes it
    category: str | None = None


@dataclass(frozen=True)
class SkippedEvent:
    """An event or a task we didn't import. The user sees it with the reason."""

    title: str
    day: date | None  # empty when even the day can't be read
    reason: str


class CannotImport(Exception):
    """Orbit has no way to keep this event. The text is the reason shown to the user."""


def read_ics(
    text: str, timezone: ZoneInfo
) -> tuple[list[ImportedEvent], list[ImportedTask], list[SkippedEvent]]:
    """Everything from the file: what can be imported, and what can't. ValueError = not a
    calendar file at all."""
    calendars = Calendar.from_ical(text, multiple=True)
    if not calendars:
        raise ValueError("there is no calendar in this file")
    entries = [
        entry for one in calendars for entry in one.walk("VEVENT") if isinstance(entry, Event)
    ]
    events: list[ImportedEvent] = []
    skipped: list[SkippedEvent] = []

    # A changed occurrence is a separate entry with the uid of its series and RECURRENCE-ID:
    # the moment when it was supposed to happen. We need them before we read the series.
    changes: dict[str, list[tuple[date, Event]]] = {}
    for entry in entries:
        if "RECURRENCE-ID" in entry:
            original_day = read_original_day(entry, timezone)
            if original_day is None:
                skipped.append(SkippedEvent(ics_title(entry), None, DAMAGED))
            else:
                changes.setdefault(ics_uid(entry), []).append((original_day, entry))

    for entry in entries:
        if "RECURRENCE-ID" in entry:
            continue
        event = read_event(entry, timezone)
        if isinstance(event, SkippedEvent):
            skipped.append(event)
        else:
            event, not_changed = add_changes(event, changes.pop(event.uid, []), timezone)
            events.append(event)
            skipped += not_changed

    # What is left has no series here: import these occurrences as ordinary events
    for original_day, entry in [one for group in changes.values() for one in group]:
        event = read_event(entry, timezone)
        if isinstance(event, SkippedEvent):
            skipped.append(event)
        else:
            events.append(replace(event, uid=f"{event.uid}/{original_day}"))

    tasks: list[ImportedTask] = []
    for todo in [one for calendar in calendars for one in calendar.walk("VTODO")]:
        if isinstance(todo, Todo):
            task = read_task(todo, timezone)
            if isinstance(task, SkippedEvent):
                skipped.append(task)
            else:
                tasks.append(task)
    return events, tasks, skipped


def read_task(entry: Todo, timezone: ZoneInfo) -> ImportedTask | SkippedEvent:
    title = ics_title(entry)
    try:
        day = None if entry.DUE is None else local_day(entry.DUE, timezone)
        completed = entry.get("COMPLETED")
        completed_at = None
        if completed is not None:
            completed_at = with_timezone(completed.dt, timezone).astimezone(UTC)
    except (ValueError, OverflowError):
        return SkippedEvent(title, None, DAMAGED)
    if is_cancelled(entry):
        return SkippedEvent(title, day, "It was cancelled")
    if entry.rrules:
        return SkippedEvent(title, day, "Tasks don't repeat in Orbit")
    is_done = completed_at is not None or str(entry.get("STATUS", "")).upper() == "COMPLETED"
    return ImportedTask(ics_uid(entry), title, day, is_done, completed_at, ics_category(entry))


def add_changes(
    series: ImportedEvent, entries: list[tuple[date, Event]], timezone: ZoneInfo
) -> tuple[ImportedEvent, list[SkippedEvent]]:
    """The series without the days that were changed, and with what happens instead."""
    days, changes, skipped = list(series.skipped_days), [], []
    for original_day, entry in entries:
        change = read_event(entry, timezone)
        if isinstance(change, ImportedEvent):
            changes.append(change)
        elif not is_cancelled(entry):
            skipped.append(change)
            continue  # the original day stays in the series
        days.append(original_day)
    return replace(series, skipped_days=days, changes=changes), skipped


def read_event(entry: Event, timezone: ZoneInfo) -> ImportedEvent | SkippedEvent:
    title = ics_title(entry)
    day = None
    try:
        day = local_day(entry.start, timezone)
        return convert_event(entry, title, timezone)
    except CannotImport as error:
        return SkippedEvent(title, day, str(error))
    except (ValueError, OverflowError):  # what icalendar and datetime raise for wrong values
        return SkippedEvent(title, day, DAMAGED)


def convert_event(entry: Event, title: str, timezone: ZoneInfo) -> ImportedEvent:
    if is_cancelled(entry):
        raise CannotImport("It was cancelled")
    # .end is worked out by the library, also when the file has a duration instead of an end
    start, end = with_timezone(entry.start, timezone), with_timezone(entry.end, timezone)
    all_day = not isinstance(entry.start, datetime)
    repeat = read_repeat(entry, start, timezone)
    if all_day:
        last_day = end.date() - timedelta(days=1)  # the file gives the day after the last one
        if last_day > start.date():
            if repeat is not None:
                raise CannotImport("It takes several days and repeats")
            # an all-day event takes one day in Orbit, so a holiday is a day repeated daily
            repeat = Repeat("daily", until=last_day)
    return ImportedEvent(
        uid=ics_uid(entry),
        title=title,
        starts_at=start.astimezone(UTC),
        ends_at=end.astimezone(UTC) if end > start and not all_day else None,
        all_day=all_day,
        repeat=repeat,
        location=one_line(entry.get("LOCATION"), LONGEST_LOCATION),
        category=ics_category(entry),
        skipped_days=[local_day(moment, timezone) for moment in entry.exdates],
    )


def read_repeat(entry: Event, start: datetime, timezone: ZoneInfo) -> Repeat | None:
    """The rule from the file as our Repeat, which knows much less than the standard.

    We don't analyze every option of the standard. We build the closest Repeat and check
    if it gives the same days as the original rule. If not, we can't import it.
    """
    if not entry.rrules and not entry.rdates:
        return None
    cannot = CannotImport("It repeats in a way Orbit doesn't support")
    if len(entry.rrules) != 1 or entry.rdates:  # rdates = extra days outside the rule
        raise cannot
    rule = vRecur(entry.rrules[0])  # like {"FREQ": ["WEEKLY"], "BYDAY": ["MO", "WE"]}
    if "UNTIL" in rule:
        until = rule["UNTIL"][0]
        if not isinstance(until, datetime):  # a plain date: that whole day is included
            until = datetime.combine(until, time.max)
        rule["UNTIL"] = [with_timezone(until, timezone).astimezone(UTC)]  # dateutil needs UTC
    text = rule.to_ical().decode()  # type: ignore[no-untyped-call]  # back to "FREQ=WEEKLY;..."
    original = rrulestr(text, dtstart=start)

    found = [name for name in FREQUENCIES if name.upper() == rule["FREQ"][0]]
    if not found:
        raise cannot
    until_day = None
    if "UNTIL" in rule or "COUNT" in rule:  # COUNT = "10 times"; we keep only the last day
        moments = list(original)
        if not moments:
            raise cannot
        until_day = local_day(moments[-1], timezone)
    codes = rule.get("BYDAY", [WEEKDAY_CODES[start.weekday()]]) if found[0] == "weekly" else []
    try:
        weekdays = tuple(sorted({WEEKDAY_CODES.index(code) for code in codes}))
        repeat = Repeat(found[0], rule.get("INTERVAL", [1])[0], weekdays, until_day)
    except ValueError:  # e.g. every 100 days
        raise cannot from None

    slot = TimeSlot(start, start + CHECKED_TIME)
    ours = Series(start, None, repeat, [], timezone).occurrences_in(slot)
    theirs = [one for one in original.between(slot.start, slot.end, inc=True) if one in slot]
    if [one.starts_at for one in ours] != theirs:
        raise cannot
    if not repeat.allows_start_on(local_day(start, timezone)):
        raise cannot
    return repeat


def one_line(text: object, longest: int) -> str | None:
    """Text from the file in one line, like written by hand. None when there is nothing."""
    if text is None:
        return None
    return " ".join(str(text).split())[:longest].strip() or None


def ics_title(entry: Event | Todo) -> str:
    return one_line(entry.get("SUMMARY"), LONGEST_TITLE) or NO_TITLE


def ics_category(entry: Event | Todo) -> str | None:
    """The first one: in Orbit an item has at most one category."""
    names = [one_line(name, LONGEST_CATEGORY) for name in entry.categories]
    return next((name for name in names if name is not None), None)


def read_original_day(entry: Event, timezone: ZoneInfo) -> date | None:
    """The day when a changed occurrence was supposed to happen. None = it can't be read."""
    try:
        moment = entry.RECURRENCE_ID
        return None if moment is None else local_day(moment, timezone)
    except (ValueError, OverflowError):
        return None


def ics_uid(entry: Event | Todo) -> str:
    """The standard requires UID. If it's missing, the start and title have to be enough."""
    return str(entry.get("UID") or f"{entry.get('DTSTART')} {entry.get('SUMMARY')}")


def is_cancelled(entry: Event | Todo) -> bool:
    return str(entry.get("STATUS", "")).upper() == "CANCELLED"


def with_timezone(value: datetime | date, timezone: ZoneInfo) -> datetime:
    """A plain date becomes its midnight. A time without a timezone means "local time"."""
    if not isinstance(value, datetime):
        value = datetime.combine(value, time.min)
    return value if value.tzinfo is not None else value.replace(tzinfo=timezone)


def local_day(value: datetime | date, timezone: ZoneInfo) -> date:
    return with_timezone(value, timezone).astimezone(timezone).date()


# --- login ---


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
