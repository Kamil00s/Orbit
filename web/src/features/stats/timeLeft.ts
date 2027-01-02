import type { Item } from '../../api/client'
import { addDays, daysBetween, fromDayString } from '../../components/calendar/days'
import { canBeMoved, isDone, isTimed } from '../../components/item/itemTime'
import { t } from '../../language/language'
import { isAhead } from '../upcoming/nextEvents'

/** What a countdown shows: "12" "days" "5 h 20 min". Empty text = this part isn't needed. */
export type TimeLeft = { value: string; unit: string; rest: string }

const MINUTE = 60_000 // milliseconds

/** Things with an hour are counted to the minute, the others in whole days. */
export function timeLeft(item: Item, now: Date): TimeLeft {
  if (isTimed(item) && !item.all_day) return timeToMoment(new Date(item.starts_at), now)
  const day = isTimed(item) ? new Date(item.starts_at) : fromDayString(item.due_at ?? '')
  const days = daysBetween(now, day)
  if (days <= 0) return { value: t('Today'), unit: '', rest: '' } // < 0: a trip that already lasts
  if (days === 1) return { value: t('Tomorrow'), unit: '', rest: '' }
  return { value: String(days), unit: t('days'), rest: '' }
}

function timeToMoment(moment: Date, now: Date): TimeLeft {
  // Whole days by the calendar, and only the rest in hours. So "the same hour in 3 days" is
  // exactly 3 days, also when the clock changes on the way.
  let days = daysBetween(now, moment)
  if (addDays(now, days) > moment) days -= 1
  days = Math.max(0, days)
  const milliseconds = moment.getTime() - addDays(now, days).getTime()
  const minutes = Math.max(0, Math.floor(milliseconds / MINUTE)) // it can have started a moment ago
  const hoursText = t('{hours} h {minutes} min', {
    hours: Math.floor(minutes / 60),
    minutes: minutes % 60,
  })
  if (days === 0) return { value: hoursText, unit: '', rest: '' }
  return { value: String(days), unit: days === 1 ? t('day') : t('days'), rest: hoursText }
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
