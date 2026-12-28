import { useDroppable } from '@dnd-kit/core'

import type { DayItem, Item } from '../../api/client'
import { itemKey } from '../item/itemTime'
import { t } from '../../language/language'
import { itemsOnDay } from './dayLayout'
import { startOfDay, toDayString } from './days'
import { dropId, type DropData } from './dragData'
import { DraggableChip } from './DraggableChip'

type Props = {
  day: Date
  isOutside: boolean // belongs to the previous or next month
  items: Item[]
  maxChips: number // more would not fit; the rest is under "+2 more"
  now: Date
  onSelectItem: (item: Item) => void
  onToggleItem: (item: DayItem) => void
  onSelectDay: (day: Date) => void
  onOpenDay: (day: Date) => void
}

/** One square of the month. A click on an empty place adds something on that day. */
export function MonthDay({
  day,
  isOutside,
  items,
  maxChips,
  now,
  onSelectItem,
  onToggleItem,
  onSelectDay,
  onOpenDay,
}: Props) {
  const data: DropData = { kind: 'month', day, firstMinute: 0, minutesShown: 0 }
  const { setNodeRef, isOver } = useDroppable({ id: dropId(data), data })
  const isToday = startOfDay(now).getTime() === day.getTime()
  const dayItems = itemsOnDay(items, day)
  const hiddenCount = Math.max(0, dayItems.length - maxChips)

  let className = 'month-day'
  if (isOutside) className += ' month-day--outside'
  if (isOver) className += ' month-day--over' // something is being dragged over it
  if (isToday) className += ' month-day--today'

  return (
    <div ref={setNodeRef} className={className} onClick={() => onSelectDay(day)}>
      {/* stopPropagation: a click on a button isn't a click on an empty place */}
      <div className="month-day__content" onClick={(event) => event.stopPropagation()}>
        <div className="month-day__top">
          <button
            className="month-day__number"
            type="button"
            aria-label={t('Open {day}', { day: toDayString(day) })}
            onClick={() => onOpenDay(day)}
          >
            {day.getDate()}
          </button>
          {hiddenCount > 0 && (
            <button
              className="more-button"
              type="button"
              aria-label={t('{count} more', { count: hiddenCount })} // on a phone only the number is visible
              onClick={() => onOpenDay(day)}
            >
              +{hiddenCount}
              <span className="more-button__word"> {t('more')}</span>
            </button>
          )}
        </div>
        {dayItems.slice(0, maxChips).map((item) => (
          <DraggableChip
            key={itemKey(item)}
            item={item}
            day={day}
            onSelect={onSelectItem}
            onToggle={onToggleItem}
          />
        ))}
      </div>
    </div>
  )
}
