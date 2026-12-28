import type { Repeat } from '../../api/client'
import { fromDayString, shortDay, weekdayOf } from '../calendar/days'
import { t } from '../../language/language'

export type Frequency = Repeat['frequency']

export const FREQUENCIES: Record<Frequency, { label: string; unit: string; units: string }> = {
  daily: { label: t('Every day'), unit: t('day'), units: t('days') },
  weekly: { label: t('Every week'), unit: t('week'), units: t('weeks') },
  monthly: { label: t('Every month'), unit: t('month'), units: t('months') },
  yearly: { label: t('Every year'), unit: t('year'), units: t('years') },
}

// Object.keys returns plain strings; we know they are exactly the frequencies
export const FREQUENCY_NAMES = Object.keys(FREQUENCIES) as Frequency[]

// In the same order as in the backend: 0 = Monday
export const WEEKDAY_NAMES = [
  t('Mon'),
  t('Tue'),
  t('Wed'),
  t('Thu'),
  t('Fri'),
  t('Sat'),
  t('Sun'),
]

/** An event moved from Wednesday to Thursday: Mon, Wed, Fri -> Mon, Thu, Fri. */
export function moveWeekday(weekdays: number[], from: Date, to: Date): number[] {
  return weekdays.map((weekday) => (weekday === weekdayOf(from) ? weekdayOf(to) : weekday))
}

/** every 2 weeks on Mon, Wed until Sun 31 Jan */
export function repeatText(repeat: Repeat): string {
  const { unit, units } = FREQUENCIES[repeat.frequency]
  const interval = repeat.interval ?? 1
  const weekdays = repeat.weekdays ?? []
  let text = interval === 1 ? `${t('every')} ${unit}` : `${t('every')} ${interval} ${units}`
  if (weekdays.length > 0) text += ` ${t('on')} ${weekdays.map((day) => WEEKDAY_NAMES[day]).join(', ')}`
  if (repeat.until) text += ` ${t('until')} ${shortDay(fromDayString(repeat.until))}`
  return text
}
