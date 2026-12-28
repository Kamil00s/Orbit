import { useDraggable } from '@dnd-kit/core'

import type { DayItem, Item } from '../../api/client'
import { ItemChip } from '../item/ItemChip'
import { canBeMoved, isTimed, lastDayOf, takesSeveralDays } from '../item/itemTime'
import { startOfDay } from './days'
import { dragId, type DragData } from './dragData'

type Props = {
  item: Item
  day: Date
  onSelect: (item: Item) => void
  onToggle?: (item: DayItem) => void
}

/** A chip that can be grabbed and moved to another day. */
export function DraggableChip({ item, day, onSelect, onToggle }: Props) {
  const data: DragData = { kind: 'move', item, day }
  // listeners = the mouse and touch events that start dragging
  const { setNodeRef, listeners, isDragging } = useDraggable({
    id: dragId(data),
    data,
    disabled: !canBeMoved(item),
  })

  let className = 'draggable'
  if (isDragging) className += ' draggable--active'
  if (isTimed(item) && takesSeveralDays(item)) {
    // several days: tiles without rounded corners between them look like one long bar
    if (startOfDay(new Date(item.starts_at)) < day) className += ' draggable--began-before'
    if (lastDayOf(item) > day) className += ' draggable--goes-on'
  }

  return (
    <div
      ref={setNodeRef}
      className={className}
      {...listeners}
    >
      <ItemChip item={item} day={day} onSelect={onSelect} onToggle={onToggle} />
    </div>
  )
}
