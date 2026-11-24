"""Creates the user or changes their password. Run from the terminal, not through the API:

    python -m app.set_user                                # locally, in venv
    docker compose exec api python -m app.set_user        # in Docker
"""

import sys
from datetime import UTC, datetime
from getpass import getpass  # like input(), but doesn't show what you type

from app.db import SessionLocal
from app.domain import LoginLimiter
from app.service import AuthService

MIN_PASSWORD_LENGTH = 8


def main() -> None:
    username = input("Username: ").strip()
    password = getpass("Password: ")
    if getpass("Repeat password: ") != password:
        sys.exit("Passwords do not match.")
    if not username or len(password) < MIN_PASSWORD_LENGTH:
        sys.exit(f"Username is required, password needs at least {MIN_PASSWORD_LENGTH} characters.")

    with SessionLocal() as session:
        AuthService(session, LoginLimiter(), now=lambda: datetime.now(UTC)).set_user(
            username, password
        )
    print(f"Done. You can log in as {username}.")


if __name__ == "__main__":
    main()
