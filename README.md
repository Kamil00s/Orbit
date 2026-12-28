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
docker compose up -d --build                        # baza, API, worker i strona
docker compose exec api python -m app.set_user      # konto (powtórz dla każdej osoby)
```

Aplikacja: <http://localhost:8080> (na razie tylko z tego samego komputera).

Jak z niej korzystać: „How it works” na dole paska po lewej (albo klawisz `?`).

Podgląd w Apple Calendar: „Calendar apps” w pasku po lewej tworzy tajny link ICS (tylko do odczytu).

Przeniesienie wydarzeń z innego kalendarza: „Calendar apps” → „Import a file” i plik `.ics` (na Macu: Kalendarz → File → Export → Export).

Statystyki: zakładka „Stats” liczy, ile razy odbyły się wydarzenia o tym samym tytule, np. siłownia.

## Backup

```bash
./scripts/backup.sh                                 # zapisuje całą bazę do backups/
./scripts/restore.sh backups/orbit-….dump           # zastępuje obecne dane tymi z pliku
```

Codziennie o 3:00 na serwerze: uruchom raz `./scripts/backup.sh` (tworzy folder `backups/`), potem
`crontab -e` i dopisz linijkę (z właściwą ścieżką do repo):

```
0 3 * * * $HOME/orbit/scripts/backup.sh >> $HOME/orbit/backups/backup.log 2>&1
```

Pliki starsze niż 30 dni usuwają się same. Leżą na tym samym dysku co baza, więc co jakiś czas
skopiuj folder `backups/` na inny komputer.

## Powiadomienia

Włącza się je w aplikacji („Notifications” w pasku po lewej), osobno na każdym urządzeniu. Przeglądarka
pozwala na nie tylko pod adresem z HTTPS (albo na `localhost`), a iPhone dodatkowo tylko po dodaniu Orbita
do ekranu początkowego. Wysyła je kontener `worker`; gdy nic nie przychodzi: `docker compose logs worker`.

## Ustawienia (`.env`)

| Nazwa | Co robi |
|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | dane logowania do bazy |
| `DATABASE_URL` | adres bazy, gdy backend działa poza Dockerem |
| `TIMEZONE` | strefa, w której liczone są dni (domyślnie `Europe/Warsaw`) |
| `SESSION_COOKIE_SECURE` | `true`, gdy aplikacja działa po HTTPS |
| `GEOCODER_URL` | wyszukiwarka podpowiadająca adresy (domyślnie Photon na danych OpenStreetMap); trafia do niej tekst wpisywany w „Location”. Puste = wyłączona |
| `PUSH_CONTACT` | adres (`mailto:...`), pod który Apple, Google lub Mozilla mogą napisać, gdy coś jest nie tak z powiadomieniami |

Praca nad kodem: komendy są w [CLAUDE.md](CLAUDE.md).
