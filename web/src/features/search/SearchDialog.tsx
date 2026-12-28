import type { Item } from '../../api/client'
import { fromDayString, shortDayWithYear } from '../../components/calendar/days'
import { CategoryDot } from '../../components/category/CategoryDot'
import { hoursText, isTimed, itemKey } from '../../components/item/itemTime'
import { Dialog } from '../../components/ui/Dialog'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { t } from '../../language/language'

type Props = {
  text: string
  onChangeText: (text: string) => void
  results: Item[] | null // null = nothing typed, or still waiting for the first answer
  error: Error | null
  onSelect: (item: Item) => void
  onClose: () => void
}

/** "Fri 27 Nov 2026, 18:00", or nothing for a task without a day. */
function whenText(item: Item): string {
  if (isTimed(item)) {
    return `${shortDayWithYear(new Date(item.starts_at))}, ${hoursText(item)}`
  }
  return item.due_at === null ? '' : shortDayWithYear(fromDayString(item.due_at))
}

/** One field, and below it everything that matches. */
export function SearchDialog({ text, onChangeText, results, error, onSelect, onClose }: Props) {
  return (
    <Dialog title={t('Search')} onClose={onClose}>
      <input
        className="input search__field"
        type="search"
        value={text}
        onChange={(event) => onChangeText(event.target.value)}
        placeholder={t('Title, location or notes')}
        aria-label={t('Search')}
        maxLength={200}
      />
      {error !== null && <ErrorMessage error={error} />}
      {results?.length === 0 && <p className="status">{t('Nothing found.')}</p>}
      <ul className="item-list search__results">
        {results?.map((item) => (
          <li key={itemKey(item)}>
            <button className="search__result" type="button" onClick={() => onSelect(item)}>
              <span className="search__title">
                <CategoryDot category={item.category} /> {item.title}
              </span>
              <span className="search__when">{whenText(item)}</span>
              {isTimed(item) && item.location !== null && (
                <span className="search__when">{item.location}</span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  )
}
