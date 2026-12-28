import type { Item } from '../../api/client'
import { itemKey } from '../item/itemTime'
import { toDayString } from './days'

/** What is being dragged. `day`: where it was grabbed (an event can be on two days). */
export type DragData = { kind: 'move' | 'resize'; item: Item; day: Date }

/** Where it can be dropped: hours of a day, the strip above them, or a square of the month. */
export type DropData = {
  kind: 'hours' | 'strip' | 'month'
  day: Date
  firstMinute: number // of the day, at its top edge
  minutesShown: number // how much time its height means; 0 = it doesn't show hours
}

// dnd-kit wants a unique name for everything that can be dragged or dropped on
export function dragId({ kind, item, day }: DragData): string {
  return `${kind} ${itemKey(item)} ${toDayString(day)}`
}

export function dropId({ kind, day }: DropData): string {
  return `${kind} ${toDayString(day)}`
}
