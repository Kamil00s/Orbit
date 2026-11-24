# Image with the backend. Built by `docker compose up --build`.
FROM python:3.14-slim

WORKDIR /app

# Dependencies first: Docker caches this step, so code changes don't reinstall everything
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY alembic.ini .
COPY alembic ./alembic
COPY app ./app

# On every start: bring the database up to date, then run the server
CMD ["sh", "-c", "alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000"]
