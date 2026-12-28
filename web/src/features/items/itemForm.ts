import type { Item, ItemCreate, ItemType, Repeat, SuggestionCreate } from '../../api/client'
import { addDays, fromDayString, toDayString, toTimeString, weekdayOf } from '../../components/calendar/days'
import { isTimed } from '../../components/item/itemTime'
import { moveWeekday, type Frequency } from '../../components/item/repeat'

/** What the form holds. Everything is text, like in HTML inputs; empty text = not filled in. */
export type ItemForm = {
  type: ItemType
  title: string
  categoryId: string // id as text, because <select> holds text
  personId: string // whose calendar to put it in; empty = mine
  day: string // 2026-11-24
  allDay: boolean // an event without hours
  startTime: string // 10:00
  endTime: string
  location: string
  frequency: Frequency | '' // how it repeats; empty = it doesn't
  interval: string // 2 = every second week
  weekdays: number[] // 0 = Monday
  until: string // 2027-01-31
  guestIds: number[] // who is invited
}

export const EMPTY_FORM: ItemForm = {
  type: 'task',
  title: '',
  categoryId: '',
  personId: '',
  day: '',
  allDay: false,
  startTime: '',
  endTime: '',
  location: '',
  frequency: '',
  interval: '1',
  weekdays: [],
  until: '',
  guestIds: [],
}

/** Clicked an hour in the calendar -> an event at that hour. */
export function formForTime(moment: Date): ItemForm {
  return {
    ...EMPTY_FORM,
    type: 'event',
    day: toDayString(moment),
    startTime: toTimeString(moment),
  }
}

/** The + button -> an event on that day; the hour is still to be chosen. */
export function formForEvent(day: Date): ItemForm {
  return { ...EMPTY_FORM, type: 'event', day: toDayString(day) }
}

/** Clicked the strip above the hours -> a task for that day. */
export function formForDay(day: Date): ItemForm {
  return { ...EMPTY_FORM, day: toDayString(day) }
}

/** Clicked an existing item -> the form filled with what it has now. */
export function formForItem(item: Item): ItemForm {
  const form = {
    ...EMPTY_FORM,
    type: item.type,
    title: item.title,
    categoryId: item.category === null ? '' : String(item.category.id),
  }
  if (!isTimed(item)) return { ...form, day: item.due_at ?? '' }

  const start = new Date(item.starts_at)
  const { repeat } = item
  return {
    ...form,
    frequency: repeat?.frequency ?? '', // ?. = undefined when it doesn't repeat
    interval: String(repeat?.interval ?? 1),
    weekdays: repeat?.weekdays ?? [],
    until: repeat?.until ?? '',
    guestIds: item.guests.map((guest) => guest.user.id),
    day: toDayString(start),
    allDay: item.all_day,
    location: item.location ?? '',
    startTime: item.all_day ? '' : toTimeString(start), // unticking "all day" asks for an hour
    endTime: item.ends_at === null ? '' : toTimeString(new Date(item.ends_at)),
  }
}

/** A task to be put in the calendar -> an event on its day; the hour is still to be chosen.
 * No day, or a day that has passed -> today. */
export function formForPlanning(item: Item, now: Date): ItemForm {
  const form = formForItem(item)
  const today = toDayString(now)
  return { ...form, type: 'event', day: form.day > today ? form.day : today }
}

/** The same form on another day. A weekly event moves its weekday too. */
export function withDay(form: ItemForm, day: string): ItemForm {
  if (form.day === '' || day === '') return { ...form, day }
  const weekdays = moveWeekday(form.weekdays, fromDayString(form.day), fromDayString(day))
  return { ...form, day, weekdays }
}

/** Chosen weekdays. The event's own day always counts, so it can't be left out. */
export function formWeekdays(form: ItemForm): number[] {
  if (form.day === '') return form.weekdays
  const all = new Set([...form.weekdays, weekdayOf(fromDayString(form.day))]) // no duplicates
  return [...all].sort()
}

function buildRepeat(form: ItemForm): Repeat | null {
  if (form.frequency === '') return null
  return {
    frequency: form.frequency,
    interval: Number(form.interval),
    weekdays: form.frequency === 'weekly' ? formWeekdays(form) : [],
    until: form.until === '' ? null : form.until,
  }
}

/** Form -> data for the API. */
export function buildItem(form: ItemForm): ItemCreate {
  const common = {
    title: form.title.trim(),
    category_id: form.categoryId === '' ? null : Number(form.categoryId),
  }
  if (form.type !== 'event') {
    return { ...common, type: form.type, due_at: form.day === '' ? null : form.day }
  }
  return {
    ...common,
    type: form.type,
    ...buildTimes(form),
    location: buildLocation(form),
    repeat: buildRepeat(form),
    guest_ids: form.guestIds,
  }
}

/** The same thing as new data for the API (to add it again after deleting). */
export function copyOf(item: Item): ItemCreate {
  const data = buildItem(formForItem(item))
  if (!isTimed(item) || !('starts_at' in data)) return data
  // The form knows only hours and minutes, and an end at most a day later. Keep the exact times.
  return { ...data, starts_at: item.starts_at, ends_at: item.ends_at }
}

/** Form -> a suggestion for someone else's calendar. */
export function buildSuggestion(form: ItemForm): SuggestionCreate {
  return { title: form.title.trim(), ...buildTimes(form), location: buildLocation(form) }
}

function buildLocation(form: ItemForm): string | null {
  const location = form.location.trim()
  return location === '' ? null : location
}

/** Local hours become UTC here (toISOString). */
function buildTimes(form: ItemForm) {
  if (form.allDay) {
    // the midnight that begins this day; the hours typed before are not sent
    return { starts_at: fromDayString(form.day).toISOString(), ends_at: null, all_day: true }
  }
  const start = new Date(`${form.day}T${form.startTime}`) // no "Z" at the end = local time
  return {
    all_day: false,
    starts_at: start.toISOString(),
    ends_at: form.endTime === '' ? null : endAfter(start, form).toISOString(),
  }
}

/** 22:00–01:00 means the end is on the next day. */
function endAfter(start: Date, form: ItemForm): Date {
  const end = new Date(`${form.day}T${form.endTime}`)
  return end > start ? end : addDays(end, 1)
}
