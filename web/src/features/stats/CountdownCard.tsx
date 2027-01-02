import type { Item } from '../../api/client'
import { CategoryDot } from '../../components/category/CategoryDot'
import { dateText } from '../../components/item/itemTime'
import { timeLeft } from './timeLeft'

type Props = { item: Item; now: Date; onSelect: () => void }

/** How much time is left to one thing. A click opens it, like in the calendar. */
export function CountdownCard({ item, now, onSelect }: Props) {
  const { value, unit, rest } = timeLeft(item, now)

  return (
    <button className="countdown-card" type="button" onClick={onSelect}>
      <span className="countdown-card__title">
        <CategoryDot category={item.category} /> {item.title}
      </span>
      <span className="countdown-card__left">
        <strong>{value}</strong> {unit} {rest}
      </span>
      <span className="countdown-card__date">{dateText(item)}</span>
    </button>
  )
}
