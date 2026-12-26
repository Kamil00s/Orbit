import { useDraggable } from '@dnd-kit/core'

import type { Item } from '../../api/client'
import { canBeMoved } from '../item/itemTime'
import { MINUTES_IN_DAY, type Block } from './dayLayout'
import { dragId, type DragData } from './dragData'
import { DraggableChip } from './DraggableChip'
import { heightInRange, topInRange, type HourRange } from './hourRange'

type Props = {
  block: Block
  day: Date
  range: HourRange
  onSelectItem: (item: Item) => void
}

/** An event in a day column: grab it to move it, grab its bottom edge to change its length. */
export function TimedBlock({ block, day, range, onSelectItem }: Props) {
  const { item } = block
  const data: DragData = { kind: 'resize', item, day }
  const { setNodeRef, listeners, transform } = useDraggable({ id: dragId(data), data })
  const stretched = transform === null ? 0 : transform.y // pixels, while the edge is being dragged
  const endsToday = block.end < MINUTES_IN_DAY // over midnight: the edge is on the next day

  return (
    <div
      className="day-column__block"
      style={{
        top: topInRange(block.start, range),
        height: `max(12px, calc(${heightInRange(block.end - block.start, range)} + ${stretched}px))`,
        left: `${(block.column / block.columnCount) * 100}%`,
        width: `${100 / block.columnCount}%`,
      }}
      onClick={(event) => event.stopPropagation()} // a click on an event isn't "empty place"
    >
      <DraggableChip item={item} day={day} onSelect={onSelectItem} />
      {endsToday && canBeMoved(item) && (
        <div ref={setNodeRef} className="day-column__resize" {...listeners} />
      )}
    </div>
  )
}
