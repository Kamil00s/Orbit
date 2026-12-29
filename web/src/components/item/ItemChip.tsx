import { useState, type CSSProperties } from 'react'

import type { DayItem, Item } from '../../api/client'
import { categoryCssColor } from '../category/categoryColor'
import { personCssColor } from '../sharing/personColor'
import { t } from '../../language/language'
import { hoursNote, hoursText, isDone, isTimed, otherOwner } from './itemTime'
import { ITEM_TYPES } from './itemTypes'

type Props = {
  item: Item
  day: Date // where it is drawn: an event can take several days
  onSelect: (item: Item) => void
  onToggle?: (item: DayItem) => void // ticked as done, or back; missing where only events are
}

/** One item as a tile on the calendar. Color: its category, or the person whose it is. */
export function ItemChip({ item, day, onSelect, onToggle }: Props) {
  // ticked here a moment ago; without it every done task would flash when the calendar opens
  const [isJustTicked, setIsJustTicked] = useState(false)
  const { label } = ITEM_TYPES[item.type]
  const owner = otherOwner(item)
  const note = hoursNote(item, day)
  // shown by the browser when the mouse stops on the tile; \n starts a new line there
  const hoverHours = isTimed(item) ? `\n${hoursText(item)}` : ''
  const color = owner ? personCssColor(owner) : categoryCssColor(item.category)

  let className = 'item-chip'
  if (isDone(item)) className += ' item-chip--done'
  if (isDone(item) && isJustTicked) className += ' item-chip--just-ticked'
  if (owner) className += ' item-chip--shared'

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
          onChange={() => {
            setIsJustTicked(!isDone(item))
            onToggle(item)
          }}
          aria-label={t('Done: {title}', { title: item.title })}
        />
      )}
      <button
        className="item-chip__open"
        type="button"
        title={`${label}: ${item.title}${hoverHours}`}
        onClick={() => onSelect(item)}
      >
        <span className="item-chip__title">{item.title}</span>
        {note !== '' && <span className="item-chip__time">{note}</span>}
        {owner && <span className="item-chip__time">{owner.username}</span>}
      </button>
    </div>
  )
}
