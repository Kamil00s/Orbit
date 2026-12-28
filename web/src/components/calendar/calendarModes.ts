import { t } from '../../language/language'
import {
  addDays,
  addMonths,
  dayTitle,
  monthDays,
  monthTitle,
  shortDay,
  shortWeek,
  startOfWeek,
  weekDays,
  weekTitle,
} from './days'

export type CalendarMode = 'day' | 'week' | 'month'

type ModeConfig = {
  label: string
  days: (day: Date) => Date[] // every day on the screen, when `day` is the chosen one
  move: (day: Date, count: number) => Date // the ‹ and › buttons: -1 or 1
  title: (day: Date) => string
  shortTitle: (day: Date) => string // on a phone
}

// Everything that differs between the views lives here, like ITEM_TYPES for items
export const CALENDAR_MODES: Record<CalendarMode, ModeConfig> = {
  day: {
    label: t('Day'),
    days: (day) => [day],
    move: addDays,
    title: dayTitle,
    shortTitle: shortDay,
  },
  week: {
    label: t('Week'),
    days: (day) => weekDays(startOfWeek(day)),
    move: (day, count) => addDays(day, 7 * count),
    title: (day) => weekTitle(startOfWeek(day)),
    shortTitle: (day) => shortWeek(startOfWeek(day)),
  },
  month: {
    label: t('Month'),
    days: monthDays,
    move: addMonths,
    title: monthTitle,
    shortTitle: monthTitle,
  },
}

// Object.keys returns plain strings; we know they are exactly the modes
export const CALENDAR_MODE_NAMES = Object.keys(CALENDAR_MODES) as CalendarMode[]
