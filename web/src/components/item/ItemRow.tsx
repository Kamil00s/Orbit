import type { DayItem } from '../../api/client'
import { fromDayString, shortDay } from '../calendar/days'
import { CategoryDot } from '../category/CategoryDot'
import { Icon } from '../ui/Icon'
import { t } from '../../language/language'
import { isDone } from './itemTime'

type Props = {
  item: DayItem
  onSelect: (item: DayItem) => void
  onToggle: (item: DayItem) => void
  onPlan: (item: DayItem) => void // choose an hour, so that it becomes an event
  onDelete: (item: DayItem) => void
}

/** One item as a list row: a checkbox to tick it, buttons to put it in the calendar
 * and to delete it, and the rest of the row opens it. */
export function ItemRow({ item, onSelect, onToggle, onPlan, onDelete }: Props) {
  return (
    <li className={isDone(item) ? 'item-row item-row--done' : 'item-row'}>
      <input
        className="item-row__check"
        type="checkbox"
        checked={isDone(item)}
        onChange={() => onToggle(item)}
        aria-label={t('Done: {title}', { title: item.title })}
      />
      <button className="item-row__open" type="button" onClick={() => onSelect(item)}>
        <span className="item-row__title">{item.title}</span>
        <span className="item-row__meta">
          {item.category !== null && (
            <span>
              <CategoryDot category={item.category} /> {item.category.name}
            </span>
          )}
          {item.due_at !== null && <span>{shortDay(fromDayString(item.due_at))}</span>}
        </span>
      </button>
      {!isDone(item) && (
        <button
          className="item-row__action"
          type="button"
          onClick={() => onPlan(item)}
          aria-label={t('Put in the calendar: {title}', { title: item.title })}
          title={t('Put in the calendar')}
        >
          <Icon name="calendar" />
        </button>
      )}
      <button
        className="item-row__action"
        type="button"
        onClick={() => onDelete(item)}
        aria-label={t('Delete: {title}', { title: item.title })}
        title={t('Delete')}
      >
        <Icon name="trash" />
      </button>
    </li>
  )
}
