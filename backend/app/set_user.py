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
    username = input("Login: ").strip()
    password = getpass("Hasło: ")
    if getpass("Powtórz hasło: ") != password:
        sys.exit("Hasła się różnią.")
    if not username or len(password) < MIN_PASSWORD_LENGTH:
        sys.exit(f"Login nie może być pusty, hasło musi mieć min. {MIN_PASSWORD_LENGTH} znaków.")

    with SessionLocal() as session:
        AuthService(session, LoginLimiter(), now=lambda: datetime.now(UTC)).set_user(
            username, password
        )
    print(f"Gotowe. Możesz się zalogować jako „{username}”.")


if __name__ == "__main__":
    main()
