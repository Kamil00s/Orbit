import type { DayItem, Item } from '../../api/client'
import { useHeight } from '../../hooks/useHeight'
import { LOCALE, toDayString } from './days'
import { MonthDay } from './MonthDay'

type Props = {
  month: Date // any day of the shown month
  days: Date[] // the whole grid, starting on Monday
  items: Item[]
  now: Date
  onSelectItem: (item: Item) => void
  onToggleItem: (item: DayItem) => void
  onSelectDay: (day: Date) => void
  onOpenDay: (day: Date) => void
}

const NUMBER_HEIGHT = 28 // pixels taken by the day number
const CHIP_HEIGHT = 23 // one chip with the gap below it

/** How many items fit in a square of this height. At least one, also on a very low screen. */
function chipsThatFit(squareHeight: number): number {
  return Math.max(1, Math.floor((squareHeight - NUMBER_HEIGHT) / CHIP_HEIGHT))
}

/** Weeks one under another, always as tall as the window. Only draws, like DaysView. */
export function MonthView({
  month,
  days,
  items,
  now,
  onSelectItem,
  onToggleItem,
  onSelectDay,
  onOpenDay,
}: Props) {
  const { ref, height } = useHeight()
  const weekCount = days.length / 7
  const maxChips = chipsThatFit(height / weekCount)

  return (
    <div className="month" data-tour="calendar">
      <div className="month__names">
        {days.slice(0, 7).map((day) => (
          <div key={toDayString(day)}>{day.toLocaleDateString(LOCALE, { weekday: 'short' })}</div>
        ))}
      </div>
      <div className="month__grid" ref={ref}>
        {days.map((day) => (
          <MonthDay
            key={toDayString(day)}
            day={day}
            isOutside={day.getMonth() !== month.getMonth()}
            items={items}
            maxChips={maxChips}
            now={now}
            onSelectItem={onSelectItem}
            onToggleItem={onToggleItem}
            onSelectDay={onSelectDay}
            onOpenDay={onOpenDay}
          />
        ))}
      </div>
    </div>
  )
}
