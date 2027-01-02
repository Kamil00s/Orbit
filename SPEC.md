# Orbit — self-hosted kalendarz z todosami

Specyfikacja projektu. Drugi plik, `CLAUDE.md`, zawiera reguły pisania kodu.
Nieznane pojęcie? Słownik jest na końcu (sekcja 11).

---

## 1. Co budujemy

Kalendarz hostowany na moim PC, dostępny z każdego mojego urządzenia. **To przede wszystkim kalendarz** — z dodatkowymi funkcjami i todosami, a nie lista zadań z doklejonym widokiem miesiąca.

Ma obsłużyć trzy rodzaje rzeczy:

1. **Ważne terminy** — egzaminy, deadliny, zajęcia.
2. **Rzeczy, o których normalnie nie pamiętam** — odnowić dokument, oddzwonić, zapłacić.
3. **Cele i rzeczy, za które chcę się zabrać**, ale brakuje mi okazji albo motywacji.

Dwa cele równorzędne:

- **Przyjemność używania.** UI ma być świetne; jeśli korzystanie z aplikacji jest pracą, przestanę z niej korzystać.
- **Portfolio.** Repo publiczne (MIT), rozwijane dalej; obca osoba ma je pobrać i uruchomić jedną komendą.

Szczegóły funkcji wyjdą w praniu. Ten dokument ustala kierunek i fundamenty, nie każdy ekran.

---

## 2. Zasady

1. **Kalendarz jest domem.** Inne widoki to dodatki do niego.
2. **Luźny styl: wymagany jest tylko tytuł.** Data, godzina, ważność, tagi — zawsze opcjonalne. Dodanie czegoś trwa kilka sekund.
3. **Aplikacja działa przy niekompletnych danych.** Brak jakiegoś pola nigdy nie blokuje funkcji ani nie wywołuje błędu — funkcja liczy z tego, co jest, albo cicho się nie pokazuje.
4. **Zero bloków czasu.** Aplikacja nigdy sama nie rezerwuje godzin na pracę i nie rozpisuje dnia. Może podpowiedzieć „do kiedy", nigdy „o której". Godziny wpisuję tylko ja.
5. **Wszystko jest jednym rodzajem rzeczy** (jak bloki w Notion). Wydarzenie i zadanie to ten sam „element" z innym typem, a egzamin czy cel to kategoria — jeden model w bazie, jeden komponent w UI.
6. **Spokojny interfejs.** Ciemny motyw domyślnie, dużo oddechu, subtelne animacje, żadnych czerwonych alarmów „ZALEGŁE 47".
7. **Proste rozwiązania, które rozumiem.** Ma to być wzorowy software engineering, ale taki, w którym po tygodniu przerwy rozumiem każdą linijkę (szczegóły w `CLAUDE.md`).
8. **Dane są moje.** Lokalna baza, eksport, backup, zero telemetrii.

---

## 3. Stack

