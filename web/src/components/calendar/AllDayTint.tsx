import type { CSSProperties } from 'react'

import type { TimedItem } from '../../api/client'
import { categoryCssColor } from '../category/categoryColor'
import { itemKey, otherOwner } from '../item/itemTime'
import { personCssColor } from '../sharing/personColor'

type Props = {
  events: TimedItem[] // all-day events of one day
}

/** The whole day column in the color of its all-day event; several events share the width.
 * Only a background: the title is in the strip above, and clicks go through to the hours. */
export function AllDayTint({ events }: Props) {
  return (
    <div className="all-day-tint" aria-hidden="true">
      {events.map((event) => {
        const owner = otherOwner(event)
        const color = owner ? personCssColor(owner) : categoryCssColor(event.category)
        return (
          <div
            key={itemKey(event)}
            className="all-day-tint__event"
            style={{ '--chip-color': color } as CSSProperties}
          />
        )
      })}
    </div>
  )
}
