import type { TimedItem } from '../../api/client'
import { blocksForDay, minutesOfDay, type Block } from './dayLayout'
import { startOfDay } from './days'

/** Which hours a day column shows: from `first` (included) to `last` (not included). */
export type HourRange = { first: number; last: number }

export const WHOLE_DAY: HourRange = { first: 0, last: 24 }
const MORNING = 8 * 60 // in minutes
const DAYTIME: HourRange = { first: 7, last: 23 } // nothing usually happens at night

/**
 * Daytime, made longer only when an event begins or ends outside of it.
 * The morning part of an event from the evening before doesn't count: its beginning is visible.
 */
export function visibleHours(items: TimedItem[], days: Date[]): HourRange {
  let { first, last } = DAYTIME
  for (const day of days) {
    const startingToday = items.filter(
      (item) => startOfDay(new Date(item.starts_at)).getTime() === day.getTime(),
    )
    for (const block of blocksForDay(startingToday, day)) {
      first = Math.min(first, Math.floor(block.start / 60))
      last = Math.max(last, Math.ceil(block.end / 60))
    }
  }
  return { first, last }
}

/**
 * Where to scroll when the hours don't fit (on a phone): an hour before now, or before the
 * first event when today isn't shown.
 */
export function firstMinuteToSee(items: TimedItem[], days: Date[], now: Date): number {
  const isTodayShown = days.some((day) => day.getTime() === startOfDay(now).getTime())
  if (isTodayShown) return minutesOfDay(now) - 60
  const starts = days.flatMap((day) => blocksForDay(items, day)).map((block) => block.start)
  return starts.length === 0 ? MORNING : Math.min(...starts) - 60
}

export function hoursIn({ first, last }: HourRange): number[] {
  return Array.from({ length: last - first }, (_, index) => first + index)
}

export function minutesIn({ first, last }: HourRange): number {
  return (last - first) * 60
}

/** Blocks cut to the visible hours; those completely outside are left out. */
export function cutBlocks(blocks: Block[], { first, last }: HourRange): Block[] {
  return blocks
    .map((block) => ({
      ...block,
      start: Math.max(block.start, first * 60),
      end: Math.min(block.end, last * 60),
    }))
    .filter((block) => block.start < block.end)
}

/** Height of this many minutes, as CSS. */
export function heightInRange(minutes: number, range: HourRange): string {
  return `${(minutes / minutesIn(range)) * 100}%`
}

/** Distance from the top of the column to this minute of the day, as CSS. */
export function topInRange(minute: number, range: HourRange): string {
  return heightInRange(minute - range.first * 60, range)
}

export function isInRange(minute: number, { first, last }: HourRange): boolean {
  return first * 60 <= minute && minute < last * 60
}
