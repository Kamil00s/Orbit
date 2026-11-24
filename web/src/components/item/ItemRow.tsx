import type { DayItem } from '../../api/client'
import { fromDayString, shortDay } from '../calendar/days'
import { CategoryDot } from '../category/CategoryDot'
import { isDone } from './itemTime'
import { ITEM_TYPES } from './itemTypes'

type Props = {
  item: DayItem
  onSelect: (item: DayItem) => void
  onToggle: (item: DayItem) => void
}

/** One item as a list row: a checkbox to tick it, the rest of the row opens it. */
export function ItemRow({ item, onSelect, onToggle }: Props) {
  return (
    <li className={isDone(item) ? 'item-row item-row--done' : 'item-row'}>
      <input
        className="item-row__check"
        type="checkbox"
        checked={isDone(item)}
        onChange={() => onToggle(item)}
        aria-label={`Done: ${item.title}`}
      />
      <button className="item-row__open" type="button" onClick={() => onSelect(item)}>
        <span className="item-row__title">{item.title}</span>
        <span className="item-row__meta">
          {item.category !== null && (
            <span>
              <CategoryDot category={item.category} /> {item.category.name}
            </span>
          )}
          <span>{ITEM_TYPES[item.type].label}</span>
          {item.due_at !== null && <span>{shortDay(fromDayString(item.due_at))}</span>}
        </span>
      </button>
    </li>
  )
}
