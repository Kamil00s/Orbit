// Days in the browser's timezone. We move by calendar days (setDate), never by 24 hours:
// a day with a clock change has 23 or 25 hours.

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

/** listopad 2026, or "listopad – grudzień 2026" when the week covers two months */
export function weekTitle(monday: Date): string {
  const sunday = addDays(monday, 6)
  const end = sunday.toLocaleDateString('pl-PL', { month: 'long', year: 'numeric' })
  if (monday.getMonth() === sunday.getMonth()) return end
  return `${monday.toLocaleDateString('pl-PL', { month: 'long' })} – ${end}`
}
