import type { Item } from '../../api/client'
import {
  addDays,
  daysBetween,
  fromDayString,
  shortDay,
  shortDayWithYear,
  toTimeString,
} from '../../components/calendar/days'
import {
  canBeMoved,
  isDone,
  isTimed,
  lastDayOf,
  takesSeveralDays,
} from '../../components/item/itemTime'
import { t } from '../../language/language'
import { isAhead } from '../upcoming/nextEvents'

/** What a countdown shows: "12" "days", or just "5 h 20 min" with an empty unit. */
export type TimeLeft = { value: string; unit: string }

const MINUTE = 60_000 // milliseconds

/** Hours and minutes matter only in the last 24 hours. Earlier: days, counted by midnights like
 * in "Next events", so everything on the same day shows the same number. */
export function timeLeft(item: Item, now: Date): TimeLeft {
  const start = startOf(item)
  const hasHour = isTimed(item) && !item.all_day
  if (hasHour && start < addDays(now, 1)) return { value: hoursLeft(start, now), unit: '' }
  const days = daysBetween(now, start)
  if (days <= 0) return { value: t('Today'), unit: '' } // < 0: a trip that already lasts
  if (days === 1) return { value: t('Tomorrow'), unit: '' }
  return { value: String(days), unit: t('days') }
}

function startOf(item: Item): Date {
  return isTimed(item) ? new Date(item.starts_at) : fromDayString(item.due_at ?? '')
}

function hoursLeft(start: Date, now: Date): string {
  const milliseconds = start.getTime() - now.getTime()
  const minutes = Math.max(0, Math.floor(milliseconds / MINUTE)) // it can have started a moment ago
  return t('{hours} h {minutes} min', { hours: Math.floor(minutes / 60), minutes: minutes % 60 })
}

/** "Fri 22 Jan · 10:00", as short as possible: the year only when it's another one. */
export function shortWhen(item: Item, now: Date): string {
  const start = startOf(item)
  const day = start.getFullYear() === now.getFullYear() ? shortDay(start) : shortDayWithYear(start)
  if (!isTimed(item)) return day
  if (takesSeveralDays(item)) return `${day} – ${shortDay(lastDayOf(item))}`
  return item.all_day ? day : `${day} · ${toTimeString(start)}`
}

/** Is it in the countdown? Its own choice first, then the one of its category. */
export function isPinned(item: Item): boolean {
  return item.in_countdown ?? item.category?.in_countdown ?? false
}

/** What makes sense in the list to choose from: mine, with a date, not over and not done. */
export function canCountDownTo(item: Item, now: Date): boolean {
  if (!canBeMoved(item) || isDone(item)) return false
  if (isTimed(item)) return isAhead(item, now)
  return item.due_at !== null && daysBetween(now, fromDayString(item.due_at)) >= 0
}
