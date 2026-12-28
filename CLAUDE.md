# CLAUDE.md

**Orbit** — self-hosted kalendarz z todosami. FastAPI + React + PostgreSQL w Dockerze, kilka kont (np. rodzina) na jednym serwerze.
Co budujemy i w jakiej kolejności: `SPEC.md` (przeczytaj przed pracą nad nowym etapem).

## Najważniejsze: autor ma rozumieć cały kod

Przy dodaniu nowego pliku/ funkcji dodaj mi też komendę jak sprawdzić jej działanie

Właściciel repo zna Pythona i podstawy Reacta, wielu pojęć dopiero się uczy. To projekt do portfolio, więc musi umieć wyjaśnić każdą linijkę.

- **Proste i oczywiste zawsze wygrywa z krótkim i sprytnym.** Jeśli rozwiązania nie da się wytłumaczyć w dwóch zdaniach, wybierz inne.
- Nowe pojęcie lub biblioteka → wyjaśnij w odpowiedzi po ludzku i dopisz jedną linijkę do słownika w `SPEC.md`.
- Nieoczywista konstrukcja → krótki komentarz „co i dlaczego" przy pierwszym użyciu.
- Po większym kawałku pracy napisz 2–3 zdania o tym, jak to działa i dlaczego tak.
- Nie dodawaj bibliotek, warstw ani abstrakcji „na przyszłość". Wyodrębniaj dopiero przy trzecim powtórzeniu.

## Komendy

```bash
docker compose up -d db                       # sama baza do pracy lokalnej

cd backend && source .venv/bin/activate       # backend zawsze w venv
pip install -r requirements.txt -r requirements-dev.txt
uvicorn app.main:app --reload
alembic revision --autogenerate -m "opis" && alembic upgrade head
ruff check . && mypy app && pytest -q
python -m app.worker                          # przypomnienia (osobny terminal, obok uvicorn)
python -m app.set_user                        # utwórz użytkownika / zmień hasło
python -m app.sample_data                     # przykładowe dane na pustym koncie

cd web && pnpm dev                            # frontend
pnpm lint && pnpm typecheck && pnpm test
pnpm gen:api                                  # typy z API — po każdej zmianie schematów

docker compose up -d --build                  # całość jak na serwerze
docker compose exec api python -m app.set_user   # użytkownik w Dockerze
./scripts/backup.sh                           # zrzut bazy do backups/
./scripts/restore.sh backups/<plik>.dump      # odtworzenie bazy z pliku
```

Zależności Pythona dopisuj do `requirements*.txt` ręcznie, z wersją (`==`). Nie używaj `pip freeze >`.

## Reguły projektu

1. **Zero bloków czasu.** Kod nigdy sam nie ustawia `starts_at`/`ends_at`; godzinę wybiera użytkownik (wpisuje ją albo upuszcza coś na godzinie). Automatyczne propozycje operują wyłącznie na dacie dziennej (`due_at`).
2. **Wymagany jest tylko tytuł.** Żadnych innych pól obowiązkowych. Każda funkcja musi działać, gdy pola opcjonalne są puste — i mieć na to test.
3. **Jedna tabela `items`, jeden komponent elementu.** Są tylko dwa typy: `event` i `task`. Inny rodzaj rzeczy (egzamin, cel) to kategoria, nie nowy typ. Nie twórz nowej tabeli, osobnych endpointów ani osobnego komponentu. `if (item.type === …)` w JSX to sygnał, że czegoś brakuje w konfiguracji.
4. **Warstwy:** `routes.py → service.py → repository.py → baza`, każda warstwa w jednym pliku (folder dopiero, gdy plik urośnie do kilkuset linii). Router nie dotyka bazy. Wszystko, co liczy lub decyduje, leży w `backend/app/domain.py` — bez bazy, bez sieci, a aktualny czas przychodzi jako argument (nie `datetime.now()` w środku).
5. **Czas:** w bazie zawsze UTC ze strefą; na czas lokalny przeliczamy tylko przy wyświetlaniu. Granice dnia liczone w strefie użytkownika. Wszystko, co operuje na dniach, ma test na zmianę czasu.
6. **Wydarzenia cykliczne wyliczamy przy odczycie** z reguły `rrule`. Nie zapisujemy wystąpień w bazie. Zmiana jednego wystąpienia to wyjątek w regule.
7. **API:** osobny schemat Pydantic dla każdego typu elementu (wydarzenie ma początek wymagany, także całodniowe; zadanie nie ma go wcale). Typy we froncie są generowane z API (`pnpm gen:api`), nigdy pisane ręcznie.
8. **Baza:** usunięcie rodzica nie usuwa dzieci (`SET NULL`) · typy i statusy to zwykły tekst sprawdzany w Pythonie · zmiany struktury tylko przez migracje Alembic.
9. **Każdy ma swoje dane.** Każde zapytanie o elementy i kategorie filtruje po `owner_id`; cudza rzecz to 404, jakby nie istniała. Udostępniane są tylko wydarzenia, reszta jest prywatna. Nikt nie zapisuje w cudzym kalendarzu: do wydarzenia można tylko zaprosić, a gość sam akceptuje.

