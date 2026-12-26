import type { Item, TimedItem, User } from '../../api/client'
import { toDayString, toTimeString } from '../calendar/days'

/** `item is TimedItem`: after this check TypeScript knows the item has hours. */
export function isTimed(item: Item): item is TimedItem {
  return 'starts_at' in item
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

/** Suggested, but the owner of the calendar hasn't accepted it yet. */
export function isWaiting(item: Item): boolean {
  return isTimed(item) && item.proposed_by !== null
}

export function isDone(item: Item): boolean {
  return !isTimed(item) && item.completed_at !== null
}

/** Items without an hour that belong to this day (the strip above the hours). */
export function itemsDueOn(items: Item[], day: Date): Item[] {
  const dayString = toDayString(day)
  return items.filter((item) => !isTimed(item) && item.due_at === dayString)
}

/** 10:00–11:30, or just 10:00 when there is no end */
export function hoursText(item: TimedItem): string {
  const start = toTimeString(new Date(item.starts_at))
  if (item.ends_at === null) return start
  return `${start}–${toTimeString(new Date(item.ends_at))}`
}
