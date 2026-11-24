import type { MouseEvent } from 'react'

import type { Item } from '../../api/client'
import { ItemChip } from '../item/ItemChip'
import type { TimedItem } from '../item/itemTime'
import { blocksForDay, MINUTES_IN_DAY, minutesOfDay } from './dayLayout'
import { startOfDay } from './days'

type Props = {
  day: Date
  items: TimedItem[]
  now: Date
  onSelectItem: (item: Item) => void
  onSelectTime: (moment: Date) => void
}

const CLICK_STEP = 30 // a click lands on a full or half hour

function percentOfDay(minutes: number): string {
  return `${(minutes / MINUTES_IN_DAY) * 100}%`
}

/** One day with hours: events as blocks, a click on an empty place picks an hour. */
export function DayColumn({ day, items, now, onSelectItem, onSelectTime }: Props) {
  const isToday = startOfDay(now).getTime() === day.getTime()

  function handleClick(event: MouseEvent<HTMLDivElement>) {
    const column = event.currentTarget.getBoundingClientRect()
    const minutes = ((event.clientY - column.top) / column.height) * MINUTES_IN_DAY
    const rounded = Math.floor(minutes / CLICK_STEP) * CLICK_STEP
    // Date accepts minutes above 59 and converts them to hours itself
    onSelectTime(new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, rounded))
  }

  return (
    <div className="day-column" onClick={handleClick}>
      {blocksForDay(items, day).map((block) => (
        <div
          key={block.item.id}
          className="day-column__block"
          style={{
            top: percentOfDay(block.start),
            height: percentOfDay(block.end - block.start),
            left: `${(block.column / block.columnCount) * 100}%`,
            width: `${100 / block.columnCount}%`,
          }}
          onClick={(event) => event.stopPropagation()} // a click on an event isn't "empty place"
        >
          <ItemChip item={block.item} onSelect={onSelectItem} />
        </div>
      ))}
      {isToday && (
        <div className="day-column__now" style={{ top: percentOfDay(minutesOfDay(now)) }} />
      )}
    </div>
  )
}
