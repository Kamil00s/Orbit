import { expect, test } from 'vitest'

import type { Item, TimedItem } from '../../api/client'
import { blocksForDay, itemsOnDay } from './dayLayout'

const TUESDAY = new Date('2026-11-24T00:00')
const WEDNESDAY = new Date('2026-11-25T00:00')

/** Event from local times, like '2026-11-24T10:00'. */
function event(id: number, start: string, end: string | null = null): TimedItem {
  return {
    id,
    type: 'event',
    title: `event ${id}`,
    category: null,
    guests: [],
    invited_by: null,
    repeat: null,
    occurrence_day: null,
    all_day: false,
    location: null,
    starts_at: new Date(start).toISOString(),
    ends_at: end === null ? null : new Date(end).toISOString(),
    notes: null,
    in_countdown: false,
    steps: [],
    created_at: '2026-11-17T10:00:00Z',
  }
}

/** [start, end] of every block in minutes. */
function times(items: TimedItem[], day: Date): [number, number][] {
  return blocksForDay(items, day).map((block) => [block.start, block.end])
}

/** [id, column, columnCount] of every block. */
function columns(items: TimedItem[]): [number, number, number][] {
  return blocksForDay(items, TUESDAY).map((b) => [b.item.id, b.column, b.columnCount])
}

test('empty calendar gives no blocks', () => {
  expect(blocksForDay([], TUESDAY)).toEqual([])
})

test('event is placed by its local hours, only on its day', () => {
  const items = [event(1, '2026-11-24T10:00', '2026-11-24T11:30')]

  expect(times(items, TUESDAY)).toEqual([[600, 690]])
  expect(times(items, WEDNESDAY)).toEqual([])
})

test('event without an end is drawn as an hour, but not past midnight', () => {
  expect(times([event(1, '2026-11-24T10:00')], TUESDAY)).toEqual([[600, 660]])

  const late = [event(2, '2026-11-24T23:30')]
  expect(times(late, TUESDAY)).toEqual([[1410, 1440]])
  expect(times(late, WEDNESDAY)).toEqual([])
})

test('event over midnight appears on both days', () => {
  const items = [event(1, '2026-11-24T22:00', '2026-11-25T01:00')]

  expect(times(items, TUESDAY)).toEqual([[1320, 1440]])
  expect(times(items, WEDNESDAY)).toEqual([[0, 60]])
})

test('event ending exactly at midnight does not appear on the next day', () => {
  const items = [event(1, '2026-11-24T22:00', '2026-11-25T00:00')]

  expect(times(items, TUESDAY)).toEqual([[1320, 1440]])
  expect(times(items, WEDNESDAY)).toEqual([])
})

test('a very short event is still big enough to click, also just before midnight', () => {
  expect(times([event(1, '2026-11-24T10:00', '2026-11-24T10:05')], TUESDAY)).toEqual([[600, 630]])
  expect(times([event(2, '2026-11-24T23:58')], TUESDAY)).toEqual([[1410, 1440]])
})

test('10:00 stays at 10:00 on the days of clock changes', () => {
  for (const day of ['2026-03-29', '2026-10-25']) {
    const items = [event(1, `${day}T10:00`, `${day}T11:00`)]

    expect(times(items, new Date(`${day}T00:00`))).toEqual([[600, 660]])
  }
})

test('an event that ends "before" its start on the clock still has a height', () => {
  // 25 October: 2:50 summer time -> 2:10 winter time is 20 real minutes
  const item = { ...event(1, '2026-10-25T00:00'), starts_at: '2026-10-25T00:50:00Z' }
  const items = [{ ...item, ends_at: '2026-10-25T01:10:00Z' }]

  expect(times(items, new Date('2026-10-25T00:00'))).toEqual([[170, 200]])
})

test('events one after another use the full width', () => {
  const items = [
    event(1, '2026-11-24T10:00', '2026-11-24T11:00'),
    event(2, '2026-11-24T11:00', '2026-11-24T12:00'),
  ]

  expect(columns(items)).toEqual([
    [1, 0, 1],
    [2, 0, 1],
  ])
})

test('overlapping events share the width, and a free column is used again', () => {
  const items = [
    event(1, '2026-11-24T10:00', '2026-11-24T13:00'),
    event(2, '2026-11-24T10:30', '2026-11-24T11:30'),
    event(3, '2026-11-24T11:30', '2026-11-24T12:30'), // event 2 is over -> takes its column
    event(4, '2026-11-24T15:00', '2026-11-24T16:00'), // alone -> full width
  ]

  expect(columns(items)).toEqual([
    [1, 0, 2],
    [2, 1, 2],
    [3, 1, 2],
    [4, 0, 1],
  ])
})

function task(id: number, day: string | null): Item {
  return {
    id,
    type: 'task',
    title: 'task',
    category: null,
    due_at: day,
    completed_at: null,
    parent: null,
    notes: null,
    in_countdown: false,
    steps: [],
    created_at: '2026-11-17T10:00:00Z',
  }
}

test('items on a day: events from the earliest, then things without an hour', () => {
  const items = [event(2, '2026-11-24T15:00'), event(3, '2026-11-24T08:00'), task(1, '2026-11-24')]

  expect(itemsOnDay(items, TUESDAY).map((item) => item.id)).toEqual([3, 2, 1])
  expect(itemsOnDay(items, WEDNESDAY)).toEqual([])
  expect(itemsOnDay([], TUESDAY)).toEqual([])
})

test('event over midnight is on both days; one that ends at midnight only on the first', () => {
  const overMidnight = event(1, '2026-11-24T22:00', '2026-11-25T01:00')
  const untilMidnight = event(2, '2026-11-24T22:00', '2026-11-25T00:00')

  expect(itemsOnDay([overMidnight, untilMidnight], WEDNESDAY)).toEqual([overMidnight])
})

test('task without a day is on no day', () => {
  expect(itemsOnDay([task(1, null)], TUESDAY)).toEqual([])
})
