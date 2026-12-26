import { expect, test } from 'vitest'

import type { Item, TimedItem } from '../../api/client'
import { hoursText, isDone, isWaiting, itemsDueOn } from './itemTime'

const BASE = { id: 1, title: 'x', category: null, created_at: '2026-11-17T10:00:00Z' }
const UNDATED: Item = { ...BASE, type: 'task', due_at: null, completed_at: null }
const DUE: Item = { ...BASE, type: 'exam', due_at: '2026-11-24', completed_at: null }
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
