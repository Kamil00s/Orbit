import type { CSSProperties } from 'react'

import type { Item } from '../../api/client'
import { hoursText, isTimed } from './itemTime'
import { ITEM_TYPES } from './itemTypes'

type Props = { item: Item; onSelect: (item: Item) => void }

/** One item as a tile on the calendar. Color comes from the type configuration. */
export function ItemChip({ item, onSelect }: Props) {
  // --chip-color is a CSS variable; React's types only know standard properties, hence `as`
  const style = { '--chip-color': ITEM_TYPES[item.type].color } as CSSProperties

  return (
    <button className="item-chip" type="button" style={style} onClick={() => onSelect(item)}>
      <span className="item-chip__title">{item.title}</span>
      {isTimed(item) && <span className="item-chip__time">{hoursText(item)}</span>}
    </button>
  )
}
