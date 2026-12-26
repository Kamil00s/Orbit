import type { CSSProperties } from 'react'

import type { Item } from '../../api/client'
import { categoryCssColor } from '../category/categoryColor'
import { personCssColor } from '../sharing/personColor'
import { hoursText, isDone, isTimed, isWaiting, occurrenceDay } from './itemTime'
import { ITEM_TYPES } from './itemTypes'

type Props = { item: Item; onSelect: (item: Item) => void }

/** One item as a tile on the calendar. Color: its category, or the person whose it is. */
export function ItemChip({ item, onSelect }: Props) {
  const { label, icon } = ITEM_TYPES[item.type]
  const sharedBy = isTimed(item) ? item.sharedBy : undefined
  const color = sharedBy ? personCssColor(sharedBy) : categoryCssColor(item.category)

  let className = 'item-chip'
  if (isDone(item)) className += ' item-chip--done'
  if (sharedBy) className += ' item-chip--shared'
  if (isWaiting(item)) className += ' item-chip--waiting'

  return (
    <button
      className={className}
      type="button"
      // --chip-color is a CSS variable; React's types only know standard properties, hence `as`
      style={{ '--chip-color': color } as CSSProperties}
      title={`${label}: ${item.title}`}
      onClick={() => onSelect(item)}
    >
      <span className="item-chip__title">
        {icon && <span aria-hidden="true">{icon} </span>}
        {item.title}
      </span>
      {isTimed(item) && (
        <span className="item-chip__time">
          {hoursText(item)}
          {occurrenceDay(item) !== null && ' ⟳'}
        </span>
      )}
      {sharedBy && <span className="item-chip__time">{sharedBy.username}</span>}
    </button>
  )
}
