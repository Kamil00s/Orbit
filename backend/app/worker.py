"""Works in the background next to the API: sends reminders. One endless loop.

    python -m app.worker                 # locally, in venv
    docker compose logs worker           # in Docker it starts by itself
"""

import logging
import time
from datetime import UTC, datetime

from app.config import settings
from app.db import SessionLocal
from app.push import send_push
from app.service import ReminderService

PAUSE = 30  # seconds


def main() -> None:
    logging.basicConfig(level=logging.INFO)
    logging.info("Worker started")
    while True:
        # A new session every time: it must see what the API has saved in the meantime.
        # An error (e.g. no database) ends the program, and Docker starts it again.
        with SessionLocal() as session:
            ReminderService(
                session, settings.timezone, now=lambda: datetime.now(UTC), send=send_push
            ).send_due()
        time.sleep(PAUSE)


if __name__ == "__main__":
    main()
