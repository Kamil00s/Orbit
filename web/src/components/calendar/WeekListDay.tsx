import { useDroppable } from '@dnd-kit/core'

import type { DayItem, Item } from '../../api/client'
import { itemKey } from '../item/itemTime'
import { t } from '../../language/language'
import { itemsOnDay } from './dayLayout'
import { LOCALE, toDayString } from './days'
import { dropId, type DropData } from './dragData'
import { DraggableChip } from './DraggableChip'

type Props = {
  day: Date
  isToday: boolean
  items: Item[]
  onSelectItem: (item: Item) => void
  onToggleItem: (item: DayItem) => void
  onSelectDay: (day: Date) => void
  onOpenDay: (day: Date) => void
}

/** One day of the week list: its date on the left, everything that happens on the right. */
export function WeekListDay({
  day,
  isToday,
  items,
  onSelectItem,
  onToggleItem,
  onSelectDay,
  onOpenDay,
}: Props) {
  // "month": dropping something here changes its day and leaves the hour, like in the month
  const data: DropData = { kind: 'month', day, firstMinute: 0, minutesShown: 0 }
  const { setNodeRef, isOver } = useDroppable({ id: dropId(data), data })

  let className = 'week-list__day'
  if (isToday) className += ' week-list__day--today'
  if (isOver) className += ' week-list__day--over'

  return (
    <section ref={setNodeRef} className={className} onClick={() => onSelectDay(day)}>
      {/* stopPropagation: a click on a button isn't a click on an empty place */}
      <button
        className="week-list__date"
        type="button"
        aria-label={t('Open {day}', { day: toDayString(day) })}
        onClick={(event) => {
          event.stopPropagation()
          onOpenDay(day)
        }}
      >
        {day.toLocaleDateString(LOCALE, { weekday: 'short' })}
        <strong>{day.getDate()}</strong>
      </button>
      <div className="week-list__items">
        {itemsOnDay(items, day).map((item) => (
          <div key={itemKey(item)} onClick={(event) => event.stopPropagation()}>
            <DraggableChip item={item} day={day} onSelect={onSelectItem} onToggle={onToggleItem} />
          </div>
        ))}
      </div>
    </section>
  )
}
