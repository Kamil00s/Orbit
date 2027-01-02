import { LANGUAGE } from '../../language/language'

export type TourStep = {
  target: string | null // which element it points at: its data-tour attribute; null = none
  title: string
  text: string
  needsKeyboard?: boolean // left out on a phone
}

/** What the bubbles say, in order. A new bubble = a new entry in both lists. These texts are
 * long, so they are here next to each other and not in language/pl.ts. */
export const ENGLISH_STEPS: TourStep[] = [
  {
    target: null,
    title: 'Welcome to Orbit',
    text: 'A short look around. “Next” leads through the bubbles, “Skip” ends at any moment.',
  },
  {
    target: 'quick-add',
    title: 'Quick add',
    text:
      'Write a sentence, like “dentist tomorrow 9:00” or “Mon Wed Fri 7:00 gym”; Polish works ' +
      'too. ' +
      'Below the field you see what Orbit understood; “Add” saves it. The + opens a window ' +
      'with all the fields.',
  },
  {
    target: 'navigation',
    title: 'Moving around',
    text:
      'Go back, forward or to today, and choose a day, a week or a month. You can also swipe ' +
      'sideways: with a finger on a phone, with two fingers on a touchpad.',
  },
  {
    target: 'calendar',
    title: 'Your calendar',
    text:
      'Click an empty place to add something, click an event to edit it. Drag an event to move ' +
      'it. In the day and week views, drag its bottom edge to change how long it takes.',
  },
  {
    target: 'day-strip',
    title: 'Things without an hour',
    text:
      'Tasks, all-day events and those that take several days wait above the hours. Tick a task ' +
      'when it’s done, or drag it down onto an hour to make it an event. The ' +
      'moon ☾ shows the night hours.',
  },
  {
    target: 'tabs',
    title: 'Tasks',
    text:
      'The Tasks tab lists everything without an hour, also things with no date at all. The ' +
      'small calendar next to a task turns it into an event, the bin deletes it. ' +
      'Deleted something by mistake? For a few seconds you can undo it.',
  },
  {
    target: 'tabs',
    title: 'Goals and exams',
    text:
      'Open a task or an event to add steps under it. Before an exam Orbit suggests a few, with ' +
      'days. Once a day it also reminds you of one task without a date. On a phone swipe a task: ' +
      'right = done, left = tomorrow.',
  },
  {
    target: 'tabs',
    title: 'Stats',
    text:
      'Choose a category or single events, and see how much time is left to them. Below: how many ' +
      'times you were at the gym? Orbit counts past events with the same title. If you ' +
      'didn’t go, delete that one event and it won’t count.',
  },
  {
    target: 'tabs',
    title: 'Search',
    text: 'Finds anything by its title, location or notes, also things from long ago.',
  },
  {
    target: 'next-events',
    title: 'Next events',
    text: 'What is coming and in how many days. Something that repeats is here only once.',
  },
  {
    target: 'calendars',
    title: 'Shared calendars',
    text:
      'Use + to show your calendar to someone else on this server. They see only events, ' +
      'not tasks. Tick a person to lay their calendar over yours.',
  },
  {
    target: 'tabs', // the Invitations button appears next to them
    title: 'Events together',
    text:
      'Open an event and click people next to Invite. Invitations to you show up next to ' +
      'the tabs. After “Accept” the event is in both calendars, but only its owner can edit it.',
  },
  {
    target: 'categories',
    title: 'Categories',
    text: 'Exam, Home, Gym… Add your own with + and give it a color. Its events and tasks take that color.',
  },
  {
    target: 'notifications',
    title: 'Notifications',
    text: 'Orbit can remind you before an event and before the day of a task. Turn it on separately on every device.',
  },
  {
    target: 'calendar-apps',
    title: 'Apple Calendar and others',
    text:
      '“Calendar apps” makes a secret link to see your Orbit calendar in another app. There you can only ' +
      'read it; changes are made in Orbit.',
  },
  {
    target: null,
    title: 'Keyboard',
    needsKeyboard: true,
    text:
      'N: quick add · T: today · ← →: back and forward · D, W, M: day, week, month · ' +
      '/: search · ?: this guide.',
  },
]

