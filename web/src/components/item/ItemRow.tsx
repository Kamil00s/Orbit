import type { Item } from '../../api/client'
import { ITEM_TYPES } from './itemTypes'

type Props = { item: Item; onSelect: (item: Item) => void }

/** One item as a list row. */
export function ItemRow({ item, onSelect }: Props) {
  return (
    <li>
      <button className="item-row" type="button" onClick={() => onSelect(item)}>
        <span>{item.title}</span>
        <span className="item-row__type">{ITEM_TYPES[item.type].label}</span>
      </button>
    </li>
  )
}
