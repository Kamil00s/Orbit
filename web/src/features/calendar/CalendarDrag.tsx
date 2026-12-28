import {
  DndContext,
  DragOverlay,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useSensor,
  useSensors,
  type DragMoveEvent,
} from '@dnd-kit/core'
import { useState, type ReactNode } from 'react'

import type { Item, ItemCreate } from '../../api/client'
import type { DragData, DropData } from '../../components/calendar/dragData'
import { startOfDay } from '../../components/calendar/days'
import { ItemChip } from '../../components/item/ItemChip'
import { isTimed, occurrenceDay } from '../../components/item/itemTime'
import { applyChange, useUpdateItem } from '../../hooks/useItems'
import { ScopeDialog } from '../items/ScopeDialog'
import { t } from '../../language/language'
import { dropItem } from './dropItem'

type Change = { item: Item; data: ItemCreate }

/** What the drag would change if it ended right now. */
function readDrag(event: DragMoveEvent): Change | null {
  if (event.over === null) return null // not above any day
  const drag = event.active.data.current as DragData // dnd-kit doesn't know our types
  const drop = event.over.data.current as DropData
  const { top, height } = event.over.rect
  const moved = (event.delta.y / height) * drop.minutesShown
  // the top edge of the dragged tile shows the hour: that's where an event would begin
  const tileTop = event.active.rect.current.translated?.top ?? top
  const landed = drop.firstMinute + ((tileTop - top) / height) * drop.minutesShown
  const data = dropItem(drag, drop, moved, landed)
  return data === null ? null : { item: drag.item, data }
}

/** Makes everything inside draggable, and saves the result. */
export function CalendarDrag({ children }: { children: ReactNode }) {
  const updateItem = useUpdateItem()
  const [active, setActive] = useState<DragData | null>(null)
  const [preview, setPreview] = useState<Change | null>(null)
  const [waiting, setWaiting] = useState<Change | null>(null) // repeating: only this or all future?
  const sensors = useSensors(
    // a few pixels of movement, so that a normal click still opens the item
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    // on a phone: hold for a moment, so that a normal swipe still scrolls
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
  )

  function finish(change: Change | null) {
    setActive(null)
    setPreview(null)
    if (change === null) return
    if (occurrenceDay(change.item) !== null) setWaiting(change)
    else updateItem.mutate({ ...change, scope: 'this' })
  }

  const shown = active && (preview ? applyChange(active.item, preview.data) : active.item)

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin} // the day under the pointer, not under the chip's middle
      onDragStart={(event) => setActive(event.active.data.current as DragData)}
      onDragMove={(event) => setPreview(readDrag(event))}
      onDragEnd={(event) => finish(readDrag(event))}
      onDragCancel={() => finish(null)}
    >
      {children}
      {updateItem.isError && (
        <p className="status status--error">{t('Could not move:')} {updateItem.error.message}</p>
      )}
      {/* a copy that follows the pointer above everything, already with the new hours */}
      <DragOverlay className="drag-overlay" dropAnimation={null}>
        {active?.kind === 'move' && shown && (
          <ItemChip
            item={shown}
            day={isTimed(shown) ? startOfDay(new Date(shown.starts_at)) : active.day}
            onSelect={() => {}}
            onToggle={() => {}}
          />
        )}
      </DragOverlay>
      {waiting !== null && (
        <ScopeDialog
          title={t('Move repeating event')}
          onChoose={(scope) => {
            updateItem.mutate({ ...waiting, scope })
            setWaiting(null)
          }}
          onClose={() => setWaiting(null)}
          isSaving={false}
          errorMessage={null}
        />
      )}
    </DndContext>
  )
}
