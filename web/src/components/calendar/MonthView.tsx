import type { Item } from '../../api/client'
import { LOCALE, toDayString } from './days'
import { MonthDay } from './MonthDay'

type Props = {
  month: Date // any day of the shown month
  days: Date[] // the whole grid, starting on Monday
  items: Item[]
  now: Date
  onSelectItem: (item: Item) => void
  onSelectDay: (day: Date) => void
  onOpenDay: (day: Date) => void
}

/** Six weeks one under another. Only draws, like DaysView. */
export function MonthView({ month, days, items, now, onSelectItem, onSelectDay, onOpenDay }: Props) {
  return (
    <div className="month">
      <div className="month__names">
        {days.slice(0, 7).map((day) => (
          <div key={toDayString(day)}>{day.toLocaleDateString(LOCALE, { weekday: 'short' })}</div>
        ))}
      </div>
      <div className="month__grid">
        {days.map((day) => (
          <MonthDay
            key={toDayString(day)}
            day={day}
            isOutside={day.getMonth() !== month.getMonth()}
            items={items}
            now={now}
            onSelectItem={onSelectItem}
            onSelectDay={onSelectDay}
            onOpenDay={onOpenDay}
          />
        ))}
      </div>
    </div>
  )
}
