import type { Item, TimedItem } from '../../api/client'
import { toDayString, toTimeString } from '../calendar/days'

/** `item is TimedItem`: after this check TypeScript knows the item has hours. */
export function isTimed(item: Item): item is TimedItem {
  return 'starts_at' in item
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
