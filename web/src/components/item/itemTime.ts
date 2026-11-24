import type { Item } from '../../api/client'
import { toDayString, toTimeString } from '../calendar/days'

// Extract picks from the union only those item types that have the field starts_at
export type TimedItem = Extract<Item, { starts_at: string }>

/** `item is TimedItem`: after this check TypeScript knows the item has hours. */
export function isTimed(item: Item): item is TimedItem {
  return 'starts_at' in item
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

/** When an item is, in words: for the details panel. */
export function whenText(item: Item): string {
  if (isTimed(item)) return `${longDay(new Date(item.starts_at))}, ${hoursText(item)}`
  if (item.due_at === null) return 'Bez terminu'
  return longDay(new Date(`${item.due_at}T00:00`)) // T00:00 = local midnight; without it: UTC
}

function longDay(day: Date): string {
  return day.toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' })
}
