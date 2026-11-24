# Orbit

Self-hosted kalendarz z todosami dla jednej osoby. Dane leżą na Twoim komputerze,
aplikacja nie wysyła niczego na zewnątrz.

**Stan:** wczesna wersja. Działa logowanie, widok tygodnia, dodawanie i usuwanie wydarzeń
oraz rzeczy bez godziny. Plan: [SPEC.md](SPEC.md), sekcja 9.

## Uruchomienie

Potrzebny jest Docker z Docker Compose.

```bash
cp .env.example .env && ./scripts/bootstrap.sh      # losowe hasło do bazy
docker compose up -d --build                        # baza, API i strona
docker compose exec api python -m app.set_user      # Twój login i hasło
```

Aplikacja: <http://localhost:8080> (na razie tylko z tego samego komputera).

## Ustawienia (`.env`)

| Nazwa | Co robi |
|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | dane logowania do bazy |
| `DATABASE_URL` | adres bazy, gdy backend działa poza Dockerem |
| `TIMEZONE` | strefa, w której liczone są dni (domyślnie `Europe/Warsaw`) |
| `SESSION_COOKIE_SECURE` | `true`, gdy aplikacja działa po HTTPS |

Praca nad kodem: komendy są w [CLAUDE.md](CLAUDE.md).
