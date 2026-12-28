import type { Item, TimedItem, User } from '../../api/client'
import { startOfDay, toDayString, toTimeString } from '../calendar/days'
import { t } from '../../language/language'

/** `item is TimedItem`: after this check TypeScript knows the item has hours. */
export function isTimed(item: Item): item is TimedItem {
  return 'starts_at' in item
}

/** An event drawn on the scale of hours. All-day events go to the strip above it. */
export function hasHour(item: Item): item is TimedItem {
  return isTimed(item) && !item.all_day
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

/** Everything on this day that has no hour (the strip above the hours): all-day events first. */
export function itemsWithoutHour(items: Item[], day: Date): Item[] {
  const allDayEvents = items.filter(
    (item) =>
      isTimed(item) &&
      item.all_day &&
      startOfDay(new Date(item.starts_at)).getTime() === day.getTime(),
  )
  return [...allDayEvents, ...itemsDueOn(items, day)]
}

/** Tasks due on this day. */
export function itemsDueOn(items: Item[], day: Date): Item[] {
  const dayString = toDayString(day)
  return items.filter((item) => !isTimed(item) && item.due_at === dayString)
}

/** 10:00–11:30, just 10:00 when there is no end, or "all day" */
export function hoursText(item: TimedItem): string {
  if (item.all_day) return t('all day')
  const start = toTimeString(new Date(item.starts_at))
  if (item.ends_at === null) return start
  return `${start}–${toTimeString(new Date(item.ends_at))}`
}

/** "1/3" = one of three steps is done; empty when there are no steps. */
export function progressText({ steps }: Item): string {
  if (steps.length === 0) return ''
  return `${steps.filter((step) => step.completed_at !== null).length}/${steps.length}`
}

/** What a tile says next to the title: "10:00–11:30", with ⟳ when it repeats, and "1/3" steps. An all-day event
 * doesn't say "all day": the place where it is drawn already shows that. */
export function hoursNote(item: Item): string {
  const hours = hasHour(item) ? hoursText(item) : ''
  const sign = occurrenceDay(item) === null ? '' : '⟳'
  return [hours, sign, progressText(item)].filter((part) => part !== '').join(' ')
}
