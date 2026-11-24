from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import settings

# engine = the connection pool to Postgres, created once for the whole app
engine = create_engine(settings.database_url)
SessionLocal = sessionmaker(bind=engine)


class Base(DeclarativeBase):
    """Parent class of every table model. Alembic reads Base.metadata to see all tables."""


def get_session() -> Iterator[Session]:
    """One session per HTTP request. FastAPI calls this and closes it after the response."""
    with SessionLocal() as session:
        yield session