| Warstwa | Technologia | Po co |
|---|---|---|
| Backend | **Python 3.12+**, **FastAPI** | serwer API; sam sprawdza dane i generuje dokumentację |
| Środowisko | **venv + pip + requirements.txt** | standardowe narzędzia, które znam |
| Baza | **PostgreSQL 17** | |
| Dostęp do bazy | **SQLAlchemy 2.0** + **Alembic** | klasy Pythona zamiast ręcznego SQL; wersjonowane zmiany struktury bazy |
| Kształt danych API | **Pydantic v2** | pilnuje, co wchodzi i wychodzi z API |
| Zadania w tle | **zwykła pętla** (`worker.py`) | przypomnienia, bez dodatkowych usług i bibliotek |
| Daty | **python-dateutil** | wydarzenia cykliczne; polskie daty („do piątku") rozpoznają własne wzorce w `domain.py` |
| Frontend | **React 19 + Vite + TypeScript** | |
| Dane we froncie | **TanStack Query** | pobieranie i odświeżanie danych z serwera |
| Wygląd | **zwykły CSS** (kolory w `tokens.css`) | spójny, w pełni kontrolowany wygląd; animacje |
| Przeciąganie | **dnd-kit** | drag & drop w kalendarzu |
| Telefon | **PWA** (własny `sw.js`) | instalacja na iPhonie jak aplikacji, powiadomienia |
| Hosting | **Docker Compose**, **Caddy** | jedno `docker compose up` |
| Jakość | **ruff, mypy, pytest**, **oxlint, Vitest**, GitHub Actions | |

**Czego świadomie nie ma:** samodzielnej rejestracji, ról i uprawnień, synchronizacji z Google Calendar (tylko eksport), AI w aplikacji, aplikacji natywnej, Redisa i Celery, osobnej biblioteki do stanu w React.

---

## 4. Architektura

Cztery kontenery:

| Kontener | Rola |
|---|---|
| `db` | PostgreSQL, dane w `./data/pg` |
| `api` | FastAPI |
| `worker` | ten sam kod co `api`, ale robi rzeczy w tle, np. przypomnienia |
| `web` | Caddy: serwuje frontend i przekazuje `/api` do backendu |

```
backend/
  app/
    main.py, config.py, db.py
    models.py       # tabele (SQLAlchemy)
    schemas.py      # kształt danych API (Pydantic)
    routes.py       # adresy API — cienkie, tylko HTTP
    service.py      # przypadki użycia: „ukończ zadanie", „dodaj wydarzenie"
    repository.py   # zapytania do bazy
    domain.py       # ★ czysta logika: daty, powtarzalność, quick add
    worker.py       # pętla w tle: wysyła przypomnienia
    push.py         # wysyłanie powiadomień do przeglądarek
    places.py       # podpowiadanie adresów
  alembic/  tests/  requirements.txt  requirements-dev.txt
web/
  src/
    routes/  features/  hooks/  api/  styles/
    components/item/       # ★ jeden komponent elementu
    components/calendar/   # siatka kalendarza
    components/ui/         # ogólne klocki: okienko, komunikat błędu
docker/  scripts/  docker-compose.yml  .env.example
README.md  SPEC.md  CLAUDE.md
```

Każda warstwa to jeden plik. Plik zamieniamy w folder dopiero wtedy, gdy urośnie do kilkuset linii — nie na zapas.

Kierunek zależności: `routes → service → repository → baza`. Logika, która coś **liczy lub decyduje**, leży w `domain.py` jako zwykłe funkcje i klasy bez dostępu do bazy — dzięki temu łatwo ją testować i czytać.

---

## 5. Model danych

**Jedna tabela `items` na wszystko.** Rodzaj rzeczy określa pole `type`, a elementy można zagnieżdżać przez `parent_id` (egzamin → etapy przygotowań, cel → kroki).

Dlaczego tak: jeden model oznacza jeden zestaw adresów API, jeden komponent i jeden sposób przeciągania. Zamiana zadania w wydarzenie albo przeciągnięcie zadania na inny dzień to zmiana jednego pola. Koszt: baza sama nie pilnuje, że np. zadanie nie ma godziny — pilnuje tego kod i testy.

| Grupa | Pola | Uwagi |
|---|---|---|
| podstawa | `id`, `type`, `status`, `title`, `notes` | **wymagane tylko `title` i `type`** |
| czas | `starts_at`, `ends_at`, `due_at`, `all_day` | godziny tylko dla rzeczy, które dzieją się o konkretnej porze; `all_day` = wydarzenie na cały dzień: `starts_at` to północ na początku pierwszego dnia, `ends_at` to północ na końcu ostatniego (puste = jeden dzień) |
| miejsce | `location` | zwykły tekst, tylko w wydarzeniach |
| powtarzanie | `rrule`, `skipped_days`, `series_id` | `skipped_days` = dni, w które seria wypada; `series_id` = z której serii pochodzi zmienione wystąpienie |
| struktura | `parent_id`, `hidden_until` | `hidden_until` = do kiedy nie podsuwać tego zadania |
| import | `external_uid` | UID wydarzenia z pliku; dzięki niemu ponowny import nie robi duplikatów |
| właściciel | `owner_id` | |
| dodatki | `category_id`, `importance`, `props` | `props` = luźne pola rzadko używane |
| stan | `completed_at`, `created_at`, `updated_at` | |

Są tylko dwa typy: `event` (wydarzenie z godziną albo na cały dzień) i `task` (zadanie, najwyżej z dniem). Wszystko inne, np. egzamin, deadline, cel albo nawyk, to kategoria.

Przykłady:

| Rzecz | Zapis |
|---|---|
| Wykład w środy 10:00 | `event` + godziny + powtarzanie co tydzień |
| Egzamin 12 lutego | `event` z godziną albo `task` z samym dniem, kategoria „Egzamin” |
| Odnowić legitymację | `task` + `due_at`, reszta pusta |
| Zadzwonić do dziekanatu | `task` bez daty — leży w Inboxie |
| Nauczyć się risotto | `task` bez daty, kategoria „Kiedyś” |
| Wrócić do biegania | `task`, kategoria „Cel”, a pod nim kroki jako dzieci |

Tabele poboczne: `users`, `sessions`, `categories`, `calendar_shares`, `invitations` (kto jest zaproszony na wydarzenie i co odpowiedział), `tags`, `reminders`, `push_subscriptions`.

Trzy rzeczy, na które trzeba uważać:

- **Czas w bazie zawsze w UTC**, ze strefą. Przeliczanie na czas lokalny dopiero przy wyświetlaniu. To najczęstsze źródło błędów w kalendarzach.
- **Usunięcie rodzica nie usuwa dzieci** (`SET NULL`). Skasowanie celu nie może po cichu skasować wszystkiego pod nim.
- **Luźno w bazie, ściśle w API.** Każdy typ ma własny schemat odpowiedzi (wydarzenie zawsze ma godzinę, zadanie nie), dzięki czemu frontend dostaje konkretne typy zamiast „wszystko może być puste".

---

## 6. Funkcje

Kolejność odpowiada ważności. Im niżej, tym bardziej „do doprecyzowania w trakcie".

**Kalendarz.** Widoki dzień, tydzień, miesiąc. Klik w puste miejsce tworzy wydarzenie, przeciąganie przesuwa i zmienia długość. Na górze każdego dnia pasek na rzeczy bez godziny (todosy, terminy) — widać je obok wydarzeń, ale nie udają, że zajmują konkretne godziny.

**Okno dodawania.** Otwiera je przycisk + obok szybkiego dodawania (w kalendarzu i w zadaniach) albo klik w kalendarz. Najpierw tytuł i rodzaj (Event albo Task), potem data z przyciskiem „Tomorrow” i godziny z przyciskiem „All day”. Zamiast tabelki z nazwami pól każda linijka ma ikonę. Godzin aplikacja nie podpowiada.

**Miejsce.** Wydarzenie może mieć miejsce, wpisane dowolnym tekstem. Pod polem jest do pięciu miejsc, które ta osoba wpisywała najczęściej; seria liczy się raz, a „Gym” i „gym” to to samo. Widzą je też goście i osoby oglądające kalendarz, trafia również do linku ICS. W trakcie pisania (od 3 liter) podpowiadają się też prawdziwe adresy i miasta z OpenStreetMap; pyta o nie backend, a gdy wyszukiwarka nie działa albo jest wyłączona, pole przyjmuje dowolny tekst jak zwykle. Otwarcie wydarzenia niczego nie wysyła, mapa otwiera się dopiero po kliknięciu.

**Cały dzień.** Wydarzenie bez godzin (urodziny, wolne) leży w pasku nad godzinami, przed zadaniami, a jego kolor wypełnia tło całego dnia na skali godzin (wydarzenia z godzinami rysują się na nim, klikanie działa jak zwykle). Może się powtarzać i mieć gości.

**Kilka dni.** W oknie wydarzenia są dwa wiersze, „Od” i „Do”, każdy z datą i godziną; ta sama data w obu to jeden dzień. Działa to także dla wydarzeń z godzinami (wtedy godzina końca jest wymagana). Takie wydarzenie widać na każdym z jego dni: w miesiącu i w pasku nad godzinami, nie na skali godzin, bo zasłoniłoby resztę. Z godzinami liczy się od pełnej doby: impreza od 22:00 do 3:00 to dalej jeden wieczór na skali godzin.

**Wydarzenia cykliczne.** Najtrudniejsza część projektu, więc robiona od razu z kalendarzem. Wystąpienia nie są zapisywane w bazie — wylicza się je z reguły w chwili, gdy ktoś otwiera dany tydzień (jedno źródło prawdy, edycja reguły niczego nie rozjeżdża).

| Sytuacja | Zachowanie |
|---|---|
| Zmiana lub usunięcie jednego wystąpienia | wyjątek w regule, seria zostaje |
| „To i wszystkie następne" | stara seria dostaje datę końca, powstaje nowa |
| Zmiana czasu letni/zimowy | zajęcia o 10:00 zostają o 10:00 |
| Seria bez końca | wyliczana tylko dla oglądanego zakresu dat |

**Todosy.** Zadania z terminem albo bez. Bez terminu trafiają do Inboxu. Przeciągnięcie na dzień ustawia termin, a na godzinę zamienia zadanie w wydarzenie o tej godzinie. To samo robi ikona kalendarza przy zadaniu w zakładce Tasks: otwiera okno, w którym wystarczy wpisać godzinę. Kosz przy zadaniu usuwa je od razu, a przez kilka sekund można to cofnąć („Undo”). Tak samo cofa się usunięcie wydarzenia albo jednego wystąpienia cyklicznego; „to i wszystkie przyszłe” nie ma cofania. Niezrobione zadanie po prostu przechodzi na następny dzień — bez alarmu.

**Szybkie dodawanie.** Jedno pole tekstowe, do którego piszę normalnym zdaniem; aplikacja sama rozpoznaje datę i rodzaj rzeczy i pokazuje pod polem, co zrozumiała, zanim nacisnę Enter:

```
egzamin z analizy 12 lutego 9:00
odnowić legitymację do piątku
pn śr pt 7:00 siłownia
zadzwonić do dziekanatu
dentist tomorrow 5pm
```

**Kategorie.** Dodaję je sam, każda ma nazwę i kolor: gotowy albo własny. Element ma najwyżej jedną kategorię i bierze z niej kolor; bez kategorii jest szary. Usunięcie kategorii nie usuwa elementów. Nową mogę dodać prosto z okna elementu. Okno podpowiada najwyżej trzy: najpierw tę, której nazwa jest w tytule, potem używaną przy takim samym tytule, na końcu najczęstsze. Szybkie dodawanie ustawia kategorię samo, ale tylko gdy jej nazwa jest w zdaniu („egzamin z analizy” → „Egzamin”).

**Wspólne kalendarze.** Mogę pokazać swój kalendarz innej osobie z tego samego serwera. Ona widzi moje wydarzenia (nakłada je na swoje albo ogląda osobno), ale nic w nim nie zmienia. Wydarzenia o tej samej porze częściowo na siebie zachodzą, jak karty, więc od razu widać, że plany się pokrywają; po najechaniu karta wychodzi na wierzch i pokazuje godziny. Żeby zrobić coś razem, zaprasza się drugą osobę do wydarzenia. Zadania, terminy i kategorie są zawsze prywatne. Udostępnienie działa w jedną stronę i każda ze stron może je zakończyć.

**Wspólne wydarzenia.** Do wydarzenia zapraszam osoby, z którymi łączy mnie udostępniony kalendarz (w dowolną stronę). Wydarzenie dalej jest jednym wierszem i ma jednego właściciela; zaproszenie to osobny wiersz „kto i co odpowiedział".

| Sytuacja | Zachowanie |
|---|---|
| Zaproszenie czeka | gość widzi je w pasku po lewej, nie w kalendarzu |
| Gość akceptuje | wydarzenie jest w obu kalendarzach; edytuje je tylko właściciel |
| Właściciel zmienia godzinę albo nazwę | gość widzi zmianę, nie musi akceptować ponownie |
| Gość odmawia albo wychodzi później | znika u niego, właściciel widzi `declined` |
| Wydarzenie cykliczne | jedna odpowiedź na całą serię, także na wystąpienia zmienione osobno |
| Kategoria | zostaje prywatna: gość jej nie widzi |
| Notatki | widzi je właściciel i goście; osoba, która tylko ogląda kalendarz, nie |
| Ktoś ogląda kalendarz gościa | nie widzi tam cudzego wydarzenia, na które gość się zgodził |

**Kroki.** Pod zadaniem albo niepowtarzającym się wydarzeniem można dodać kroki (egzamin → przygotowania, cel → kroki). Krok to zwykłe zadanie z polem `parent_id`, jeden poziom w głąb. Pole kroku rozumie datę („przeczytać rozdział 1 do piątku"), a kroki zapisują się od razu, bez „Save". Przy rodzicu widać postęp („1/3"). Krok z datą jest w kalendarzu i na liście zadań, bez daty tylko pod rodzicem. Goście nie widzą kroków. Usunięcie rodzica zostawia kroki, a cofnięcie przypina je z powrotem.

**Terminy i egzaminy.** Odliczanie dni jest w „Następnych wydarzeniach". Gdy tytuł albo kategoria wygląda na egzamin („egzamin", „kolokwium", „exam"…), a do terminu są co najmniej 4 dni, okno proponuje trzy kroki przygotowań z samymi datami: pierwsze przejście materiału, zadania, powtórka dzień przed. Dodaje się je jednym kliknięciem.

**Następne wydarzenia.** W pasku po lewej trzy najbliższe wydarzenia (do 90 dni naprzód) i odliczanie („jutro, 18:00", „za 5 dni"). Wydarzenie cykliczne jest tam raz, a całodniowe zostaje do końca swojego (ostatniego) dnia.

**Szukanie.** Okno z jednym polem („Search" w pasku albo klawisz `/`). Szuka w tytule, miejscu i notatkach moich rzeczy oraz wydarzeń, na które się zgodziłem; najbliższe dzisiaj są pierwsze, najwyżej 50. Polskie znaki nie mają znaczenia: „lodz" znajdzie „Łódź". Wydarzenie cykliczne pojawia się raz, jako najbliższe wystąpienie.

**Rzeczy „kiedyś" i cele.** To zadania bez daty. Raz dziennie zakładka Tasks podsuwa jedną z nich, dodaną najpóźniej wczoraj: losową, ale przez cały dzień tę samą. Trzy reakcje: „dziś" (dostaje dzisiejszą datę), „nie teraz" (wraca najwcześniej za dwa tygodnie), „już nie chcę" (usuwa, można cofnąć). Po odpowiedzi następna jest dopiero jutro. Mądrzejszy wybór dopiero wtedy, gdy okaże się, że to w ogóle pomaga.

**Przypomnienia.** Powiadomienia na telefon i komputer (Web Push), włączane osobno na każdym urządzeniu („Notifications" w pasku). Przed wydarzeniem: 10 minut, 30 minut (domyślnie), godzinę, dzień albo wcale. Zadania z datą i wydarzenia całodniowe: o 9:00 dzień wcześniej i w dniu terminu. Między 22:00 a 7:00 jest cisza; to, co wypadłoby w nocy, przychodzi o 22:00. Wysyła je `worker`: pętla, która co pół minuty sprawdza, co wypadło od ostatniego razu. Po dłuższej przerwie (wyłączony komputer) nadrabia najwyżej godzinę. Treść jest zaszyfrowana, ale przechodzi przez serwery producenta przeglądarki (Apple, Google, Mozilla) — inaczej powiadomień na telefon wysłać się nie da; bez nich reszta aplikacji działa normalnie.

**Odliczanie.** Na górze zakładki „Stats”: ile dni zostało do tego, co ważne, od najbliższego; w ostatniej dobie godziny i minuty. „Choose” wybiera całe kategorie (także rzeczy dodane do nich później) albo pojedyncze wydarzenia i zadania z datą. Pinezka na kafelku (na komputerze widoczna po najechaniu) zdejmuje go z odliczania, a wydarzenie zostaje w kalendarzu; działa też na jedną rzecz z wybranej kategorii, a ponowne wybranie kategorii przywraca wszystko. Zapisujemy tylko wybór (`in_countdown` na elemencie i na kategorii; na elemencie puste = „jak kategoria”), czas liczy się przy wyświetlaniu. Seria jest raz, jako najbliższe wystąpienie, a wybór dotyczy jej całej. Wydarzenie całodniowe zostaje do końca swojego ostatniego dnia; rzeczy minione i zrobione znikają same. Cudzego wydarzenia, na które ktoś mnie zaprosił, wybrać się nie da, a goście nie widzą mojego wyboru.

**Statystyki.** Niżej zakładka „Stats” liczy, ile razy coś się odbyło (np. siłownia): w tym tygodniu, w miesiącu, przez ostatnie 52 tygodnie i ile tygodni z rzędu, do tego słupki z 12 tygodni i mapa dni. Liczą się wydarzenia o tym samym tytule, które już się zaczęły; od dwóch razy w górę. Nic nie jest zapisywane, wszystko wynika z kalendarza, więc wydarzenie, na którym się nie było, wystarczy usunąć (także pojedyncze wystąpienie serii).

**Eksport.** Link z kalendarzem w formacie ICS (do podglądu w kalendarzu iPhone'a) i pełny eksport danych do pliku JSON („Download my data" w tym samym oknie). Link jest gotowy („Calendar apps" w pasku po lewej): tylko do odczytu, zawiera to samo co kalendarz (90 dni wstecz, rok naprzód) bez ukończonych zadań. Aplikacja kalendarza nie umie się zalogować, więc link zawiera tajny klucz; „New link" unieważnia stary.

**Agenci AI.** Agent (np. Muse) korzysta z kalendarza przez to samo API co strona. Zamiast hasła dostaje klucz z okna „AI agents” w pasku po lewej; widać go tylko raz, a w bazie leży tylko jego hash. Każdy agent ma własny klucz z nazwą i zaznaczonymi uprawnieniami: czytanie, dodawanie, zmienianie, usuwanie. Można je zmienić bez wymiany klucza, a usunięcie klucza odcina tylko tego jednego agenta. Zasady i przykłady agent czyta sam spod `/api/agent-guide`. Udostępnianie, eksport, ustawienia i same klucze są zamknięte dla każdego agenta. To uprawnienia programów, nie role ludzi: każda osoba dalej może wszystko w swoim kalendarzu i nic w cudzym.

**Import.** Jednorazowe przeniesienie wydarzeń i zadań z pliku ICS, np. z Kalendarza Apple („Calendar apps" → „Import a file"), razem z miejscem, notatkami i kategorią (brakujące kategorie powstają same). Link i goście z pliku trafiają do notatek. Powtarzanie, którego Orbit nie zna (np. „pierwszy poniedziałek miesiąca”), staje się osobnymi wydarzeniami, najdalej na dwa lata naprzód; ponowny import po czasie dopisze kolejne. Przypomnień nie przenosimy, a to, czego nie da się zapisać, jest wypisane z powodem. To nie jest synchronizacja: późniejsze zmiany w starym kalendarzu nie trafiają do Orbita.

| Sytuacja | Zachowanie |
|---|---|
| Ten sam plik drugi raz | wydarzenia, które już są, zostają bez zmian |
| „10 razy" | seria z datą ostatniego dnia |
| Kilka całych dni (urlop) | jedno wydarzenie całodniowe na kilka dni |
| Powtarzanie, którego nie znamy („drugi wtorek miesiąca") | osobne wydarzenia, najdalej na dwa lata naprzód; lista po imporcie mówi, które to |
| Link i goście | dopisane na końcu notatek |
| Alarmy | nie są przenoszone |

---

## 7. Interfejs

- **Układ:** pasek po lewej (zakładki i kategorie), kalendarz na całej głównej powierzchni. Zadania mają osobną zakładkę. Na telefonie (do 700 px szerokości) zakładki są na dole, reszta paska pod „More”, na start widok dnia, a dni zmienia się przesunięciem palca. Tydzień jest tam listą dni, nad dniem jest pasek z dniami tygodnia, dotknięcie dnia w miesiącu go otwiera, a okna wysuwają się od dołu. Na laptopie dzień, tydzień lub miesiąc zmienia się też przesunięciem dwóch palców w bok na touchpadzie.
- **Bez przewijania.** Na górze nazwa pokazywanego kalendarza. Na komputerze dzień, tydzień i miesiąc zawsze mieszczą się w oknie (na telefonie godziny i lista tygodnia się przewijają, od teraz): godziny i tygodnie dzielą między siebie dostępną wysokość. Noc (23–7) jest schowana; pokazuje ją ☾ albo wydarzenie, które o takiej porze się zaczyna.
- **Język aplikacji:** angielski albo polski, przełącznik w pasku po lewej. Za pierwszym razem taki, jak w przeglądarce; wybór pamięta przeglądarka. Szybkie dodawanie rozumie oba języki naraz, niezależnie od przełącznika.
- **Jeden komponent elementu.** Każdy typ rysuje ta sama rodzina komponentów w trzech wariantach: kafelek na kalendarzu, wiersz na liście, panel szczegółów. Różnice między typami (nazwa, czy ma godzinę) są zapisane w jednej tabeli konfiguracji, nie rozsiane po kodzie.
- **Wygląd:** ciemny motyw domyślny, jasny do włączenia w pasku po lewej (wybór pamięta przeglądarka), jeden kolor akcentu, kolory zdefiniowane w jednym pliku, animacje krótkie i spokojne, zamiast kręcących się kółek — szkielety treści.
- **Szybkość:** kliknięcie „zrobione" działa natychmiast, bez czekania na serwer. Na liście zadań wiersz zostaje jeszcze przez chwilę (iskry, potem odjeżdża), a w kalendarzu kafelek błyska.
- **Klawiatura:** `N` szybkie dodawanie, `T` dziś, `←`/`→` wstecz/dalej, `D`/`W`/`M` widok, `?` przewodnik. Później: paleta poleceń pod `Ctrl+K`.
- **Przewodnik w dymkach:** „How it works” na dole paska po lewej pokazuje po kolei, do czego służą części ekranu. Nowa funkcja = nowy wpis w `tourSteps.ts`.
- **Telefon:** osobno zaprojektowany układ, nie pomniejszony desktop; gesty na liście zadań (palcem w prawo = zrobione, w lewo = jutro).
- **Gdy serwer nie odpowiada** (PC wyłączony), aplikacja mówi to wprost, zamiast pokazywać pustą listę.

---

## 8. Hosting i urządzenia

| Urządzenie | Rola |
|---|---|
| **PC z Ubuntu** | serwer: `docker compose up -d`, tu leżą dane i backupy |
| **ThinkPad z Arch** | programowanie i zwykłe korzystanie przez przeglądarkę |
| **iPhone 13** | aplikacja zainstalowana z Safari na ekranie głównym (PWA) |

**Programowanie lokalne:** w Dockerze działa tylko baza; backend uruchamiam w venv, frontend przez `pnpm dev` — oba odświeżają się same po zmianie kodu.

**Dostęp spoza domu — później.** Najpierw sieć domowa. Docelowo **Tailscale**: prywatna sieć łącząca moje urządzenia, bez wystawiania czegokolwiek na publiczny internet. Uwaga na przyszłość: powiadomienia na iPhonie działają tylko po HTTPS i tylko po dodaniu aplikacji do ekranu głównego — Tailscale daje HTTPS bez konfiguracji.

**Backup:** codzienny zrzut bazy z rotacją 30 dni: `scripts/backup.sh` uruchamiany przez cron, odtwarzanie przez `scripts/restore.sh`. Adres `/api/health` mówi też, czy ostatnia kopia jest świeża (`ok`, `old`, `none`). Odtwarzanie przetestowane na osobnej kopii aplikacji.

**Bezpieczeństwo:** kilka kont zakładanych z terminala, hasło przechowywane jako hash (argon2), sesja w ciasteczku, limit prób logowania, sekrety w `.env` poza repozytorium.

**Dla obcej osoby** uruchomienie ma wyglądać tak — i musi działać na czystej maszynie:

```bash
git clone … && cd orbit
cp .env.example .env && ./scripts/bootstrap.sh    # generuje hasła i klucze
docker compose up -d                               # → http://localhost:8080
```

README: czym to jest, zrzuty ekranu, powyższe komendy, opis konfiguracji. Przykładowe dane dodaje `python -m app.sample_data`, żeby po pierwszym uruchomieniu było co oglądać.

---

## 9. Plan

Każdy etap kończy się czymś, czego da się używać. **Wersja 1.0 = etapy 0–4.**

| Etap | Zakres | Gotowe, gdy |
|---|---|---|
| **0. Fundament** | repo, venv, FastAPI, baza i migracje, React, logowanie, Docker Compose, testy w CI | obca osoba robi `docker compose up` i loguje się do pustej aplikacji |
| **1. Kalendarz** | model `items`, widoki dzień/tydzień/miesiąc, przeciąganie, wydarzenia cykliczne, szybkie dodawanie | zastępuje mi dotychczasowy kalendarz |
| **2. Todosy** | zadania, Inbox, panel „dziś", szczegóły elementu, zagnieżdżanie, prosta lista rzeczy „kiedyś" z losowym podsuwaniem | rzeczy bez godziny mają gdzie mieszkać |
| **3. Terminy** | egzaminy i deadliny, odliczanie, widok „co mnie czeka", proponowane etapy przygotowań | o żadnym terminie nie dowiaduję się za późno |
| **4. Telefon** | PWA, powiadomienia, układ mobilny, eksport ICS, backup, Tailscale | działa na iPhonie i samo przypomina |
| **5. Dalej** | cele z postępem, nawyki, mądrzejsze podsuwanie, statystyki, dopracowanie README i publikacja | — |

---

## 10. Na później: szacowanie wolnego czasu

Pomysł po wersji 1.0: na podstawie danych z kalendarza szacować, ile realnie mam wolnego czasu. Dobre zastosowanie statystyki albo ML — i dobry materiał do portfolio.

Ma sens dopiero po kilku miesiącach używania, gdy w kalendarzu są prawdziwe dane. Samo „doba minus wydarzenia" nie wystarczy, bo kalendarz nie widzi dojazdów, jedzenia ani zmęczenia po zajęciach. Kolejność prób: zwykłe średnie z historii → prosty model → coś bardziej złożonego tylko wtedy, gdy prostsze zawiedzie.

Dane zbierają się same od etapu 1 (zapisujemy, kiedy co zostało zrobione). Nawet ta funkcja niczego nie będzie rezerwować w kalendarzu — odpowiada na pytanie „czy zdążę", nic więcej.

---

## 11. Słownik

**Python i backend**

| Pojęcie | Po ludzku |
|---|---|
| venv | osobny katalog z Pythonem i bibliotekami tylko dla tego projektu |
| API / endpoint | zbiór adresów, pod które frontend wysyła zapytania; endpoint to jeden taki adres |
| FastAPI | biblioteka do pisania API |
| SQLAlchemy (ORM) | pozwala pracować z bazą przez klasy Pythona zamiast ręcznego SQL |
| `relationship` (SQLAlchemy) | pole, pod którym siedzi cały powiązany obiekt: `item.category` zamiast samego numeru |
| warunek zapytania (`ColumnElement`) | kawałek `WHERE` trzymany w zmiennej lub funkcji, np. `is_own(...)`, do użycia w wielu zapytaniach |
| migracja (Alembic) | ponumerowany skrypt zmieniający strukturę bazy, żeby u każdego wyglądała tak samo |
| schemat (Pydantic) | opis kształtu danych wchodzących i wychodzących z API |
| worker | proces działający w tle: wysyła przypomnienia |
| dataclass | klasa do trzymania danych z gotowym konstruktorem i porównywaniem |
| dunder | metoda typu `__eq__`, `__str__`, `__contains__` — Python wywołuje ją sam przy `==`, `print`, `in` |
| dekorator | zapis `@coś` nad funkcją, który ją opakowuje, np. rejestruje jako adres API |
| wstrzykiwanie zależności | obiekt dostaje to, czego potrzebuje (np. bazę), z zewnątrz, zamiast tworzyć to sam — łatwiej testować |
| uvicorn | serwer, który odbiera zapytania z sieci i przekazuje je do aplikacji FastAPI |
| `.env` / pydantic-settings | plik z ustawieniami i hasłami poza repo; pydantic-settings wczytuje go do klasy `Settings` |
| sesja bazy (SQLAlchemy `Session`) | „rozmowa" z bazą na czas jednego zapytania HTTP: zbiera zmiany i zapisuje je przy `commit()` |
| `Depends` (FastAPI) | mówi FastAPI: „przed wywołaniem tej funkcji przygotuj mi to i podaj jako argument" |
| serwis (`service.py`) | jeden przypadek użycia, np. „dodaj element"; decyduje, kiedy zmiany są ostateczne (`commit`) |
| `flush` / `commit` | `flush` wysyła zmiany do bazy, ale można je jeszcze cofnąć; `commit` zatwierdza je na stałe |
| fixture (pytest) | przygotowanie dla testu (np. sesja bazy), które test dostaje, wpisując jego nazwę jako argument |
| `TestClient` | wysyła zapytania do API w teście bez uruchamiania serwera |
| `AwareDatetime` (Pydantic) | data z godziną, która musi mieć podaną strefę czasową; bez strefy API ją odrzuca |
| unia z `discriminator` | „jeden z tych schematów"; Pydantic patrzy na pole `type` i wybiera właściwy |
| `response_model` (FastAPI) | schemat, na który FastAPI zamienia wynik funkcji przed wysłaniem (i wycina resztę pól) |
| `ZoneInfo` | strefa czasowa z Pythona, np. `Europe/Warsaw`; zna daty wszystkich zmian czasu |
| `@pytest.mark.parametrize` | uruchamia ten sam test kilka razy z różnymi danymi |
| `rrulestr` (dateutil) | z tekstu reguły RRULE wylicza konkretne dni, np. wszystkie środy w grudniu |
| `@property` | metoda, którą czyta się jak pole: `item.repeat` bez nawiasów |
| `replace` (dataclasses) | kopia niezmiennej dataclassy ze zmienionymi wybranymi polami |
| wyrażenie regularne (`re`) | wzorzec tekstu, np. „cyfry, dwukropek, cyfry"; szybkie dodawanie szuka nimi godzin i dat |
| `Counter` | słownik z Pythona, który liczy powtórzenia; `most_common(5)` daje pięć najczęstszych |
| `TypeAdapter` (Pydantic) | sprawdzanie danych Pydantikiem dla typu, który nie jest klasą, np. „jeden z tych schematów" |
| `relationship` (SQLAlchemy) | pole, pod którym są powiązane wiersze z innej tabeli: `item.guests` to lista zaproszeń |
| `selectin` / `joined` (SQLAlchemy) | jak dociągnąć powiązane wiersze: jednym dodatkowym zapytaniem / w tym samym zapytaniu |
| `delete-orphan` (SQLAlchemy) | wiersz wyjęty z listy (np. z `item.guests`) jest też kasowany z bazy |
| `dependency_overrides` | podmiana zależności w FastAPI na czas testu, np. bazy prawdziwej na testową |

**Baza i czas**

| Pojęcie | Po ludzku |
|---|---|
| `UniqueConstraint` | baza pilnuje, że taka para wartości wystąpi tylko raz |
| `CASCADE` / `SET NULL` | co zrobić z wierszem, gdy zniknie ten, na który wskazuje: usunąć go też / wyczyścić wskazanie |
| klucz obcy | kolumna wskazująca na inny wiersz; u nas `parent_id` wskazuje rodzica |
| indeks | skorowidz bazy przyspieszający wyszukiwanie |
| JSONB | kolumna na dowolne luźne dane (u nas `props`) |
| transakcja | grupa zmian, która wykona się w całości albo wcale |
| UTC | czas bez stref i zmian czasu; w nim zapisujemy wszystko w bazie |
| DST | zmiana czasu letni/zimowy — klasyczne źródło błędów w kalendarzach |
| `ARRAY` | kolumna Postgresa z listą wartości (u nas `skipped_days`: lista dat) |
| RRULE | standardowy zapis powtarzania, np. „co tydzień w poniedziałek i środę" |
| ICS | standardowy format kalendarza, który rozumie iPhone i Google |
| UID (w ICS) | stały identyfikator wpisu; po nim aplikacja kalendarza wie, że to ten sam wpis, tylko zmieniony |
| icalendar | biblioteka Pythona, która czyta pliki ICS; zna strefy czasowe i łamanie linii, więc nie robimy tego ręcznie |
| RECURRENCE-ID, EXDATE (w ICS) | dzień serii, który zmieniono osobno / który usunięto |
| `webcal:` | początek adresu, który znaczy „zasubskrybuj ten kalendarz"; na iPhonie i Macu otwiera Kalendarz |
| geokoder | wyszukiwarka, która z kawałka tekstu znajduje adres albo miasto (u nas Photon) |
| token w linku | długi losowy klucz w adresie zamiast logowania; kto zna link, ten ma dostęp |
| klucz API / nagłówek `Authorization: Bearer` | losowy klucz, którym program (np. agent AI) przedstawia się w każdym zapytaniu, zamiast logować się hasłem |
| SVG | obrazek zapisany jako tekst (linie i kształty), ostry w każdym rozmiarze; tak zrobione są logo i ikony |
| mapa aktywności (heatmap) | kwadracik na każdy dzień, tym mocniejszy kolor, im więcej razy coś się odbyło |
| `--index` w CSS | własna zmienna ustawiana z Reacta; dzięki niej każdy słupek rusza chwilę po poprzednim |
| PWA, manifest | strona, którą można dodać do ekranu telefonu jak aplikację; plik manifestu podaje jej nazwę, ikonę i to, że ma się otwierać na pełnym ekranie |
| safe area | miejsce, które iPhone zabiera na zegar i pasek na dole; CSS zna je jako `env(safe-area-inset-…)` |
| Fontsource | czcionka jako paczka pnpm; wysyła ją nasz serwer, a nie Google |

**Frontend**

| Pojęcie | Po ludzku |
|---|---|
| komponent | kawałek interfejsu zamknięty w funkcji, np. kafelek wydarzenia |
| props | dane przekazywane komponentowi, jak argumenty funkcji |
| hook | funkcja `use…` trzymająca logikę poza komponentem |
| TanStack Query | biblioteka pobierająca dane z serwera i pilnująca ich aktualności |
| optimistic update | pokazanie efektu kliknięcia od razu, zanim serwer odpowie |
| OpenAPI / generowany klient | opis API tworzony automatycznie przez FastAPI; z niego powstają typy dla frontendu, więc obie strony nie mogą się rozjechać |
| zmienna CSS | nazwana wartość, np. `--color-accent`; zmiana w jednym miejscu zmienia całą aplikację |
| PWA | strona, którą da się zainstalować na telefonie jak aplikację |
| Vite | narzędzie, które w trakcie pracy serwuje frontend i odświeża go po zapisaniu pliku, a na koniec buduje gotowe pliki |
| proxy w Vite | `pnpm dev` przekazuje zapytania `/api/...` do backendu, więc frontend i API mają jeden adres i nie trzeba ustawiać CORS |
| query key / mutacja | nazwa danych w pamięci TanStack Query (`['items']`) / operacja zmieniająca dane na serwerze (np. dodanie) |
| `invalidateQueries` | oznacza dane jako nieaktualne, a TanStack Query sam pobiera je ponownie |
| Vitest, jsdom | uruchamia testy frontendu; jsdom udaje przeglądarkę, żeby dało się renderować komponenty bez niej |
| stub (`vi.stubGlobal`) | podmiana prawdziwej funkcji (np. `fetch`) na udawaną na czas testu |
| optimistic update: wycofanie | gdy serwer odmówi, wraca zapamiętana stara lista (`onError` w mutacji) |
| `<details>` | wbudowane w przeglądarkę „kliknij, żeby rozwinąć" |
| dnd-kit: draggable / droppable | co można chwycić / na co można upuścić; `DndContext` łączy jedno z drugim |
| `DragOverlay` (dnd-kit) | kopia przeciąganej rzeczy, która podąża za kursorem nad całą stroną |
| debounce | poczekaj, aż ktoś skończy pisać, zamiast pytać serwer po każdej literze |
| `getQueriesData` / `setQueriesData` | odczyt / zmiana wielu zapamiętanych list naraz, np. tygodnia i miesiąca |
| `useQueries` | `useQuery` dla listy: kilka zapytań naraz, każde pamiętane osobno |
| `refetchInterval` | TanStack Query sam pyta serwer co podany czas |
| `localStorage` | mała pamięć przeglądarki, przetrwa odświeżenie strony |
| `sessionStorage` | jak `localStorage`, ale znika po zamknięciu karty |
| `useLayoutEffect` | jak `useEffect`, ale zanim przeglądarka narysuje ekran; do mierzenia położenia elementów |
| `data-…` (HTML) | własny atrybut elementu, np. `data-tour="calendar"`; po nim przewodnik znajduje, co podświetlić |
| `<dialog>` / `showModal()` | okienko wbudowane w przeglądarkę; samo obsługuje Escape i pilnuje fokusu |
| `popover` (HTML) | małe okienko wbudowane w przeglądarkę, zawsze na wierzchu; samo zamyka się po Escape i kliknięciu obok |
| anchor positioning (CSS) | przyklejenie jednego elementu do drugiego, np. mini kalendarza pod polem z datą, bez liczenia pozycji w JavaScripcie |
| `scroll-snap` (CSS) | przewijana lista zawsze zatrzymuje się równo na elemencie; tak działają kółka z godziną |
| `useId` | unikalny identyfikator z Reacta, np. żeby przycisk wskazał swoje okienko |
| `useRef` | uchwyt do prawdziwego elementu strony, gdy trzeba wywołać coś poza Reactem (np. przewinięcie) |
| type guard (`item is TimedItem`) | funkcja-sprawdzian, po której TypeScript wie, jaki to dokładnie typ |
| `aria-pressed`, `aria-label` | opis przycisku dla czytników ekranu („wciśnięty", „Next month"); CSS też może go użyć do podświetlenia |
| `stopPropagation` | „to kliknięcie już obsłużone": nie przekazuj go do elementu pod spodem |
| `@container` (CSS) | reguła zależna od wielkości elementu, nie całego okna (tym jest `@media`) |
| `ResizeObserver` | przeglądarka sama mówi, gdy element zmieni rozmiar |
| CSS Grid | układ strony w kolumnach i wierszach; z niego zbudowany jest tydzień |
| oxlint | szybki linter JS/TS, który podsuwa generator Vite; ten sam rodzaj reguł co ESLint |

**Hosting i jakość**

| Pojęcie | Po ludzku |
|---|---|
| kontener / obraz | spakowane środowisko z kodem i wszystkim, czego potrzebuje; działa wszędzie tak samo |
| Docker Compose | plik opisujący kilka kontenerów i jedna komenda, która je uruchamia |
| Dockerfile | przepis na obraz: z jakiego obrazu startujemy, co kopiujemy, co instalujemy, co uruchamiamy |
| budowanie wieloetapowe | Dockerfile z dwoma etapami: pierwszy (Node) buduje frontend, do drugiego (Caddy) trafiają tylko gotowe pliki |
| healthcheck / `depends_on` | komenda sprawdzająca, czy kontener jest gotowy / „uruchom mnie po tamtym" (u nas: API czeka, aż baza przyjmuje połączenia) |
| Caddy (reverse proxy) | serwer „z przodu": podaje frontend i przekazuje zapytania do backendu |
| cron | część Linuksa, która uruchamia komendy o ustalonej porze (u nas: backup o 3:00) |
| `pg_dump` / `pg_restore` | narzędzia Postgresa: zapis całej bazy do pliku / odtworzenie bazy z pliku |
| `Cache-Control: no-cache` | „trzymaj kopię, ale za każdym razem zapytaj, czy się zmieniła”; dzięki temu telefon po aktualizacji nie pokazuje starej wersji |
| `position: sticky` | element przewija się razem z resztą, ale zatrzymuje się przy krawędzi (u nas: „Save” na dole okna) |
| `isolation: isolate` (CSS) | zamyka element w osobnej warstwie: `z-index` w środku liczy się tylko w środku, więc nic nie wyjdzie ponad menu |
| HTTPS | szyfrowane połączenie; wymagane m.in. do powiadomień |
| Tailscale | prywatna sieć między moimi urządzeniami, bez wystawiania czegokolwiek publicznie |
| hash hasła | hasło zapisane w postaci, z której nie da się go odczytać |
| sesja | losowy identyfikator w ciasteczku, po którym serwer rozpoznaje zalogowanego |
| argon2 | algorytm haszowania haseł, celowo wolny i pamięciożerny, żeby zgadywanie haseł trwało latami |
| ciasteczko `HttpOnly` / `SameSite` | JavaScript na stronie nie może go odczytać / przeglądarka nie dołącza go do zapytań wysłanych z innych stron |
| GET / POST / PUT / DELETE | rodzaj zapytania: pobierz / dodaj / zastąp całość / usuń |
| 404 / 409 | kody HTTP: „nie ma takiej rzeczy" (albo nie jest Twoja) / „to już istnieje" |
| 401 / 429 | kody HTTP: „nie jesteś zalogowany" / „za dużo prób, poczekaj" |
| lint (ruff, oxlint) | automatyczne wytykanie typowych błędów i niechlujstwa |
| mypy | sprawdza, czy typy w Pythonie się zgadzają, bez uruchamiania kodu |
| bootstrap | skrypt jednorazowej konfiguracji przy pierwszym uruchomieniu |
| CI (GitHub Actions) | automat uruchamiający testy przy każdym wrzuceniu kodu |
| słownik tłumaczeń (`pl.ts`) | zwykły obiekt: angielski tekst → polski; funkcja `t()` wybiera właściwy |
| Web Push | powiadomienia ze strony: serwer wysyła wiadomość do producenta przeglądarki, a ten ją dostarcza |
| service worker (`sw.js`) | mały program, który przeglądarka trzyma także po zamknięciu strony; pokazuje powiadomienia |
| klucze VAPID | podpis serwera pod powiadomieniami, żeby nikt inny nie mógł ich wysyłać |
| healthcheck | polecenie, którym Docker sprawdza, czy kontener już działa; na to czeka `worker` |
| klucz obcy do tej samej tabeli (`parent_id`) | wiersz wskazuje inny wiersz tej samej tabeli; tak krok zna swój cel |
