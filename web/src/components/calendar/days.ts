import { LANGUAGE } from '../../language/language'

// Days in the browser's timezone. We move by calendar days (setDate), never by 24 hours:
// a day with a clock change has 23 or 25 hours.

// Names of days and months. British English, because it has the European order: 27 November
export const LOCALE = LANGUAGE === 'pl' ? 'pl-PL' : 'en-GB'

export function startOfDay(moment: Date): Date {
  return new Date(moment.getFullYear(), moment.getMonth(), moment.getDate())
}

export function addDays(day: Date, count: number): Date {
  const result = new Date(day)
  result.setDate(result.getDate() + count)
  return result
}

/** 0 = Monday, like in the backend. JavaScript counts from Sunday. */
export function weekdayOf(day: Date): number {
  return (day.getDay() + 6) % 7
}

/** Monday of the week that contains this moment. */
export function startOfWeek(moment: Date): Date {
  return addDays(startOfDay(moment), -weekdayOf(moment))
}

export function weekDays(monday: Date): Date[] {
  return [0, 1, 2, 3, 4, 5, 6].map((index) => addDays(monday, index))
}

/** First day of the month `count` months away. The first, because 31 January + 1 month
 * would be "31 February", and JavaScript turns that into March. */
export function addMonths(day: Date, count: number): Date {
  return new Date(day.getFullYear(), day.getMonth() + count, 1)
}

/** Whole weeks that cover the month: 4 to 6. Fewer weeks = taller squares on the screen. */
export function monthDays(day: Date): Date[] {
  const firstMonday = startOfWeek(addMonths(day, 0))
  const nextMonth = addMonths(day, 1)
  const days: Date[] = []
  for (let monday = firstMonday; monday < nextMonth; monday = addDays(monday, 7)) {
    days.push(...weekDays(monday))
  }
  return days
}

/** 2026-11-24. Not toISOString(): that one converts to UTC and can give the day before. */
export function toDayString(day: Date): string {
  const month = String(day.getMonth() + 1).padStart(2, '0')
  const dayOfMonth = String(day.getDate()).padStart(2, '0')
  return `${day.getFullYear()}-${month}-${dayOfMonth}`
}

/** 09:30 */
export function toTimeString(moment: Date): string {
  const hours = String(moment.getHours()).padStart(2, '0')
  const minutes = String(moment.getMinutes()).padStart(2, '0')
  return `${hours}:${minutes}`
}

/** November 2026, or "November – December 2026" when the week covers two months */
export function weekTitle(monday: Date): string {
  const sunday = addDays(monday, 6)
  const end = sunday.toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' })
  if (monday.getMonth() === sunday.getMonth()) return end
  return `${monday.toLocaleDateString(LOCALE, { month: 'long' })} – ${end}`
}

/** Tuesday 24 November 2026 */
export function dayTitle(day: Date): string {
  return day.toLocaleDateString(LOCALE, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

/** November 2026 */
export function monthTitle(day: Date): string {
  return day.toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' })
}

/** Fri 27 Nov */
export function shortDay(day: Date): string {
  return day.toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' })
}

/** Fri 27 Nov 2026 */
export function shortDayWithYear(day: Date): string {
  return day.toLocaleDateString(LOCALE, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

/** How many midnights are between them. Rounded, because a day can have 23 or 25 hours. */
export function daysBetween(first: Date, last: Date): number {
  const milliseconds = startOfDay(last).getTime() - startOfDay(first).getTime()
  return Math.round(milliseconds / (24 * 60 * 60 * 1000))
}

/** 23–29 Nov, or 30 Nov – 6 Dec */
export function shortWeek(monday: Date): string {
  const sunday = addDays(monday, 6)
  const end = sunday.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' })
  if (monday.getMonth() === sunday.getMonth()) return `${monday.getDate()}–${end}`
  return `${monday.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' })} – ${end}`
}

/** '2026-11-24' -> local midnight of that day. Without T00:00 JavaScript would read it as UTC. */
export function fromDayString(day: string): Date {
  return new Date(`${day}T00:00`)
}
