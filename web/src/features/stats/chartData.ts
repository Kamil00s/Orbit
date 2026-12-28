import type { Activity } from '../../api/client'
import { addDays, fromDayString, LOCALE, shortDay } from '../../components/calendar/days'
import { t } from '../../language/language'

type Week = Activity['weeks'][number]

export type Bar = { firstDay: string; count: number; height: number } // height in percent

/** One bar for each of the last weeks. The best week is as tall as the chart. */
export function weekBars(weeks: Week[], howMany: number): Bar[] {
  const counts = weeks.slice(-howMany).map((week) => ({
    firstDay: week.first_day,
    count: week.days.reduce((sum, day) => sum + day, 0),
  }))
  const best = Math.max(1, ...counts.map((week) => week.count)) // 1: never divide by zero
  return counts.map((week) => ({ ...week, height: (week.count / best) * 100 }))
}

export type YearDay = { day: Date; count: number }

/** Every day of the year map, without the days of this week that are still ahead. */
export function yearDays(weeks: Week[], now: Date): YearDay[] {
  return weeks
    .flatMap((week) =>
      week.days.map((count, index) => ({ day: addDays(fromDayString(week.first_day), index), count })),
    )
    .filter(({ day }) => day <= now)
}

/** "Mar" above the first week of March, nothing above the other weeks. */
export function monthLabel(weeks: Week[], index: number): string | null {
  if (index === 0) return null // the oldest month is usually cut, its name would not fit
  const month = fromDayString(weeks[index].first_day)
  const previous = fromDayString(weeks[index - 1].first_day)
  if (month.getMonth() === previous.getMonth()) return null
  return month.toLocaleDateString(LOCALE, { month: 'short' })
}

/** "Fri 27 Nov: 2 times" */
export function describeDay({ day, count }: YearDay): string {
  const times = count === 0 ? t('nothing') : count === 1 ? t('once') : t('{count} times', { count })
  return `${shortDay(day)}: ${times}`
}
