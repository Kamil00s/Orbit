import { expect, test } from 'vitest'

import type { DayItem, TimedItem } from '../../api/client'
import type { DragData, DropData } from '../../components/calendar/dragData'
import { dropItem as dropAt } from './dropItem'

const WEDNESDAY = new Date('2026-11-25T00:00')
const THURSDAY = new Date('2026-11-26T00:00')

const BASE = { id: 1, title: 'x', category: null, notes: null, in_countdown: false, steps: [], created_at: '2026-11-17T10:00:00Z' }
const TASK: DayItem = { ...BASE, type: 'task', due_at: '2026-11-25', completed_at: null, parent: null }
const EVENT: TimedItem = {
  ...BASE,
  type: 'event',
  starts_at: '2026-11-25T09:00:00.000Z', // 10:00 in Poland
  ends_at: '2026-11-25T10:30:00.000Z',
  guests: [],
  invited_by: null,
  repeat: null,
  occurrence_day: null,
  all_day: false,
  location: null,
}

function move(item: DragData['item'], day = WEDNESDAY): DragData {
  return { kind: 'move', item, day }
}

function resize(item: TimedItem): DragData {
  return { kind: 'resize', item, day: WEDNESDAY }
}

function onto(kind: DropData['kind'], day: Date): DropData {
  // dropItem gets the minutes already counted; the calendar begins at 7:00
  return { kind, day, firstMinute: 7 * 60, minutesShown: 0 }
}

/** Where it landed is important only for a task dropped on the hours. */
function dropItem(drag: DragData, drop: DropData, minutes: number) {
  return dropAt(drag, drop, minutes, 0)
}

test('event moves to another day and hour, its length stays', () => {
  expect(dropItem(move(EVENT), onto('hours', THURSDAY), 62)).toMatchObject({
    title: 'x',
    starts_at: '2026-11-26T10:00:00.000Z', // 62 minutes is rounded to an hour
    ends_at: '2026-11-26T11:30:00.000Z',
  })
})

test('event without an end still has no end', () => {
  const data = dropItem(move({ ...EVENT, ends_at: null }), onto('hours', THURSDAY), 0)

  expect(data).toMatchObject({ starts_at: '2026-11-26T09:00:00.000Z', ends_at: null })
})

test('in the month only the day changes, however far down it was dragged', () => {
  const data = dropItem(move(EVENT), onto('month', new Date('2026-12-02T00:00')), 300)

  expect(data).toMatchObject({ starts_at: '2026-12-02T09:00:00.000Z' })
})

test('10:00 stays 10:00 when moved over the clock change', () => {
  const summer = { ...EVENT, starts_at: '2026-10-24T08:00:00.000Z', ends_at: null }
  const saturday = move(summer, new Date('2026-10-24T00:00'))

  const data = dropItem(saturday, onto('month', new Date('2026-10-26T00:00')), 0)

  expect(data).toMatchObject({ starts_at: '2026-10-26T09:00:00.000Z' }) // 10:00 in winter time
})

test('event over midnight, grabbed on its second day, moves by the difference of days', () => {
  const night = {
    ...EVENT,
    starts_at: '2026-11-25T21:00:00.000Z',
    ends_at: '2026-11-26T01:00:00.000Z',
  }

  const data = dropItem(
    move(night, THURSDAY),
    onto('hours', new Date('2026-11-27T00:00')),
    0,
  )

  expect(data).toMatchObject({
    starts_at: '2026-11-26T21:00:00.000Z',
    ends_at: '2026-11-27T01:00:00.000Z',
  })
})

test('dropped where it was, or an event on the strip without hours: nothing changes', () => {
  expect(dropItem(move(EVENT), onto('hours', WEDNESDAY), 5)).toBeNull()
  expect(dropItem(move(EVENT), onto('strip', THURSDAY), 0)).toBeNull()
  expect(dropItem(move(TASK), onto('month', WEDNESDAY), 0)).toBeNull()
})

