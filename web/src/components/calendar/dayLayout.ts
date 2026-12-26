import type { Item, TimedItem } from '../../api/client'
import { isTimed, itemsDueOn } from '../item/itemTime'
import { addDays, startOfDay } from './days'

export const MINUTES_IN_DAY = 24 * 60
const MINUTES_WITHOUT_END = 60 // how tall to draw an event with no end; nothing is saved
const SHORTEST_BLOCK = 30 // shorter ones would be too small to read and click

/** Where to draw one event in a day column. Minutes are counted from midnight on the clock. */
export type Block = {
  item: TimedItem
  start: number
  end: number
  column: number // events at the same time stand next to each other
  columnCount: number
}

export function minutesOfDay(moment: Date): number {
  return moment.getHours() * 60 + moment.getMinutes()
}

/** Blocks for one day. An event over midnight gives one block on each day it touches. */
export function blocksForDay(items: TimedItem[], day: Date): Block[] {
  const blocks = items
    .filter((item) => touchesDay(item, day))
    .map((item) => ({ item, ...minutesOnDay(item, day), column: 0, columnCount: 1 }))
    .sort((a, b) => a.start - b.start || b.end - a.end)
  placeSideBySide(blocks)
  return blocks
}

/** Everything on one day. Events first (from the earliest): when a month square is too low
 * for everything, the calendar must not hide them behind tasks. */
export function itemsOnDay(items: Item[], day: Date): Item[] {
  const events = items
    .filter(isTimed)
    .filter((item) => touchesDay(item, day))
    .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime())
  return [...events, ...itemsDueOn(items, day)]
}

function touchesDay(item: TimedItem, day: Date): boolean {
  const dayStart = startOfDay(day)
  const dayEnd = addDays(dayStart, 1)
  const start = new Date(item.starts_at)
  if (start >= dayEnd) return false
  if (start >= dayStart) return true
  return item.ends_at !== null && new Date(item.ends_at) > dayStart // started on an earlier day
}

function minutesOnDay(item: TimedItem, day: Date): { start: number; end: number } {
  const dayStart = startOfDay(day)
  const dayEnd = addDays(dayStart, 1)
  const itemStart = new Date(item.starts_at)

  // keep at least SHORTEST_BLOCK of space before midnight
  const start =
    itemStart < dayStart ? 0 : Math.min(minutesOfDay(itemStart), MINUTES_IN_DAY - SHORTEST_BLOCK)

  let end = start + MINUTES_WITHOUT_END
  if (item.ends_at !== null) {
    const itemEnd = new Date(item.ends_at)
    end = itemEnd >= dayEnd ? MINUTES_IN_DAY : minutesOfDay(itemEnd)
  }
  // At night when clocks go back, an event can end "before" it starts on the clock (2:50 -> 2:10)
  end = Math.max(end, start + SHORTEST_BLOCK)
  return { start, end: Math.min(end, MINUTES_IN_DAY) }
}

/**
 * Sets column and columnCount. Goes through blocks from the earliest and puts each one in the
 * first column that is already free. A group = blocks that overlap, so they share the width.
 */
function placeSideBySide(blocks: Block[]): void {
  let group: Block[] = []
  let columnEnds: number[] = [] // when each column of the current group becomes free

  for (const block of blocks) {
    const isGroupOver = columnEnds.every((end) => end <= block.start)
    if (isGroupOver) {
      group = []
      columnEnds = []
    }

    const freeColumn = columnEnds.findIndex((end) => end <= block.start)
    block.column = freeColumn === -1 ? columnEnds.length : freeColumn
    columnEnds[block.column] = block.end

    group.push(block)
    for (const member of group) member.columnCount = columnEnds.length
  }
}
