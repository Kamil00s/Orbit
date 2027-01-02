import { expect, test } from 'vitest'

import type { TimedItem } from '../../api/client'
import { mergeItems } from './mergeItems'

const ANNA = { id: 2, username: 'anna' }
const DINNER: TimedItem = {
  id: 1,
  type: 'event',
  title: 'Dinner',
  category: null,
  starts_at: '2026-11-25T17:00:00Z',
  ends_at: null,
  guests: [],
  invited_by: ANNA,
  repeat: null,
  occurrence_day: null,
  all_day: false,
  location: null,
  notes: null,
  in_countdown: false,
  steps: [],
  created_at: '2026-11-17T10:00:00Z',
}

test('an event I accepted is drawn once, although it is in both calendars', () => {
  const seenAtAnna = { ...DINNER, invited_by: null, sharedBy: ANNA }
  const other = { ...seenAtAnna, id: 2 }

  expect(mergeItems([DINNER], [seenAtAnna, other])).toEqual([DINNER, other])
})

test('days of one series are different things', () => {
  const wednesday = { ...DINNER, occurrence_day: '2026-11-25' }
  const thursday = { ...DINNER, occurrence_day: '2026-11-26' }

  expect(mergeItems([wednesday], [thursday])).toEqual([wednesday, thursday])
})

test('empty calendars', () => {
  expect(mergeItems([], [])).toEqual([])
})
