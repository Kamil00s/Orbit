export type TourStep = {
  target: string | null // which element it points at: its data-tour attribute; null = none
  title: string
  text: string
  needsKeyboard?: boolean // left out on a phone
}

/** What the bubbles say, in order. A new bubble = a new entry here. */
export const TOUR_STEPS: TourStep[] = [
  {
    target: null,
    title: 'Welcome to Orbit',
    text: 'A short look around. “Next” leads through the bubbles, “Skip” ends at any moment.',
  },
  {
    target: 'quick-add',
    title: 'Quick add',
    text:
      'Write a sentence in Polish, like “lekarz jutro 9:00” or “pn śr pt 7:00 siłownia”. ' +
      'Below the field you see what Orbit understood; “Add” saves it. The + opens a window ' +
      'with all the fields.',
  },
  {
    target: 'navigation',
    title: 'Moving around',
    text: 'Go back, forward or to today, and choose a day, a week or a month.',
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
      'Tasks and all-day events wait above the hours. Tick a task when it’s done, or drag it ' +
      'down onto an hour to make it an event. The moon ☾ shows the night hours.',
  },
  {
    target: 'tabs',
    title: 'Tasks',
    text:
      'The Tasks tab lists everything without an hour, also things with no date at all. The ' +
      'small calendar next to a task turns it into an event. ' +
      'Deleted something by mistake? For a few seconds you can undo it.',
  },
  {
    target: 'tabs',
    title: 'Stats',
    text:
      'How many times you were at the gym? Orbit counts past events with the same title. If you ' +
      'didn’t go, delete that one event and it won’t count.',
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
      'Open an event and tick people under Invite. Invitations to you show up next to ' +
      'the tabs. After “Accept” the event is in both calendars, but only its owner can edit it.',
  },
  {
    target: 'categories',
    title: 'Categories',
    text: 'Exam, Home, Gym… Add your own with + and give it a color. Its events and tasks take that color.',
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
      '?: this guide.',
  },
]
