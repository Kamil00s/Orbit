import { useDraggable } from '@dnd-kit/core'

import type { Item } from '../../api/client'
import { ItemChip } from '../item/ItemChip'
import { canBeMoved } from '../item/itemTime'
import { dragId, type DragData } from './dragData'

type Props = { item: Item; day: Date; onSelect: (item: Item) => void }

/** A chip that can be grabbed and moved to another day. */
export function DraggableChip({ item, day, onSelect }: Props) {
  const data: DragData = { kind: 'move', item, day }
  // listeners = the mouse and touch events that start dragging
  const { setNodeRef, listeners, isDragging } = useDraggable({
    id: dragId(data),
    data,
    disabled: !canBeMoved(item),
  })

  return (
    <div
      ref={setNodeRef}
      className={isDragging ? 'draggable draggable--active' : 'draggable'}
      {...listeners}
    >
      <ItemChip item={item} onSelect={onSelect} />
    </div>
  )
}
