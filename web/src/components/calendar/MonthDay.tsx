import type { Item } from '../../api/client'
import { ItemChip } from '../item/ItemChip'
import { itemsOnDay } from './dayLayout'
import { startOfDay, toDayString } from './days'

type Props = {
  day: Date
  isOutside: boolean // belongs to the previous or next month
  items: Item[]
  now: Date
  onSelectItem: (item: Item) => void
  onSelectDay: (day: Date) => void
  onOpenDay: (day: Date) => void
}

const MAX_CHIPS = 3 // more would not fit; the rest is under "+2 more"

/** One square of the month. A click on an empty place adds something on that day. */
export function MonthDay({
  day,
  isOutside,
  items,
  now,
  onSelectItem,
  onSelectDay,
  onOpenDay,
}: Props) {
  const isToday = startOfDay(now).getTime() === day.getTime()
  const dayItems = itemsOnDay(items, day)
  const hiddenCount = Math.max(0, dayItems.length - MAX_CHIPS)

  let className = 'month-day'
  if (isOutside) className += ' month-day--outside'
  if (isToday) className += ' month-day--today'

  return (
    <div className={className} onClick={() => onSelectDay(day)}>
      {/* stopPropagation: a click on a button isn't a click on an empty place */}
      <div className="month-day__content" onClick={(event) => event.stopPropagation()}>
        <button
          className="month-day__button month-day__number"
          type="button"
          aria-label={`Open ${toDayString(day)}`}
          onClick={() => onOpenDay(day)}
        >
          {day.getDate()}
        </button>
        {dayItems.slice(0, MAX_CHIPS).map((item) => (
          <ItemChip key={item.id} item={item} onSelect={onSelectItem} />
        ))}
        {hiddenCount > 0 && (
          <button className="month-day__button" type="button" onClick={() => onOpenDay(day)}>
            +{hiddenCount} more
          </button>
        )}
      </div>
    </div>
  )
}
