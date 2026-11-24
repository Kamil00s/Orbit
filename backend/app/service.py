import hashlib
import secrets
from collections.abc import Callable
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from sqlalchemy.orm import Session

from app import repository
from app.domain import LoginLimiter, slot_for_days
from app.models import Item, User
from app.schemas import ItemCreate

# --- errors: each one knows its HTTP status; main.py turns them into responses in one place ---


class AppError(Exception):
    status_code = 400
    message = "Nieprawidłowe zapytanie"


class NotAuthenticated(AppError):
    status_code = 401
    message = "Nie jesteś zalogowany"


class InvalidCredentials(AppError):
    status_code = 401
    message = "Zły login lub hasło"


class TooManyAttempts(AppError):
    status_code = 429
    message = "Za dużo nieudanych prób. Spróbuj za kilka minut."


class ItemNotFound(AppError):
    status_code = 404
    message = "Nie ma takiego elementu"


class InvalidDayRange(AppError):
    status_code = 422
    message = "Ostatni dzień nie może być przed pierwszym"


# --- items ---


class ItemService:
    """Use cases for items: what the app does, not how the database stores it.

    The service decides when a change is final (commit). Repositories only prepare changes,
    so one use case can call several repository functions and save them all at once.
    """

    # session and timezone come from outside -> easy to test
    def __init__(self, session: Session, timezone: ZoneInfo) -> None:
        self.session = session
        self.timezone = timezone

    def list_items_between(self, first_day: date, last_day: date) -> list[Item]:
        """Everything the calendar shows on these days (both included)."""
        if last_day < first_day:
            raise InvalidDayRange()
        slot = slot_for_days(first_day, last_day, self.timezone)
        return repository.list_items_between(self.session, slot, first_day, last_day)

    def list_undated_items(self) -> list[Item]:
        """Things without any date (the Inbox)."""
        return repository.list_undated_items(self.session)

    def create_item(self, data: ItemCreate) -> Item:
        # model_dump() = the schema as a dict; ** passes its fields as arguments:
        # Item(type="task", title="...", due_at=...). Schema and table use the same names.
        item = repository.add_item(self.session, Item(**data.model_dump()))
        self.session.commit()
        return item

    def delete_item(self, item_id: int) -> None:
        item = repository.get_item(self.session, item_id)
        if item is None:
            raise ItemNotFound()
        repository.delete_item(self.session, item)
        self.session.commit()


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


def password_matches(password_hash: str, password: str) -> bool:
    try:
        return password_hasher.verify(password_hash, password)
    except VerifyMismatchError:  # argon2 signals "wrong password" with an exception
        return False
