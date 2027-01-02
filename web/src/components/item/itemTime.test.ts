import { expect, test } from 'vitest'

import type { Item, TimedItem } from '../../api/client'
import {
  hasHour,
  hoursNote,
  hoursText,
  isDone,
  itemsDueOn,
  itemsWithoutHour,
  takesSeveralDays,
} from './itemTime'

const BASE = { id: 1, title: 'x', category: null, notes: null, in_countdown: false, steps: [], created_at: '2026-11-17T10:00:00Z' }
const UNDATED: Item = { ...BASE, type: 'task', due_at: null, completed_at: null, parent: null }
const DUE: Item = { ...BASE, type: 'task', due_at: '2026-11-24', completed_at: null, parent: null }
const EVENT: TimedItem = {
  ...BASE,
  type: 'event',
  starts_at: '2026-11-24T09:00:00Z',
  ends_at: null,
  guests: [],
  invited_by: null,
  repeat: null,
  occurrence_day: null,
  all_day: false,
  location: null,
}

const TUESDAY = new Date('2026-11-24T00:00')
const WEDNESDAY = new Date('2026-11-25T00:00')
const THURSDAY = new Date('2026-11-26T00:00')
const FRIDAY = new Date('2026-11-27T00:00')
// Tuesday - Thursday
const TRIP = { ...EVENT, starts_at: '2026-11-23T23:00:00Z', ends_at: '2026-11-26T23:00:00Z', all_day: true }
const CAMP = { ...EVENT, starts_at: '2026-11-24T17:00:00Z', ends_at: '2026-11-26T11:00:00Z' }

test('only items due on this day land in its strip', () => {
  const items = [UNDATED, DUE, EVENT]

  expect(itemsDueOn(items, new Date('2026-11-24T00:00'))).toEqual([DUE])
  expect(itemsDueOn(items, new Date('2026-11-25T00:00'))).toEqual([])
})

test('hours: a start alone, or a range', () => {
  expect(hoursText(EVENT)).toBe('10:00')
  expect(hoursText({ ...EVENT, ends_at: '2026-11-24T10:30:00Z' })).toBe('10:00–11:30')
})

test('done: only items that were ticked; events never are', () => {
  expect(isDone(UNDATED)).toBe(false)
  expect(isDone({ ...UNDATED, completed_at: '2026-11-24T09:00:00Z' })).toBe(true)
  expect(isDone(EVENT)).toBe(false)
})

test('all-day event is in the strip of its day, before tasks', () => {
  const birthday = { ...EVENT, starts_at: '2026-11-23T23:00:00Z', all_day: true }
  const items = [DUE, EVENT, birthday]

  expect(itemsWithoutHour(items, new Date('2026-11-24T00:00'))).toEqual([birthday, DUE])
  expect(itemsWithoutHour(items, new Date('2026-11-23T00:00'))).toEqual([])
})

test('note on a tile: hours, and a sign that it repeats', () => {
  const day = { occurrence_day: '2026-11-24' }

  expect(hoursNote(EVENT, TUESDAY)).toBe('10:00')
  expect(hoursNote({ ...EVENT, ...day }, TUESDAY)).toBe('10:00 ⟳')
  expect(hoursNote({ ...EVENT, all_day: true }, TUESDAY)).toBe('')
  expect(hoursNote({ ...EVENT, ...day, all_day: true }, TUESDAY)).toBe('⟳')
  expect(hoursNote(DUE, TUESDAY)).toBe('')
})

test('several days: in the strip of each of them, never on the hours', () => {
  for (const event of [TRIP, CAMP]) {
    expect(hasHour(event)).toBe(false)
    for (const day of [TUESDAY, WEDNESDAY, THURSDAY]) {
      expect(itemsWithoutHour([event], day)).toEqual([event])
    }
    expect(itemsWithoutHour([event], FRIDAY)).toEqual([])
  }
})

test('several days: the tile says when it begins and when it ends', () => {
  expect([TUESDAY, WEDNESDAY, THURSDAY].map((day) => hoursNote(CAMP, day))).toEqual(['18:00', '', '–12:00'])
  expect(hoursNote(TRIP, WEDNESDAY)).toBe('')
  expect(hoursText(CAMP)).toBe('18:00 – Thu 26 Nov, 12:00')
  expect(hoursText(TRIP)).toBe('until Thu 26 Nov')
})

test('a night is not several days, also when the clock changes; one whole day neither', () => {
  const party = { ...EVENT, starts_at: '2026-10-24T20:00:00Z', ends_at: '2026-10-25T03:00:00Z' }
  const longSunday = { ...EVENT, all_day: true, starts_at: '2026-10-24T22:00:00Z', ends_at: '2026-10-25T23:00:00Z' }

  expect(takesSeveralDays(party)).toBe(false)
  expect(takesSeveralDays(longSunday)).toBe(false) // 25 hours
  expect(takesSeveralDays(EVENT)).toBe(false)
})
