from datetime import UTC, datetime

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.config import settings
from app.domain import backup_state
from app.routes import (
    agent_router,
    auth_router,
    categories_router,
    export_router,
    feed_router,
    invitations_router,
    items_router,
    notifications_router,
    places_router,
    shared_calendars_router,
    shares_router,
    stats_router,
)
from app.service import AppError

app = FastAPI(title="Orbit")
app.include_router(auth_router)
app.include_router(agent_router)
app.include_router(items_router)
app.include_router(categories_router)
app.include_router(shares_router)
app.include_router(shared_calendars_router)
app.include_router(invitations_router)
app.include_router(feed_router)
app.include_router(stats_router)
app.include_router(places_router)
app.include_router(notifications_router)
app.include_router(export_router)


@app.exception_handler(AppError)
def handle_app_error(request: Request, error: AppError) -> JSONResponse:
    """The one place where our own errors become HTTP responses (status from the error class)."""
    return JSONResponse(status_code=error.status_code, content={"detail": error.message})


@app.get("/api/health")
def health() -> dict[str, str]:
    """An old backup doesn't stop the app, so the answer is still 200 (Docker looks only at it)."""
    files = settings.backups_folder.glob("orbit-*.dump")  # no such folder = no files
    saved_at = [datetime.fromtimestamp(file.stat().st_mtime, UTC) for file in files]
    return {"status": "ok", "backup": backup_state(saved_at, datetime.now(UTC))}
