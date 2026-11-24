from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.routes import auth_router, items_router
from app.service import AppError

app = FastAPI(title="Orbit")
app.include_router(auth_router)
app.include_router(items_router)


@app.exception_handler(AppError)
def handle_app_error(request: Request, error: AppError) -> JSONResponse:
    """The one place where our own errors become HTTP responses (status from the error class)."""
    return JSONResponse(status_code=error.status_code, content={"detail": error.message})


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