## Python

Używamy klas, dunderów i dekoratorów tam, gdzie **poprawiają czytelność w miejscu użycia**:

- **Klasa**, gdy coś ma stan albo reguły do pilnowania (`TimeSlot`, `ItemService`). **Funkcja**, gdy z wejścia powstaje wyjście. Klasa z jedną metodą i bez stanu powinna być funkcją. Bez `Manager`, `Helper`, `Utils`.
- **Wartości domenowe jako niezmienne dataclassy z dunderami** — wzorzec:

```python
@dataclass(frozen=True, order=True)
class TimeSlot:
    start: datetime
    end: datetime

    def __post_init__(self) -> None:                 # pilnuje poprawności przy tworzeniu
        if self.end <= self.start:
            raise ValueError("koniec musi być po początku")

    def __contains__(self, moment: datetime) -> bool:   # pozwala pisać: moment in slot
        return self.start <= moment < self.end

    def __str__(self) -> str:                        # czytelne w logach i testach
        return f"{self.start:%H:%M}–{self.end:%H:%M}"
```

- **Dundery tylko znane i w naturalnym znaczeniu:** `__init__`, `__post_init__`, `__str__`, `__repr__`, `__eq__`, `__lt__`, `__len__`, `__iter__`, `__contains__`. Bez metaklas, `__getattr__` i operatorów o własnym znaczeniu.
- **Dekoratory do spraw technicznych** (adres API, wymaganie logowania, zadanie cykliczne), nigdy do reguł aplikacji. Krótkie, z `functools.wraps`.
- **Serwisy dostają zależności w konstruktorze** (repozytorium, zegar) — w testach podstawiamy inne.
- Pełne adnotacje typów. Własne wyjątki zamieniane na odpowiedź HTTP w jednym miejscu. Nigdy `except Exception: pass`. Ustawienia tylko przez `app/config.py`.

## React

- **Komponent rysuje, hook pobiera i liczy.** Komponent dostaje dane w propsach i zgłasza zdarzenia przez callbacki.
- **Dane z serwera: TanStack Query. Stan lokalny: `useState`.** Żadnej dodatkowej biblioteki do stanu.
- `useEffect` tylko do rzeczy spoza Reacta (klawiatura, powiadomienia). Wartości wynikające z propsów licz w trakcie renderu.
- Context wyłącznie na motyw i sesję. Bez `useMemo`/`useCallback` na zapas.
- Jeden komponent w pliku, do ~150 linii. `key` to `id` z bazy. Nazwy mówią, co to jest (`ItemChip`, `useWeekItems`).
- Kolory wyłącznie ze zmiennych w `styles/tokens.css` (wyjątek: własny kolor kategorii to dane użytkownika). Kolor elementu oznacza kategorię, nie typ. Animacje 150–250 ms.
- Każdy widok ma zaprojektowane stany: ładowanie, pusto, błąd, serwer niedostępny.
- Kod, nazwy i commity po angielsku. Teksty w aplikacji po angielsku i polsku: w kodzie `t('English text')`, tłumaczenie w `web/src/language/pl.ts` (bez niego TypeScript zgłosi błąd). Dokumenty (`SPEC.md`, `CLAUDE.md`) po polsku.

## Testy

- Każda funkcja w `domain.py` ma testy, w tym: zmiana czasu, północ, puste pola opcjonalne, pusty kalendarz.
- Zapytania do bazy testujemy na prawdziwym Postgresie, nie na atrapach.
- Przed zgłoszeniem, że gotowe: lint, typy i testy przechodzą po obu stronach.

## Czego nie robić

- Automatycznego planowania dnia, szukania wolnych okien, szacowania wolnego czasu (to osobny etap po 1.0 — `SPEC.md`, sekcja 10).
- Ról, poziomów uprawnień, samodzielnej rejestracji. Redisa, Celery.
- Zewnętrznych usług, bez których aplikacja nie działa. Telemetrii i analityki.
- Wystawiania czegokolwiek na publiczny internet.
- Commitowania `.env`, `data/`, `backups/`, `.venv`, `node_modules`.