test.each(['strip', 'month'] as const)('task dropped on %s only changes its day', (kind) => {
  expect(dropItem(move(TASK), onto(kind, THURSDAY), 120)).toEqual({
    type: 'task',
    title: 'x',
    category_id: null,
    notes: null,
    due_at: '2026-11-26',
  })
})

test('dragging the edge changes the length, by quarters, never below one', () => {
  const day = onto('hours', WEDNESDAY)

  expect(dropItem(resize(EVENT), day, 31)).toMatchObject({
    starts_at: EVENT.starts_at,
    ends_at: '2026-11-25T11:00:00.000Z',
  })
  expect(dropItem(resize(EVENT), day, -500)).toMatchObject({ ends_at: '2026-11-25T09:15:00.000Z' })
  expect(dropItem(resize(EVENT), day, 4)).toBeNull()
})

test('event without an end gets one, counted from the hour it is drawn with', () => {
  const data = dropItem(resize({ ...EVENT, ends_at: null }), onto('hours', WEDNESDAY), 30)

  expect(data).toMatchObject({ ends_at: '2026-11-25T10:30:00.000Z' })
})

test('repeating event moved to another weekday repeats on that weekday', () => {
  const repeat = { frequency: 'weekly' as const, interval: 2, weekdays: [0, 2], until: null }
  const occurrence = { ...EVENT, repeat, occurrence_day: '2026-11-25' }

  const data = dropItem(move(occurrence), onto('hours', THURSDAY), 0)

  expect(data).toMatchObject({ repeat: { ...repeat, weekdays: [0, 3] } })
})

test('category survives the move', () => {
  const category = { id: 7, name: 'University', color: 'blue', in_countdown: false }

  const data = dropItem(move({ ...EVENT, category }), onto('hours', THURSDAY), 0)

  expect(data).toMatchObject({ category_id: 7 })
})

test('an all-day event changes only its day, wherever it is dropped', () => {
  const birthday = { ...EVENT, starts_at: '2026-11-24T23:00:00.000Z', ends_at: null, all_day: true }

  for (const kind of ['hours', 'strip', 'month'] as const) {
    expect(dropItem(move(birthday), onto(kind, THURSDAY), 200)).toMatchObject({
      starts_at: '2026-11-25T23:00:00.000Z',
      ends_at: null,
      all_day: true,
    })
  }
  expect(dropItem(move(birthday), onto('hours', WEDNESDAY), 200)).toBeNull()
})

test.each([
  ['a quarter near the place', 14 * 60 + 5, '2026-11-26T13:00:00.000Z'],
  ['the first hour shown, when it sticks out above', 6 * 60, '2026-11-26T06:00:00.000Z'],
  ['still the same day at the very bottom', 24 * 60 + 10, '2026-11-26T22:45:00.000Z'],
])('task dropped on the hours becomes an event: %s', (_name, landed, starts_at) => {
  const category = { id: 7, name: 'Exam', color: 'red', in_countdown: false }

  const data = dropAt(move({ ...TASK, category }), onto('hours', THURSDAY), 0, landed)

  expect(data).toMatchObject({
    type: 'event',
    title: 'x',
    category_id: 7,
    starts_at,
    ends_at: null,
    all_day: false,
  })
})

test('task without a day, dropped at 10:00 on the day of the clock change', () => {
  const sunday = new Date('2026-10-25T00:00')

  const data = dropAt(move({ ...TASK, due_at: null }), onto('hours', sunday), 0, 600)

  expect(data).toMatchObject({ starts_at: '2026-10-25T09:00:00.000Z' })
})

test('several days move by days wherever dropped, and the end keeps its hour', () => {
  const trip = { ...EVENT, starts_at: '2026-10-21T16:00:00.000Z', ends_at: '2026-10-23T10:00:00.000Z' }
  const drag = move(trip, new Date('2026-10-22T00:00')) // grabbed on its second day

  for (const kind of ['hours', 'strip', 'month'] as const) {
    expect(dropItem(drag, onto(kind, new Date('2026-10-24T00:00')), 200)).toMatchObject({
      starts_at: '2026-10-23T16:00:00.000Z',
      ends_at: '2026-10-25T11:00:00.000Z', // still 12:00, already in winter time
    })
  }
})
