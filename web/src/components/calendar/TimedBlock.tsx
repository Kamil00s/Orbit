import { useDraggable } from '@dnd-kit/core'
import type { CSSProperties } from 'react'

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

const OVERLAP = 1.7 // how many columns wide a tile is when another one lies on its right side

/** An event in a day column: grab it to move it, grab its bottom edge to change its length. */
export function TimedBlock({ block, day, range, onSelectItem }: Props) {
  const { item } = block
  const data: DragData = { kind: 'resize', item, day }
  const { setNodeRef, listeners, transform } = useDraggable({ id: dragId(data), data })
  const stretched = transform === null ? 0 : transform.y // pixels, while the edge is being dragged
  // Events at the same time lie on each other like cards, so a clash of plans is easy to see.
  // The last card has nothing on it and must not stick out of the day, so it isn't widened.
  const isLastColumn = block.column === block.columnCount - 1
  const columnsWide = isLastColumn ? 1 : OVERLAP
  let className = 'day-column__block'
  if (!isLastColumn) className += ' day-column__block--covered'
  if (block.column > 0) className += ' day-column__block--on-top'
  const endsToday = block.end < MINUTES_IN_DAY // over midnight: the edge is on the next day

  return (
    <div
      className={className}
      // --card is a CSS variable; React's types only know standard properties, hence `as`
      style={{
        top: topInRange(block.start, range),
        height: `max(12px, calc(${heightInRange(block.end - block.start, range)} + ${stretched}px))`,
        left: `${(block.column / block.columnCount) * 100}%`,
        width: `${(columnsWide / block.columnCount) * 100}%`,
        '--card': block.column, // the order of the cards: the further right, the higher
      } as CSSProperties}
      onClick={(event) => event.stopPropagation()} // a click on an event isn't "empty place"
    >
      <DraggableChip item={item} day={day} onSelect={onSelectItem} />
      {endsToday && canBeMoved(item) && (
        <div ref={setNodeRef} className="day-column__resize" {...listeners} />
      )}
    </div>
  )
}