export const POLISH_STEPS: TourStep[] = [
  {
    target: null,
    title: 'Witaj w Orbicie',
    text: 'Krótkie oprowadzenie. „Dalej” prowadzi przez dymki, „Pomiń” kończy w każdej chwili.',
  },
  {
    target: 'quick-add',
    title: 'Szybkie dodawanie',
    text:
      'Napisz zwykłe zdanie, np. „lekarz jutro 9:00” albo „pn śr pt 7:00 siłownia”; angielski też ' +
      'działa. Pod polem ' +
      'widzisz, co Orbit zrozumiał; „Dodaj” to zapisuje. Plus otwiera okno ze wszystkimi polami.',
  },
  {
    target: 'navigation',
    title: 'Poruszanie się',
    text:
      'Przejdź wstecz, dalej albo do dziś i wybierz dzień, tydzień lub miesiąc. Możesz też ' +
      'przesunąć w bok: palcem na telefonie, dwoma palcami na touchpadzie.',
  },
  {
    target: 'calendar',
    title: 'Twój kalendarz',
    text:
      'Kliknij puste miejsce, żeby coś dodać, a wydarzenie, żeby je zmienić. Przeciągnij je, ' +
      'żeby je przenieść. W widoku dnia i tygodnia przeciągnij dolną krawędź, żeby zmienić długość.',
  },
  {
    target: 'day-strip',
    title: 'Rzeczy bez godziny',
    text:
      'Zadania oraz wydarzenia całodniowe i kilkudniowe czekają nad godzinami. Odhacz zrobione zadanie albo ' +
      'przeciągnij je na godzinę, żeby stało się wydarzeniem. Księżyc ☾ pokazuje godziny nocne.',
  },
  {
    target: 'tabs',
    title: 'Zadania',
    text:
      'W zakładce Zadania jest wszystko bez godziny, także rzeczy bez daty. Mały kalendarz przy ' +
      'zadaniu zamienia je w wydarzenie, a kosz je usuwa. Coś zniknęło przez pomyłkę? ' +
      'Przez kilka sekund możesz to cofnąć.',
  },
  {
    target: 'tabs',
    title: 'Cele i egzaminy',
    text:
      'Otwórz zadanie albo wydarzenie, żeby dodać pod nim kroki. Przed egzaminem Orbit sam ' +
      'proponuje kilka, z datami. Raz dziennie przypomina też jedno zadanie bez daty. Na telefonie ' +
      'przesuń zadanie: w prawo = zrobione, w lewo = jutro.',
  },
  {
    target: 'tabs',
    title: 'Statystyki',
    text:
      'Wybierz kategorię albo pojedyncze wydarzenia i zobacz, ile czasu do nich zostało. Niżej: ' +
      'ile razy byłeś/aś na siłowni? Orbit liczy minione wydarzenia o tym samym tytule. Jeśli ' +
      'któreś się nie odbyło, usuń je, a nie będzie liczone.',
  },
  {
    target: 'tabs',
    title: 'Szukaj',
    text: 'Znajduje wszystko po tytule, miejscu albo notatce, także rzeczy sprzed dawna.',
  },
  {
    target: 'next-events',
    title: 'Następne wydarzenia',
    text: 'Co się zbliża i za ile dni. To, co się powtarza, jest tu tylko raz.',
  },
  {
    target: 'calendars',
    title: 'Wspólne kalendarze',
    text:
      'Plusem pokażesz swój kalendarz innej osobie z tego serwera. Zobaczy tylko wydarzenia, ' +
      'bez zadań. Zaznacz osobę, żeby nałożyć jej kalendarz na swój.',
  },
  {
    target: 'tabs',
    title: 'Wspólne wydarzenia',
    text:
      'Otwórz wydarzenie i kliknij osoby obok „Zaproś”. Zaproszenia dla Ciebie pojawiają się przy ' +
      'zakładkach. Po „Przyjmij” wydarzenie jest w obu kalendarzach, ale zmienia je tylko właściciel.',
  },
  {
    target: 'categories',
    title: 'Kategorie',
    text: 'Egzamin, Dom, Siłownia… Dodaj własne plusem i nadaj im kolor. Wydarzenia i zadania go przejmą.',
  },
  {
    target: 'notifications',
    title: 'Powiadomienia',
    text: 'Orbit może przypomnieć o wydarzeniu i o terminie zadania. Włącz to osobno na każdym urządzeniu.',
  },
  {
    target: 'calendar-apps',
    title: 'Kalendarz Apple i inne',
    text:
      '„Inne kalendarze” tworzą tajny link, dzięki któremu zobaczysz Orbita w innej aplikacji. Tam ' +
      'możesz tylko czytać, a zmiany robisz w Orbicie.',
  },
  {
    target: null,
    title: 'Klawiatura',
    needsKeyboard: true,
    text:
      'N: szybkie dodawanie · T: dziś · ← →: wstecz i dalej · D, W, M: dzień, tydzień, miesiąc · ' +
      '/: szukaj · ?: ten przewodnik.',
  },
]

export const TOUR_STEPS = LANGUAGE === 'pl' ? POLISH_STEPS : ENGLISH_STEPS
