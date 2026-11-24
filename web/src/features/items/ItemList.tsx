import type { Item } from '../../api/client'
import { ItemRow } from '../../components/item/ItemRow'

type Props = { items: Item[]; onSelect: (item: Item) => void }

export function ItemList({ items, onSelect }: Props) {
  if (items.length === 0) {
    return <p className="status">Pusto. Dodaj pierwszą rzecz powyżej.</p>
  }
  return (
    <ul className="item-list">
      {items.map((item) => (
        <ItemRow key={item.id} item={item} onSelect={onSelect} />
      ))}
    </ul>
  )
}
