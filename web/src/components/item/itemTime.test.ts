import { expect, test } from 'vitest'

import type { Item, TimedItem } from '../../api/client'
import { hoursNote, hoursText, isDone, isWaiting, itemsDueOn, itemsWithoutHour } from './itemTime'

const BASE = { id: 1, title: 'x', category: null, created_at: '2026-11-17T10:00:00Z' }
const UNDATED: Item = { ...BASE, type: 'task', due_at: null, completed_at: null }
const DUE: Item = { ...BASE, type: 'task', due_at: '2026-11-24', completed_at: null }
const EVENT: TimedItem = {
  ...BASE,
  type: 'event',
  starts_at: '2026-11-24T09:00:00Z',
  ends_at: null,
  proposed_by: null,
  guests: [],
  invited_by: null,
  repeat: null,
  occurrence_day: null,
  all_day: false,
  location: null,
}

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

test('waiting: only an event suggested by someone', () => {
  expect(isWaiting(EVENT)).toBe(false)
  expect(isWaiting({ ...EVENT, proposed_by: { id: 2, username: 'anna' } })).toBe(true)
  expect(isWaiting(UNDATED)).toBe(false)
})

test('all-day event is in the strip of its day, before tasks', () => {
  const birthday = { ...EVENT, starts_at: '2026-11-23T23:00:00Z', all_day: true }
  const items = [DUE, EVENT, birthday]

  expect(itemsWithoutHour(items, new Date('2026-11-24T00:00'))).toEqual([birthday, DUE])
  expect(itemsWithoutHour(items, new Date('2026-11-23T00:00'))).toEqual([])
})

test('note on a tile: hours, and a sign that it repeats', () => {
  const day = { occurrence_day: '2026-11-24' }

  expect(hoursNote(EVENT)).toBe('10:00')
  expect(hoursNote({ ...EVENT, ...day })).toBe('10:00 ⟳')
  expect(hoursNote({ ...EVENT, all_day: true })).toBe('')
  expect(hoursNote({ ...EVENT, ...day, all_day: true })).toBe('⟳')
  expect(hoursNote(DUE)).toBe('')
})
