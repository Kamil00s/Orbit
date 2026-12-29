import { useDroppable } from '@dnd-kit/core'
import type { MouseEvent } from 'react'

import type { Item, TimedItem } from '../../api/client'
import { itemKey } from '../item/itemTime'
import { AllDayTint } from './AllDayTint'
import { blocksForDay, minutesOfDay } from './dayLayout'
import { startOfDay } from './days'
import { dropId, type DropData } from './dragData'
import { cutBlocks, isInRange, minutesIn, topInRange, type HourRange } from './hourRange'
import { TimedBlock } from './TimedBlock'

type Props = {
  day: Date
  items: TimedItem[]
  allDayEvents: TimedItem[] // they color the whole column
  range: HourRange
  now: Date
  onSelectItem: (item: Item) => void
  onSelectTime: (moment: Date) => void
}

const CLICK_STEP = 30 // a click lands on a full or half hour

/** One day with hours: events as blocks, a click on an empty place picks an hour. */
export function DayColumn({
  day,
  items,
  allDayEvents,
  range,
  now,
  onSelectItem,
  onSelectTime,
}: Props) {
  const data: DropData = {
    kind: 'hours',
    day,
    firstMinute: range.first * 60,
    minutesShown: minutesIn(range),
  }
  const { setNodeRef } = useDroppable({ id: dropId(data), data })
  const isToday = startOfDay(now).getTime() === day.getTime()
  const nowMinute = minutesOfDay(now)

  function handleClick(event: MouseEvent<HTMLDivElement>) {
    const column = event.currentTarget.getBoundingClientRect()
    const fromTop = ((event.clientY - column.top) / column.height) * minutesIn(range)
    const minutes = range.first * 60 + fromTop
    const rounded = Math.floor(minutes / CLICK_STEP) * CLICK_STEP
    // Date accepts minutes above 59 and converts them to hours itself
    onSelectTime(new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, rounded))
  }

  return (
    <div
      ref={setNodeRef}
      className={isToday ? 'day-column day-column--today' : 'day-column'}
      onClick={handleClick}
    >
      <AllDayTint events={allDayEvents} />
      {cutBlocks(blocksForDay(items, day), range).map((block) => (
        <TimedBlock
          key={itemKey(block.item)}
          block={block}
          day={day}
          range={range}
          onSelectItem={onSelectItem}
        />
      ))}
      {isToday && isInRange(nowMinute, range) && (
        <div className="day-column__now" style={{ top: topInRange(nowMinute, range) }} />
      )}
    </div>
  )
}
