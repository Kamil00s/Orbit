import { useEffect, useRef, useState, type CSSProperties } from 'react'

import type { DayItem, Item } from '../../api/client'
import { hasHour, itemsWithoutHour, longEventsOn } from '../item/itemTime'
import { t } from '../../language/language'
import { DayColumn } from './DayColumn'
import { DayHeader } from './DayHeader'
import { toDayString } from './days'
import { firstMinuteToSee, hoursIn, minutesIn, visibleHours, WHOLE_DAY } from './hourRange'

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
  const timedItems = items.filter(hasHour)
  const range = isNightShown ? WHOLE_DAY : visibleHours(timedItems, days)
  const hours = hoursIn(range)
  // CSS makes this many columns and lines; hours share the height, so nothing has to scroll
  const counts = { '--day-count': days.length, '--hour-count': hours.length } as CSSProperties

  // On a phone the hours are taller than the screen, so we scroll to the interesting ones.
  // Where they all fit there is nothing to scroll and this does nothing.
  const scroller = useRef<HTMLDivElement>(null)
  const hoursRow = useRef<HTMLDivElement>(null)
  const firstDay = toDayString(days[0])
  useEffect(() => {
    if (scroller.current === null || hoursRow.current === null) return
    const minutes = firstMinuteToSee(timedItems, days, now) - range.first * 60
    scroller.current.scrollTop = (minutes / minutesIn(range)) * hoursRow.current.offsetHeight
    // Only when another day is opened: it must not jump when a minute passes or an event changes.
    // That's why the other values are left out of the list on purpose.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [firstDay])

  return (
    <div className="week" data-tour="calendar" style={counts} ref={scroller}>
      <div className="week__row week__row--header" data-tour="day-strip">
        <button
          className="week__night"
          type="button"
          aria-pressed={isNightShown}
          aria-label={t('Show night hours')}
          title={t('Show night hours')}
          onClick={() => setIsNightShown(!isNightShown)}
        >
          ☾
        </button>
        {days.map((day) => (
          <DayHeader
            key={toDayString(day)}
            day={day}
            items={itemsWithoutHour(items, day)}
            isOnlyDay={days.length === 1}
            now={now}
            onSelectItem={onSelectItem}
            onToggleItem={onToggleItem}
            onSelectDay={onSelectDay}
            onOpenDay={onOpenDay}
          />
        ))}
      </div>
      <div className="week__row week__row--hours" ref={hoursRow}>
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
            allDayEvents={longEventsOn(items, day).filter((event) => event.all_day)}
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
