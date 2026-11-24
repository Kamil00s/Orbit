import { expect, test } from 'vitest'

import type { Item } from '../../api/client'
import { itemsDueOn, whenText } from './itemTime'

const BASE = { id: 1, title: 'x', created_at: '2026-11-17T10:00:00Z' }
const UNDATED: Item = { ...BASE, type: 'task', due_at: null }
const DUE: Item = { ...BASE, type: 'exam', due_at: '2026-11-24' }
const EVENT: Item = { ...BASE, type: 'event', starts_at: '2026-11-24T09:00:00Z', ends_at: null }

test('only items due on this day land in its strip', () => {
  const items = [UNDATED, DUE, EVENT]

  expect(itemsDueOn(items, new Date('2026-11-24T00:00'))).toEqual([DUE])
  expect(itemsDueOn(items, new Date('2026-11-25T00:00'))).toEqual([])
})

test('when: no date, a day, an hour, a range', () => {
  expect(whenText(UNDATED)).toBe('Bez terminu')
  expect(whenText(DUE)).toBe('wtorek, 24 listopada')
  expect(whenText(EVENT)).toBe('wtorek, 24 listopada, 10:00')
  expect(whenText({ ...EVENT, ends_at: '2026-11-24T10:30:00Z' })).toBe(
    'wtorek, 24 listopada, 10:00–11:30',
  )
})
