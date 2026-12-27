import type { DayItem, Item } from '../../api/client'
import type { CalendarMode } from './calendarModes'
import { DaysView } from './DaysView'
import { MonthView } from './MonthView'
import { WeekList } from './WeekList'
import { WeekStrip } from './WeekStrip'

type Props = {
  mode: CalendarMode
  isPhone: boolean
  day: Date // the chosen one
  days: Date[] // all that are shown
  items: Item[]
  now: Date
  onSelectItem: (item: Item) => void
  onToggleItem: (item: DayItem) => void
  onSelectTime: (moment: Date) => void
  onSelectDay: (day: Date) => void
  onOpenDay: (day: Date) => void
}

/** Chooses how to draw the days: a phone is too narrow for some of the views. */
export function CalendarView({ mode, isPhone, day, onSelectTime, onSelectDay, ...rest }: Props) {
  if (mode === 'month') {
    // on a phone the squares are too small to hit a tile, so a tap opens the whole day
    const selectDay = isPhone ? rest.onOpenDay : onSelectDay
    return <MonthView month={day} onSelectDay={selectDay} {...rest} />
  }
  if (mode === 'week' && isPhone) {
    return <WeekList onSelectDay={onSelectDay} {...rest} />
  }
  return (
    <>
      {isPhone && <WeekStrip day={day} now={rest.now} onSelectDay={rest.onOpenDay} />}
      <DaysView onSelectTime={onSelectTime} onSelectDay={onSelectDay} {...rest} />
    </>
  )
}
