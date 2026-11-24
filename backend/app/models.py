from datetime import date, datetime

from sqlalchemy import DateTime, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class Item(Base):
    """One row = one thing in the calendar. Only title and type are required."""

    __tablename__ = "items"

    id: Mapped[int] = mapped_column(primary_key=True)
    type: Mapped[str] = mapped_column(String(20))  # plain text, allowed values checked in Python
    title: Mapped[str] = mapped_column(String(500))
    # A moment in time, only for things that happen at a specific hour. Always in UTC.
    starts_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # A calendar day without an hour ("until Friday"). A plain date has no timezone,
    # so it can't slip to the previous day when converted — unlike midnight in UTC.
    due_at: Mapped[date | None]
    # timezone=True -> Postgres stores it in UTC; server_default -> the database fills it in
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class User(Base):
    """The owner of the calendar. Orbit has one user, but it's still a normal table."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(100), unique=True)
    password_hash: Mapped[str] = mapped_column(String(200))  # argon2 hash, never the password
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class UserSession(Base):
    """One login on one device. The browser keeps a random token in a cookie;
    the database keeps only its hash, so a leaked database doesn't let anyone log in."""

    __tablename__ = "sessions"

    id: Mapped[int] = mapped_column(primary_key=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    # ondelete="CASCADE": deleting a user deletes their sessions (useless without the user)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
