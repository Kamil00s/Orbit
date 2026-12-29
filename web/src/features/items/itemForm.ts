import type { Item, ItemCreate, ItemType, Repeat, TimedItem } from '../../api/client'
import {
  addDays,
  daysBetween,
  fromDayString,
  toDayString,
  toTimeString,
  weekdayOf,
} from '../../components/calendar/days'
import { isTimed, lastDayOf, takesSeveralDays } from '../../components/item/itemTime'
import { moveWeekday, type Frequency } from '../../components/item/repeat'

/** What the form holds. Everything is text, like in HTML inputs; empty text = not filled in. */
export type ItemForm = {
  type: ItemType
  title: string
  categoryId: string // id as text, because <select> holds text
  day: string // 2026-11-24
  endDay: string // the last day, when there is more than one
  allDay: boolean // an event without hours
  startTime: string // 10:00
  endTime: string
  location: string
  notes: string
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
  day: '',
  endDay: '',
  allDay: false,
  startTime: '',
  endTime: '',
  location: '',
  notes: '',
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
    notes: item.notes ?? '',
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
    endDay: takesSeveralDays(item) ? endDayOf(item) : '',
    allDay: item.all_day,
    location: item.location ?? '',
    startTime: item.all_day ? '' : toTimeString(start), // unticking "all day" asks for an hour
    endTime: item.all_day || item.ends_at === null ? '' : toTimeString(new Date(item.ends_at)),
  }
}

function endDayOf(item: TimedItem): string {
  // an event until 00:00 ends on the new day, so that the date and the hour say the same moment
  if (item.all_day || item.ends_at === null) return toDayString(lastDayOf(item))
  return toDayString(new Date(item.ends_at))
}

/** A task to be put in the calendar -> an event on its day; the hour is still to be chosen.
 * No day, or a day that has passed -> today. */
export function formForPlanning(item: Item, now: Date): ItemForm {
  const form = formForItem(item)
  const today = toDayString(now)
  return { ...form, type: 'event', day: form.day > today ? form.day : today }
}

/** The same form as another type. An event must have a day, so without one it gets today. */
export function withType(form: ItemForm, type: ItemType, now: Date): ItemForm {
  const needsDay = type === 'event' && form.day === ''
  return { ...form, type, day: needsDay ? toDayString(now) : form.day }
}

/** The same form on another day. The last day and the weekday of a weekly event move with it. */
export function withDay(form: ItemForm, day: string): ItemForm {
  // no first day -> no last one either; otherwise it could end up before a day chosen later
  if (day === '') return { ...form, day, endDay: '' }
  if (form.until !== '' && form.until < day) form = { ...form, until: day } // can't end before it starts
  if (form.day === '') return { ...form, day }
  const [from, to] = [fromDayString(form.day), fromDayString(day)]
  const weekdays = moveWeekday(form.weekdays, from, to)
  if (form.endDay === '') return { ...form, day, weekdays }
  const endDay = toDayString(addDays(fromDayString(form.endDay), daysBetween(from, to)))
  return { ...form, day, endDay, weekdays }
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
    notes: textOrNull(form.notes),
  }
  if (form.type !== 'event') {
    return { ...common, type: form.type, due_at: form.day === '' ? null : form.day }
  }
  return {
    ...common,
    type: form.type,
    ...buildTimes(form),
    location: textOrNull(form.location),
    repeat: buildRepeat(form),
    guest_ids: form.guestIds,
  }
}

/** The same thing as new data for the API (to add it again after deleting). */
export function copyOf(item: Item): ItemCreate {
  const data = buildItem(formForItem(item))
  if (!('starts_at' in data)) {
    return { ...data, parent_id: isTimed(item) ? null : (item.parent?.id ?? null) } // stays a step
  }
  if (!isTimed(item)) return data
  // The form knows only hours and minutes, without seconds. Keep the exact times.
  return { ...data, starts_at: item.starts_at, ends_at: item.ends_at }
}

/** The API wants null, not an empty text, when there is nothing. */
function textOrNull(text: string): string | null {
  return text.trim() === '' ? null : text.trim()
}

/** Local hours become UTC here (toISOString). */
function buildTimes(form: ItemForm) {
  if (form.allDay) {
    // From the midnight that begins the first day to the one that ends the last day.
    // The hours typed before are not sent.
    const end = form.endDay === '' ? null : addDays(fromDayString(form.endDay), 1)
    return {
      starts_at: fromDayString(form.day).toISOString(),
      ends_at: end && end.toISOString(),
      all_day: true,
    }
  }
  const start = new Date(`${form.day}T${form.startTime}`) // no "Z" at the end = local time
  return {
    all_day: false,
    starts_at: start.toISOString(),
    ends_at: form.endTime === '' ? null : endAfter(start, form).toISOString(),
  }
}

/** Without a last day, 22:00–01:00 means the end is on the next day. */
function endAfter(start: Date, form: ItemForm): Date {
  if (form.endDay !== '') return new Date(`${form.endDay}T${form.endTime}`)
  const end = new Date(`${form.day}T${form.endTime}`)
  return end > start ? end : addDays(end, 1)
}
