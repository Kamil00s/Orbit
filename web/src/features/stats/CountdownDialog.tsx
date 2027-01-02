import type { Category, Item } from '../../api/client'
import { CategoryDot } from '../../components/category/CategoryDot'
import { dateText } from '../../components/item/itemTime'
import { Dialog } from '../../components/ui/Dialog'
import { Icon } from '../../components/ui/Icon'
import { t } from '../../language/language'
import { isPinned } from './timeLeft'

type Props = {
  categories: Category[]
  text: string
  onChangeText: (text: string) => void
  items: Item[]
  isLoading: boolean
  errorMessage: string | null
  onToggleCategory: (category: Category) => void
  onToggleItem: (item: Item) => void
  onClose: () => void
}

/** What to count down to: whole categories on top, single things below. */
export function CountdownDialog({
  categories,
  text,
  onChangeText,
  items,
  isLoading,
  errorMessage,
  onToggleCategory,
  onToggleItem,
  onClose,
}: Props) {
  return (
    <Dialog title={t('What to count down to')} onClose={onClose}>
      {categories.length > 0 && (
        <>
          <h3 className="countdown-dialog__heading">{t('Whole categories')}</h3>
          <div className="form-suggestions">
            {categories.map((category) => (
              <button
                key={category.id}
                className="pill"
                type="button"
                aria-pressed={category.in_countdown}
                title={category.in_countdown ? t('Unpin') : undefined}
                onClick={() => onToggleCategory(category)}
              >
                <CategoryDot category={category} />
                {category.name}
                {/* hidden from screen readers: they already say that the button is pressed */}
                {category.in_countdown && <span aria-hidden="true"> ✕</span>}
              </button>
            ))}
          </div>
          <p className="form-note">{t('Also everything you add to them later.')}</p>
        </>
      )}
      <h3 className="countdown-dialog__heading">{t('Single events and tasks')}</h3>
      <input
        className="input search__field"
        type="search"
        value={text}
        onChange={(event) => onChangeText(event.target.value)}
        placeholder={t('Title, location or notes')}
        aria-label={t('Search')}
        maxLength={200}
      />
      {errorMessage !== null && <p className="status status--error">{errorMessage}</p>}
      {!isLoading && errorMessage === null && items.length === 0 && (
        <p className="status">{t('Nothing found.')}</p>
      )}
      <ul className="item-list search__results">
        {items.map((item) => (
          <li key={item.id}>
            <button
              className="search__result countdown-dialog__item"
              type="button"
              aria-pressed={isPinned(item)}
              title={isPinned(item) ? t('Unpin') : t('Pin')}
              onClick={() => onToggleItem(item)}
            >
              <span>
                <CategoryDot category={item.category} /> {item.title}
              </span>
              <span className="search__when">{dateText(item)}</span>
              <span className="countdown-dialog__pin">
                <Icon name="pin" />
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="dialog__actions">
        <button className="button" type="button" onClick={onClose}>
          {t('Done')}
        </button>
      </div>
    </Dialog>
  )
}
