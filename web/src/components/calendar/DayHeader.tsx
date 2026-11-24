import type { Item } from '../../api/client'
import { ItemChip } from '../item/ItemChip'
import { LOCALE, startOfDay, toDayString } from './days'

type Props = {
  day: Date
  items: Item[] // things without an hour
  now: Date
  onSelectItem: (item: Item) => void
  onSelectDay: (day: Date) => void
}

/** Top of a day: its name and a strip with things that have a day but no hour. */
export function DayHeader({ day, items, now, onSelectItem, onSelectDay }: Props) {
  const isToday = startOfDay(now).getTime() === day.getTime()

  return (
    <div className="day-header">
      <div className={isToday ? 'day-header__name day-header__name--today' : 'day-header__name'}>
        {day.toLocaleDateString(LOCALE, { weekday: 'short' })} <strong>{day.getDate()}</strong>
      </div>
      {items.map((item) => (
        <ItemChip key={item.id} item={item} onSelect={onSelectItem} />
      ))}
      <button
        className="day-header__add"
        type="button"
        aria-label={`Add without an hour, ${toDayString(day)}`}
        onClick={() => onSelectDay(day)}
      >
        +
      </button>
    </div>
  )
}
