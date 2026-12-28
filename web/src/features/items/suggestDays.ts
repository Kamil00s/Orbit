import { addDays, startOfDay, startOfWeek, toDayString } from '../../components/calendar/days'

export type DaySuggestion = { label: string; day: string }

/** Days that people choose most often. On Friday "Tomorrow" is already the weekend, so the
 * second name for the same day is left out. */
export function suggestDays(now: Date): DaySuggestion[] {
  const today = startOfDay(now)
  const nextMonday = addDays(startOfWeek(today), 7)
  const saturday = addDays(nextMonday, -2)
  const suggestions = [
    { label: 'Today', day: today },
    { label: 'Tomorrow', day: addDays(today, 1) },
    // on Saturday and Sunday this weekend has already begun, so we mean the next one
    { label: 'Weekend', day: saturday > today ? saturday : addDays(saturday, 7) },
    { label: 'Next week', day: nextMonday },
  ].map(({ label, day }) => ({ label, day: toDayString(day) }))

  return suggestions.filter(
    (one, index) => suggestions.findIndex(({ day }) => day === one.day) === index,
  )
}
