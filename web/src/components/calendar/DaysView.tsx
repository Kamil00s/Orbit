import { useEffect, useRef, type CSSProperties } from 'react'

import type { Item } from '../../api/client'
import { isTimed, itemsDueOn } from '../item/itemTime'
import { DayColumn } from './DayColumn'
import { DayHeader } from './DayHeader'
import { toDayString } from './days'

type Props = {
  days: Date[]
  items: Item[]
  now: Date
  onSelectItem: (item: Item) => void
  onSelectTime: (moment: Date) => void
  onSelectDay: (day: Date) => void
}

const HOURS = Array.from({ length: 24 }, (_, hour) => hour) // [0, 1, ..., 23]
const FIRST_VISIBLE_HOUR = 7

/** Days side by side: one or seven. Only draws: data comes in props, clicks go out in callbacks. */
export function DaysView({ days, items, now, onSelectItem, onSelectTime, onSelectDay }: Props) {
  const timedItems = items.filter(isTimed)
  const bodyRef = useRef<HTMLDivElement>(null)

  // Start at 7:00 instead of midnight. Scrolling is the browser's thing -> useEffect.
  useEffect(() => {
    const body = bodyRef.current
    if (body !== null) body.scrollTop = (body.scrollHeight / 24) * FIRST_VISIBLE_HOUR
  }, [])

  return (
    // --day-count tells CSS how many columns to make
    <div className="week" style={{ '--day-count': days.length } as CSSProperties}>
      <div className="week__row week__row--header">
        <div />
        {days.map((day) => (
          <DayHeader
            key={toDayString(day)}
            day={day}
            items={itemsDueOn(items, day)}
            now={now}
            onSelectItem={onSelectItem}
            onSelectDay={onSelectDay}
          />
        ))}
      </div>
      <div className="week__body" ref={bodyRef}>
        <div className="week__row week__row--hours">
          <div className="week__hours">
            {HOURS.map((hour) => (
              <div key={hour} className="week__hour">
                {hour > 0 && `${hour}:00`}
              </div>
            ))}
          </div>
          {days.map((day) => (
            <DayColumn
              key={toDayString(day)}
              day={day}
              items={timedItems}
              now={now}
              onSelectItem={onSelectItem}
              onSelectTime={onSelectTime}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
