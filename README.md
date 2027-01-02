# Orbit

Self-hosted kalendarz z todosami dla Ciebie i kilku bliskich osób. Dane leżą na Twoim komputerze,
bez telemetrii. Na zewnątrz wychodzą tylko dwie rzeczy: tekst wpisywany w polu miejsca (podpowiedzi
adresów, `GEOCODER_URL=` w `.env` je wyłącza) i zaszyfrowane powiadomienia, jeśli je włączysz.

![Tydzień](docs/week.png)

| Zadania | Telefon |
|---|---|
| ![Zadania](docs/tasks.png) | ![Telefon](docs/phone.png) |

**Co działa:**

- widok dnia, tygodnia i miesiąca, wydarzenia cykliczne, przeciąganie, wyszukiwarka
- szybkie dodawanie jednym zdaniem, po polsku i angielsku („lekarz jutro 9:00”)
- zadania, cele z krokami, proponowane kroki przed egzaminem, jedno przypomniane zadanie dziennie
- powiadomienia na telefonie i komputerze
- kilka kont na jednym serwerze: udostępnianie kalendarza i zaproszenia na wydarzenia
- import plików `.ics`, podgląd w innych kalendarzach, pobranie wszystkich swoich danych
- interfejs po polsku i angielsku, motyw ciemny i jasny, osobny układ na telefon

Dalszy plan: [SPEC.md](SPEC.md), sekcja 9.

## Uruchomienie

Potrzebny jest Docker z Docker Compose.

```bash
cp .env.example .env && ./scripts/bootstrap.sh      # losowe hasło do bazy
docker compose up -d --build                        # baza, API, worker i strona
docker compose exec api python -m app.set_user      # konto (powtórz dla każdej osoby)
docker compose exec api python -m app.sample_data   # opcjonalnie: przykładowe dane na pustym koncie
```

Aplikacja: <http://localhost:8080>, na tym samym komputerze.

**Telefon i inne urządzenia** potrzebują HTTPS (bez niego nie ma powiadomień). Najprościej przez
[Tailscale](https://tailscale.com), prywatną sieć Twoich urządzeń: `tailscale serve --bg 8080`.
Potem ustaw w `.env` `SESSION_COOKIE_SECURE=true` i uruchom `docker compose up -d`. Na iPhonie
dodaj stronę do ekranu głównego, dopiero wtedy da się włączyć powiadomienia.

Jak z niej korzystać: „How it works” na dole paska po lewej (albo klawisz `?`).

Podgląd w Apple Calendar: „Calendar apps” w pasku po lewej tworzy tajny link ICS (tylko do odczytu).

Przeniesienie wydarzeń z innego kalendarza: „Calendar apps” → „Import a file” i plik `.ics` (na Macu: Kalendarz → File → Export → Export).

Statystyki: zakładka „Stats” odlicza czas do wybranych kategorii i wydarzeń oraz liczy, ile razy odbyły się wydarzenia o tym samym tytule, np. siłownia.

## Agenci AI

Agent, który umie wysyłać zapytania HTTP, może korzystać z Twojego kalendarza. „AI agents” w pasku po
lewej → „New agent”: nazwa i to, co wolno (czytać, dodawać, zmieniać, usuwać). Klucz widać tylko raz, a
obok jest adres instrukcji; daj agentowi jedno i drugie. W tym samym oknie zmienisz uprawnienia albo
usuniesz klucz.

Agent działający w chmurze nie widzi Twojego komputera ani sieci Tailscale; zadziała taki, który działa na
jednym z Twoich urządzeń. To, co agent przeczyta z kalendarza, trafia do firmy, która go prowadzi.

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

Czy kopie się robią, mówi `curl http://localhost:8080/api/health`: `"backup":"ok"` to kopia z ostatnich
dwóch dni, `"old"` to starsza, `"none"` to żadna.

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
