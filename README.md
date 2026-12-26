# Orbit

Self-hosted kalendarz z todosami dla Ciebie i kilku bliskich osób. Dane leżą na Twoim komputerze,
aplikacja nie wysyła niczego na zewnątrz.

**Stan:** wczesna wersja. Działa logowanie, widok dnia, tygodnia i miesiąca,
wydarzenia cykliczne, przeciąganie, szybkie dodawanie zdaniem po polsku, zakładka z zadaniami, własne
kategorie z kolorami, udostępnianie kalendarza i zapraszanie na wydarzenia innych osób z tego samego serwera. Plan: [SPEC.md](SPEC.md), sekcja 9.

## Uruchomienie

Potrzebny jest Docker z Docker Compose.

```bash
cp .env.example .env && ./scripts/bootstrap.sh      # losowe hasło do bazy
docker compose up -d --build                        # baza, API i strona
docker compose exec api python -m app.set_user      # konto (powtórz dla każdej osoby)
```

Aplikacja: <http://localhost:8080> (na razie tylko z tego samego komputera).

Jak z niej korzystać: „How it works” na dole paska po lewej (albo klawisz `?`).

Podgląd w Apple Calendar: „Calendar apps” w pasku po lewej tworzy tajny link ICS (tylko do odczytu).

Statystyki: zakładka „Stats” liczy, ile razy odbyły się wydarzenia o tym samym tytule, np. siłownia.

## Ustawienia (`.env`)

| Nazwa | Co robi |
|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | dane logowania do bazy |
| `DATABASE_URL` | adres bazy, gdy backend działa poza Dockerem |
| `TIMEZONE` | strefa, w której liczone są dni (domyślnie `Europe/Warsaw`) |
| `SESSION_COOKIE_SECURE` | `true`, gdy aplikacja działa po HTTPS |

Praca nad kodem: komendy są w [CLAUDE.md](CLAUDE.md).
