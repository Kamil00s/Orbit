import { useState, type CSSProperties } from 'react'

import type { DayItem, Item } from '../../api/client'
import { isTimed, itemsDueOn } from '../item/itemTime'
import { DayColumn } from './DayColumn'
import { DayHeader } from './DayHeader'
import { toDayString } from './days'
import { hoursIn, visibleHours, WHOLE_DAY } from './hourRange'

type Props = {
  days: Date[]
  items: Item[]
  now: Date
  onSelectItem: (item: Item) => void
  onToggleItem: (item: DayItem) => void
  onSelectTime: (moment: Date) => void
  onSelectDay: (day: Date) => void
  onOpenDay: (day: Date) => void
}

/** Days side by side: one or seven. Only draws: data comes in props, clicks go out in callbacks. */
export function DaysView({
  days,
  items,
  now,
  onSelectItem,
  onToggleItem,
  onSelectTime,
  onSelectDay,
  onOpenDay,
}: Props) {
  const [isNightShown, setIsNightShown] = useState(false)
  const timedItems = items.filter(isTimed)
  const range = isNightShown ? WHOLE_DAY : visibleHours(timedItems, days)
  const hours = hoursIn(range)
  // CSS makes this many columns and lines; hours share the height, so nothing has to scroll
  const counts = { '--day-count': days.length, '--hour-count': hours.length } as CSSProperties

  return (
    <div className="week" data-tour="calendar" style={counts}>
      <div className="week__row week__row--header" data-tour="day-strip">
        <button
          className="week__night"
          type="button"
          aria-pressed={isNightShown}
          aria-label="Show night hours"
          title="Show night hours"
          onClick={() => setIsNightShown(!isNightShown)}
        >
          ☾
        </button>
        {days.map((day) => (
          <DayHeader
            key={toDayString(day)}
            day={day}
            items={itemsDueOn(items, day)}
            isOnlyDay={days.length === 1}
            now={now}
            onSelectItem={onSelectItem}
            onToggleItem={onToggleItem}
            onSelectDay={onSelectDay}
            onOpenDay={onOpenDay}
          />
        ))}
      </div>
      <div className="week__row week__row--hours">
        <div className="week__hours">
          {hours.map((hour) => (
            <div key={hour} className="week__hour">
              {hour}:00
            </div>
          ))}
        </div>
        {days.map((day) => (
          <DayColumn
            key={toDayString(day)}
            day={day}
            items={timedItems}
            range={range}
            now={now}
            onSelectItem={onSelectItem}
            onSelectTime={onSelectTime}
          />
        ))}
      </div>
    </div>
  )
}
