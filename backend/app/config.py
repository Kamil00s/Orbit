from pathlib import Path
from zoneinfo import ZoneInfo

from pydantic_settings import BaseSettings, SettingsConfigDict

# .env lives in the repo root, one level above backend/
# (in Docker there is no backend/ folder, so there it is simply "/")
ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """All app settings. Values come from environment variables or the .env file."""

    # extra="ignore": .env also holds POSTGRES_* for Docker, which the backend doesn't need
    model_config = SettingsConfigDict(env_file=ROOT / ".env", extra="ignore")

    database_url: str
    # Where the user lives. Decides when a day starts and ends (midnight in this timezone).
    timezone: ZoneInfo = ZoneInfo("Europe/Warsaw")
    # Login cookie only over HTTPS. Off for now (plain http); turn on once Tailscale gives HTTPS.
    session_cookie_secure: bool = False
    # Suggests addresses while typing a location. What is typed goes there; empty = turned off.
    geocoder_url: str = "https://photon.komoot.io/api/"

    # Push services (Apple, Google, Mozilla) want an address to write to when something is wrong
    # with our notifications. "mailto:..." or a web page.
    push_contact: str = "mailto:orbit@example.com"

    # Where scripts/backup.sh saves its files. Read only to check when the last one was made.
    backups_folder: Path = ROOT / "backups"


settings = Settings()  # type: ignore[call-arg]  # values are filled from .env, not arguments
