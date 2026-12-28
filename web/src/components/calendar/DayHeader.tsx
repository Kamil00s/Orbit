import { useDroppable } from '@dnd-kit/core'

import type { DayItem, Item } from '../../api/client'
import { itemKey } from '../item/itemTime'
import { t } from '../../language/language'
import { LOCALE, startOfDay, toDayString } from './days'
import { dropId, type DropData } from './dragData'
import { DraggableChip } from './DraggableChip'

type Props = {
  day: Date
  items: Item[] // things without an hour
  isOnlyDay: boolean // the day view: there is room for everything
  now: Date
  onSelectItem: (item: Item) => void
  onToggleItem: (item: DayItem) => void
  onSelectDay: (day: Date) => void
  onOpenDay: (day: Date) => void
}

const MAX_CHIPS = 3 // in the week; more would take the place of the hours

/** Top of a day: its name and a strip with things that have a day but no hour. */
export function DayHeader({
  day,
  items,
  isOnlyDay,
  now,
  onSelectItem,
  onToggleItem,
  onSelectDay,
  onOpenDay,
}: Props) {
  const data: DropData = { kind: 'strip', day, firstMinute: 0, minutesShown: 0 }
  const { setNodeRef } = useDroppable({ id: dropId(data), data })
  const isToday = startOfDay(now).getTime() === day.getTime()
  const shownItems = isOnlyDay ? items : items.slice(0, MAX_CHIPS)
  const hiddenCount = items.length - shownItems.length

  return (
    <div ref={setNodeRef} className={isToday ? 'day-header day-header--today' : 'day-header'}>
      <div className={isToday ? 'day-header__name day-header__name--today' : 'day-header__name'}>
        {day.toLocaleDateString(LOCALE, { weekday: 'short' })} <strong>{day.getDate()}</strong>
        <button
          className="day-header__add"
          type="button"
          aria-label={t('Add without an hour, {day}', { day: toDayString(day) })}
          onClick={() => onSelectDay(day)}
        >
          +
        </button>
      </div>
      <div className="day-header__items">
        {shownItems.map((item) => (
          <DraggableChip
            key={itemKey(item)}
            item={item}
            day={day}
            onSelect={onSelectItem}
            onToggle={onToggleItem}
          />
        ))}
      </div>
      {hiddenCount > 0 && (
        <button className="more-button" type="button" onClick={() => onOpenDay(day)}>
          +{hiddenCount} {t('more')}
        </button>
      )}
    </div>
  )
}
