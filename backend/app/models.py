from datetime import date, datetime

from sqlalchemy import ARRAY, Date, DateTime, ForeignKey, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base
from app.domain import Repeat, parse_repeat


class User(Base):
    """A person with an account. Everyone has their own calendar, tasks and categories."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(100), unique=True)
    password_hash: Mapped[str] = mapped_column(String(200))  # argon2 hash, never the password
    # The secret part of the link for calendar apps; empty = no link. Not hashed like login
    # tokens, so it can be shown again. It opens only what is in this database anyway.
    feed_token: Mapped[str | None] = mapped_column(String(64), unique=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class Category(Base):
    """A group made by the user, like "University" or "Home". Gives its items a color."""

    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(primary_key=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(String(100))
    color: Mapped[str] = mapped_column(String(20))  # a preset name ("blue") or "#rrggbb"
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class Item(Base):
    """One row = one thing in the calendar. Only title and type are required."""

    __tablename__ = "items"
    # The same event can't be imported twice. Empty values don't count as equal.
    __table_args__ = (UniqueConstraint("owner_id", "external_uid"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    # Whose calendar it is in. Every query for items must filter by this.
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    # Filled = someone else suggested this event and the owner hasn't accepted it yet.
    # CASCADE, not SET NULL: empty means "accepted", so deleting the person who suggested it
    # must not silently accept it.
    proposed_by_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE")
    )
    # foreign_keys: there are two links to users, so we say which one this is
    owner: Mapped[User] = relationship(foreign_keys=[owner_id])
    proposed_by: Mapped[User | None] = relationship(lazy="joined", foreign_keys=[proposed_by_id])
    type: Mapped[str] = mapped_column(String(20))  # plain text, allowed values checked in Python
    title: Mapped[str] = mapped_column(String(500))
    # A moment in time, only for things that happen at a specific hour. Always in UTC.
    starts_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # An event without hours, like a birthday. starts_at is then the midnight that begins the
    # day, so everything that works with starts_at works here too; ends_at stays empty.
    all_day: Mapped[bool] = mapped_column(default=False, server_default="false")
    # Where it happens, in the user's own words ("Gym", "room 204"). Only events have it.
    location: Mapped[str | None] = mapped_column(String(200))
    # Filled = repeats. starts_at/ends_at are then the first occurrence; the rest is worked out
    # from this rule when someone looks at the calendar (domain.Series), never saved.
    rrule: Mapped[str | None] = mapped_column(String(200))
    # Days when the series doesn't happen: deleted, or changed into a separate item.
    # Always assign a new list: SQLAlchemy doesn't notice .append().
    skipped_days: Mapped[list[date]] = mapped_column(
        ARRAY(Date), default=list, server_default="{}"
    )
    # Filled = it was one occurrence of that series and was changed on its own
    series_id: Mapped[int | None] = mapped_column(ForeignKey("items.id", ondelete="SET NULL"))
    # Filled = imported from a file; its UID there. Thanks to it the next import skips this event.
    external_uid: Mapped[str | None] = mapped_column(Text)
    # A calendar day without an hour ("until Friday"). A plain date has no timezone,
    # so it can't slip to the previous day when converted — unlike midnight in UTC.
    due_at: Mapped[date | None]
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))  # empty = to do
    # SET NULL: deleting a category doesn't delete its items, they just have no category
    category_id: Mapped[int | None] = mapped_column(
        ForeignKey("categories.id", ondelete="SET NULL")
    )
    # item.category = the whole Category object. "joined": loaded in the same query as the item.
    category: Mapped[Category | None] = relationship(lazy="joined")
    # timezone=True -> Postgres stores it in UTC; server_default -> the database fills it in
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    # People invited to this event. "selectin": one extra query loads the guests of all items.
    # delete-orphan: a guest taken off this list is also deleted from the database.
    guests: Mapped[list["Invitation"]] = relationship(
        lazy="selectin", cascade="all, delete-orphan", order_by="Invitation.id"
    )

    @property
    def repeat(self) -> Repeat | None:
        return None if self.rrule is None else parse_repeat(self.rrule)

    @property
    def occurrence_day(self) -> date | None:
        return None  # a row is never a single occurrence; the service fills it in for those

    @property
    def invited_by(self) -> User | None:
        return None  # for its owner it's their own event; the service fills it in for guests


class Invitation(Base):
    """One guest of one event. The event stays in the items table and has one owner;
    a guest who accepted sees it in their calendar too."""

    __tablename__ = "invitations"
    # nobody can be invited twice to the same event
    __table_args__ = (UniqueConstraint("item_id", "user_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    # CASCADE: an invitation means nothing without its event or its guest
    item_id: Mapped[int] = mapped_column(ForeignKey("items.id", ondelete="CASCADE"))
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    user: Mapped[User] = relationship(lazy="joined")
    status: Mapped[str] = mapped_column(String(20))  # waiting, accepted or declined
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class CalendarShare(Base):
    """`owner` lets `viewer` see their events and suggest new ones. One direction only."""

    __tablename__ = "calendar_shares"
    # the same person can't get access twice
    __table_args__ = (UniqueConstraint("owner_id", "viewer_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    viewer_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    owner: Mapped[User] = relationship(lazy="joined", foreign_keys=[owner_id])
    viewer: Mapped[User] = relationship(lazy="joined", foreign_keys=[viewer_id])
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
