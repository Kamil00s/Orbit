import type { Item, TimedItem, User } from '../../api/client'
import {
  addDays,
  fromDayString,
  shortDay,
  shortDayWithYear,
  startOfDay,
  toDayString,
  toTimeString,
} from '../calendar/days'
import { t } from '../../language/language'

/** `item is TimedItem`: after this check TypeScript knows the item has hours. */
export function isTimed(item: Item): item is TimedItem {
  return 'starts_at' in item
}

/** The last day that the event touches. One until midnight doesn't touch the next day. */
export function lastDayOf(item: TimedItem): Date {
  if (item.ends_at === null) return startOfDay(new Date(item.starts_at))
  return startOfDay(new Date(new Date(item.ends_at).getTime() - 1)) // a moment before the end
}

/** Does it happen on this day, also when it began earlier? */
export function touchesDay(item: TimedItem, day: Date): boolean {
  return startOfDay(new Date(item.starts_at)) <= day && day <= lastDayOf(item)
}

/** Whole days: more than one. With hours: at least 24 of them, so a party over midnight
 * is still an evening, not "several days". */
export function takesSeveralDays(item: TimedItem): boolean {
  const start = new Date(item.starts_at)
  if (item.all_day) return lastDayOf(item) > startOfDay(start)
  return item.ends_at !== null && new Date(item.ends_at) >= addDays(start, 1)
}

/** An event drawn on the scale of hours. All-day events and those that take several days go
 * to the strip above it: a trip would cover everything else in the columns. */
export function hasHour(item: Item): item is TimedItem {
  return isTimed(item) && !item.all_day && !takesSeveralDays(item)
}

/** Filled for one occurrence of a repeating event: the day that names it. */
export function occurrenceDay(item: Item): string | null {
  return isTimed(item) ? item.occurrence_day : null
}

/** Unique name for React's `key`. Occurrences share the id of their series, so the day is added. */
export function itemKey(item: Item): string {
  return `${item.id} ${occurrenceDay(item) ?? ''}`
}

/** Whose event it is, when not mine: seen in their calendar, or I was invited to it. */
export function otherOwner(item: Item): User | null {
  return isTimed(item) ? (item.sharedBy ?? item.invited_by) : null
}

/** Someone else's event can only be looked at. */
export function canBeMoved(item: Item): boolean {
  return otherOwner(item) === null
}

export function isDone(item: Item): boolean {
  return !isTimed(item) && item.completed_at !== null
}

/** From the earliest. A trip that lasts since yesterday is before what begins today. */
export function byStart(a: TimedItem, b: TimedItem): number {
  return new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime()
}

/** Events for the strip above the hours: all-day ones, and those that take several days. */
export function longEventsOn(items: Item[], day: Date): TimedItem[] {
  return items
    .filter(isTimed)
    .filter((item) => !hasHour(item) && touchesDay(item, day))
    .sort(byStart)
}

/** Everything in the strip above the hours: events first, then tasks. */
export function itemsWithoutHour(items: Item[], day: Date): Item[] {
  return [...longEventsOn(items, day), ...itemsDueOn(items, day)]
}

/** Tasks due on this day. */
export function itemsDueOn(items: Item[], day: Date): Item[] {
  const dayString = toDayString(day)
  return items.filter((item) => !isTimed(item) && item.due_at === dayString)
}

/** 10:00–11:30, just 10:00 when there is no end, or "all day". It is written after the first
 * day, so several days give "until Sun 29 Nov" or "10:00 – Sun 29 Nov, 18:00". */
export function hoursText(item: TimedItem): string {
  if (item.all_day && takesSeveralDays(item)) {
    return t('until {day}', { day: shortDay(lastDayOf(item)) })
  }
  if (item.all_day) return t('all day')
  const start = toTimeString(new Date(item.starts_at))
  if (item.ends_at === null) return start
  const end = new Date(item.ends_at)
  if (takesSeveralDays(item)) return `${start} – ${shortDay(end)}, ${toTimeString(end)}`
  return `${start}–${toTimeString(end)}`
}

/** "Fri 27 Nov 2026, 18:00", or nothing for a task without a day. */
export function dateText(item: Item): string {
  if (isTimed(item)) {
    return `${shortDayWithYear(new Date(item.starts_at))}, ${hoursText(item)}`
  }
  return item.due_at === null ? '' : shortDayWithYear(fromDayString(item.due_at))
}

/** Hours on the tile of one day. Several days: the start on the first, "–18:00" on the last,
 * nothing between them. */
function hoursOnDay(item: TimedItem, day: Date): string {
  if (item.all_day) return ''
  if (!takesSeveralDays(item) || item.ends_at === null) return hoursText(item)
  const start = new Date(item.starts_at)
  if (startOfDay(start).getTime() === day.getTime()) return toTimeString(start)
  if (lastDayOf(item).getTime() === day.getTime()) return `–${toTimeString(new Date(item.ends_at))}`
  return ''
}

/** "1/3" = one of three steps is done; empty when there are no steps. */
export function progressText({ steps }: Item): string {
  if (steps.length === 0) return ''
  return `${steps.filter((step) => step.completed_at !== null).length}/${steps.length}`
}

/** What a tile says next to the title: "10:00–11:30", with ⟳ when it repeats, and "1/3" steps. An all-day event
 * doesn't say "all day": the place where it is drawn already shows that. */
export function hoursNote(item: Item, day: Date): string {
  const hours = isTimed(item) ? hoursOnDay(item, day) : ''
  const sign = occurrenceDay(item) === null ? '' : '⟳'
  return [hours, sign, progressText(item)].filter((part) => part !== '').join(' ')
}
