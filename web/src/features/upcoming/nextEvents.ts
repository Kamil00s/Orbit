import type { Item, TimedItem } from '../../api/client'
import { daysBetween, shortDay } from '../../components/calendar/days'
import { hoursText, isTimed, lastDayOf } from '../../components/item/itemTime'
import { t } from '../../language/language'

/** Events that haven't started yet, the nearest first. A repeating one only once, otherwise
 * a daily training would take the whole list. */
export function nextEvents(items: Item[], now: Date, limit: number): TimedItem[] {
  const ahead = items
    .filter(isTimed)
    .filter((event) => isAhead(event, now))
    // texts like 2026-11-24T10:00:00Z can be compared directly: all of them are in UTC
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
  const ids = new Set<number>() // occurrences of one series share the id
  const result: TimedItem[] = []
  for (const event of ahead) {
    if (!ids.has(event.id)) result.push(event)
    ids.add(event.id)
  }
  return result.slice(0, limit)
}

/** An all-day event starts at midnight, but it should stay here until its last day ends. */
export function isAhead(event: TimedItem, now: Date): boolean {
  if (event.all_day) return daysBetween(now, lastDayOf(event)) >= 0
  return new Date(event.starts_at) > now
}

/** "Today, 18:00", "Tomorrow, 18:00", "Fri 27 Nov · in 5 days": far away the hour matters less,
 * and there is room for one line. */
export function whenText(event: TimedItem, now: Date): string {
  const start = new Date(event.starts_at)
  const count = daysBetween(now, start)
  if (count <= 0) return `${t('Today')}, ${hoursText(event)}`
  if (count === 1) return `${t('Tomorrow')}, ${hoursText(event)}`
  return `${shortDay(start)} · ${t('in {count} days', { count })}`
}
