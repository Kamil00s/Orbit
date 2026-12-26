import type { CSSProperties } from 'react'

import type { DayItem, Item } from '../../api/client'
import { categoryCssColor } from '../category/categoryColor'
import { personCssColor } from '../sharing/personColor'
import { hoursText, isDone, isTimed, isWaiting, occurrenceDay } from './itemTime'
import { ITEM_TYPES } from './itemTypes'

type Props = {
  item: Item
  onSelect: (item: Item) => void
  onToggle?: (item: DayItem) => void // ticked as done, or back; missing where only events are
}

/** One item as a tile on the calendar. Color: its category, or the person whose it is. */
export function ItemChip({ item, onSelect, onToggle }: Props) {
  const { label, icon } = ITEM_TYPES[item.type]
  const sharedBy = isTimed(item) ? item.sharedBy : undefined
  const color = sharedBy ? personCssColor(sharedBy) : categoryCssColor(item.category)

  let className = 'item-chip'
  if (isDone(item)) className += ' item-chip--done'
  if (sharedBy) className += ' item-chip--shared'
  if (isWaiting(item)) className += ' item-chip--waiting'

  return (
    <div
      className={className}
      // --chip-color is a CSS variable; React's types only know standard properties, hence `as`
      style={{ '--chip-color': color } as CSSProperties}
    >
      {onToggle && !isTimed(item) && (
        <input
          className="item-chip__check"
          type="checkbox"
          checked={isDone(item)}
          onChange={() => onToggle(item)}
          aria-label={`Done: ${item.title}`}
        />
      )}
      <button
        className="item-chip__open"
        type="button"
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
    </div>
  )
}
