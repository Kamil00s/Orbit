import type { Repeat } from '../../api/client'
import { fromDayString, shortDay, weekdayOf } from '../calendar/days'

export type Frequency = Repeat['frequency']

export const FREQUENCIES: Record<Frequency, { label: string; unit: string }> = {
  daily: { label: 'Every day', unit: 'day' },
  weekly: { label: 'Every week', unit: 'week' },
  monthly: { label: 'Every month', unit: 'month' },
  yearly: { label: 'Every year', unit: 'year' },
}

// Object.keys returns plain strings; we know they are exactly the frequencies
export const FREQUENCY_NAMES = Object.keys(FREQUENCIES) as Frequency[]

// In the same order as in the backend: 0 = Monday
export const WEEKDAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** An event moved from Wednesday to Thursday: Mon, Wed, Fri -> Mon, Thu, Fri. */
export function moveWeekday(weekdays: number[], from: Date, to: Date): number[] {
  return weekdays.map((weekday) => (weekday === weekdayOf(from) ? weekdayOf(to) : weekday))
}

/** every 2 weeks on Mon, Wed until Sun 31 Jan */
export function repeatText(repeat: Repeat): string {
  const { unit } = FREQUENCIES[repeat.frequency]
  const interval = repeat.interval ?? 1
  const weekdays = repeat.weekdays ?? []
  let text = interval === 1 ? `every ${unit}` : `every ${interval} ${unit}s`
  if (weekdays.length > 0) text += ` on ${weekdays.map((day) => WEEKDAY_NAMES[day]).join(', ')}`
  if (repeat.until) text += ` until ${shortDay(fromDayString(repeat.until))}`
  return text
}
