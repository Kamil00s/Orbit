import type { Item, ItemCreate, TimedItem } from '../../api/client'
import type { DragData, DropData } from '../../components/calendar/dragData'
import { addDays, toDayString, toTimeString } from '../../components/calendar/days'
import { hasHour, isTimed, takesSeveralDays } from '../../components/item/itemTime'
import { buildItem, formForItem, withDay } from '../items/itemForm'

const STEP = 15 // dragging moves by quarters of an hour
const MINUTE = 60_000 // in milliseconds
const DAY = 24 * 60 * MINUTE
const MINUTES_WITHOUT_END = 60 // an event with no end is drawn as one hour, so we resize from that

/**
 * The item after it was dropped, as data for the API. Null = nothing changes.
 * `minutes`: how far down it was dragged, in the scale of the hours.
 * `landed`: on which minute of the day it was dropped (important only above the hours).
 */
export function dropItem(
  drag: DragData,
  drop: DropData,
  minutes: number,
  landed: number,
): ItemCreate | null {
  const { item } = drag
  if (!isTimed(item)) {
    return drop.kind === 'hours' ? becomeEvent(item, drop, landed) : moveToDay(item, drop.day)
  }
  if (drag.kind === 'resize') return resize(item, roundToStep(minutes))
  if (drop.kind === 'strip' && hasHour(item)) return null // it must keep its hour
  // all day, or several days: it isn't drawn on the hours, so only its day changes
  const movedMinutes = drop.kind === 'hours' && hasHour(item) ? roundToStep(minutes) : 0
  // Math.round: between two midnights there can be 23 or 25 hours (clock change)
  const movedDays = Math.round((drop.day.getTime() - drag.day.getTime()) / DAY)
  return moveEvent(item, movedDays, movedMinutes)
}

function roundToStep(minutes: number): number {
  return Math.round(minutes / STEP) * STEP
}

function moveToDay(item: Item, day: Date): ItemCreate | null {
  const form = formForItem(item)
  const newDay = toDayString(day)
  return form.day === newDay ? null : buildItem({ ...form, day: newDay })
}

/** A task dropped on an hour becomes an event at that hour. The user chose it by dropping. */
function becomeEvent(item: Item, drop: DropData, landed: number): ItemCreate {
  // never above the first hour that is shown, and never on the next day
  const minutes = Math.min(Math.max(roundToStep(landed), drop.firstMinute), 24 * 60 - STEP)
  const { day } = drop
  // Date accepts minutes above 59 and converts them to hours itself
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minutes)
  return buildItem({
    ...formForItem(item),
    type: 'event',
    day: toDayString(start),
    startTime: toTimeString(start),
  })
}

function moveEvent(item: TimedItem, days: number, minutes: number): ItemCreate | null {
  if (days === 0 && minutes === 0) return null
  const start = new Date(item.starts_at)
  // setDate/setMinutes move the clock on the wall: 10:00 stays 10:00 over the clock change
  start.setDate(start.getDate() + days)
  start.setMinutes(start.getMinutes() + minutes)
  return withTimes(item, start, movedEnd(item, start, days))
}

function movedEnd(item: TimedItem, start: Date, days: number): Date | null {
  if (item.ends_at === null) return null
  // whole or several days: the end moves by days too, because a day can have 23 or 25 hours
  if (item.all_day || takesSeveralDays(item)) return addDays(new Date(item.ends_at), days)
  return new Date(start.getTime() + duration(item))
}

function resize(item: TimedItem, minutes: number): ItemCreate | null {
  if (minutes === 0) return null
  const start = new Date(item.starts_at)
  const length = Math.max(duration(item) + minutes * MINUTE, STEP * MINUTE) // never below 15 min
  return withTimes(item, start, new Date(start.getTime() + length))
}

function duration(item: TimedItem): number {
  if (item.ends_at === null) return MINUTES_WITHOUT_END * MINUTE
  return new Date(item.ends_at).getTime() - new Date(item.starts_at).getTime()
}

/** Everything as it was (title, category, repeating), only the times are new. */
function withTimes(item: TimedItem, start: Date, end: Date | null): ItemCreate | null {
  const data = buildItem(withDay(formForItem(item), toDayString(start)))
  if (!('starts_at' in data)) return null // never happens for an event; TypeScript can't know
  return { ...data, starts_at: start.toISOString(), ends_at: end && end.toISOString() }
}
