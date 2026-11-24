// Days in the browser's timezone. We move by calendar days (setDate), never by 24 hours:
// a day with a clock change has 23 or 25 hours.

// English names, but European order (27 November) — British English has exactly that
export const LOCALE = 'en-GB'

export function startOfDay(moment: Date): Date {
  return new Date(moment.getFullYear(), moment.getMonth(), moment.getDate())
}

export function addDays(day: Date, count: number): Date {
  const result = new Date(day)
  result.setDate(result.getDate() + count)
  return result
}

/** Monday of the week that contains this moment. */
export function startOfWeek(moment: Date): Date {
  const daysSinceMonday = (moment.getDay() + 6) % 7 // getDay(): Sunday is 0, Monday is 1
  return addDays(startOfDay(moment), -daysSinceMonday)
}

export function weekDays(monday: Date): Date[] {
  return [0, 1, 2, 3, 4, 5, 6].map((index) => addDays(monday, index))
}

/** First day of the month `count` months away. The first, because 31 January + 1 month
 * would be "31 February", and JavaScript turns that into March. */
export function addMonths(day: Date, count: number): Date {
  return new Date(day.getFullYear(), day.getMonth() + count, 1)
}

/** Always six whole weeks (the longest month needs them), so the grid never changes height. */
export function monthDays(day: Date): Date[] {
  const firstMonday = startOfWeek(addMonths(day, 0))
  return Array.from({ length: 6 * 7 }, (_, index) => addDays(firstMonday, index))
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

/** '2026-11-24' -> local midnight of that day. Without T00:00 JavaScript would read it as UTC. */
export function fromDayString(day: string): Date {
  return new Date(`${day}T00:00`)
}
