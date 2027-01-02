import type { Item } from '../../api/client'
import { CategoryDot } from '../../components/category/CategoryDot'
import { dateText } from '../../components/item/itemTime'
import { Icon } from '../../components/ui/Icon'
import { t } from '../../language/language'
import { timeLeft } from './timeLeft'

type Props = { item: Item; now: Date; onSelect: () => void; onUnpin: () => void }

/** How much time is left to one thing. A click opens it, like in the calendar. "Unpin" only takes
 * it out of the countdown; the thing itself stays in the calendar. */
export function CountdownCard({ item, now, onSelect, onUnpin }: Props) {
  const { value, unit, rest } = timeLeft(item, now)

  return (
    // two buttons next to each other, because HTML doesn't allow a button inside a button
    <div className="countdown-card">
      <button className="countdown-card__open" type="button" onClick={onSelect}>
        <span className="countdown-card__title">
          <CategoryDot category={item.category} /> {item.title}
        </span>
        <span className="countdown-card__left">
          <strong>{value}</strong> {unit} {rest}
        </span>
        <span className="countdown-card__date">{dateText(item)}</span>
      </button>
      <button
        className="countdown-card__unpin"
        type="button"
        title={t('Unpin')}
        aria-label={t('Unpin: {title}', { title: item.title })}
        onClick={onUnpin}
      >
        <Icon name="pin" />
      </button>
    </div>
  )
}
