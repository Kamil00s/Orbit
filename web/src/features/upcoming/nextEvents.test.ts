import { expect, test } from 'vitest'

import type { DayItem, TimedItem } from '../../api/client'
import { nextEvents, whenText } from './nextEvents'

const NOW = new Date('2026-03-27T12:00') // Friday; the clock changes on Sunday

function event(id: number, start: string, fields: Partial<TimedItem> = {}): TimedItem {
  return {
    id,
    type: 'event',
    title: `event ${id}`,
    starts_at: new Date(start).toISOString(),
    ends_at: null,
    all_day: false,
    location: null,
    notes: null,
    in_countdown: false,
    steps: [],
    category: null,
    repeat: null,
    occurrence_day: null,
    guests: [],
    invited_by: null,
    created_at: '2026-01-01T10:00:00Z',
    ...fields,
  }
}

const TASK: DayItem = {
  id: 90,
  type: 'task',
  title: 'task',
  category: null,
  due_at: '2026-03-28',
  completed_at: null,
  parent: null,
  notes: null,
  in_countdown: false,
  steps: [],
  created_at: '2026-01-01T10:00:00Z',
}

const ids = (events: TimedItem[]) => events.map((one) => one.id)

test('the nearest first, without tasks and events that already started', () => {
  const items = [event(1, '2026-04-02T10:00'), TASK, event(2, '2026-03-27T11:59'), event(3, '2026-03-27T18:00')]

  expect(ids(nextEvents(items, NOW, 5))).toEqual([3, 1])
  expect(ids(nextEvents(items, NOW, 1))).toEqual([3])
  expect(nextEvents([], NOW, 5)).toEqual([])
})

test('a repeating event is here once', () => {
  const series = ['2026-03-28', '2026-03-29'].map((day) =>
    event(1, `${day}T07:00`, { occurrence_day: day }),
  )

  const shown = nextEvents([...series, event(2, '2026-03-30T07:00')], NOW, 5)

  expect(ids(shown)).toEqual([1, 2])
  expect(shown[0].occurrence_day).toBe('2026-03-28')
})

test('an all-day event stays until its day ends', () => {
  const today = event(1, '2026-03-27T00:00', { all_day: true })
  const yesterday = event(2, '2026-03-26T00:00', { all_day: true })

  expect(ids(nextEvents([today, yesterday], NOW, 5))).toEqual([1])
  expect(whenText(today, NOW)).toBe('Today, all day')
})

test('days are counted by midnights, also across the clock change', () => {
  expect(whenText(event(1, '2026-03-27T18:00'), NOW)).toBe('Today, 18:00')
  expect(whenText(event(1, '2026-03-28T00:30'), NOW)).toBe('Tomorrow, 00:30')
  expect(whenText(event(1, '2026-03-30T00:30'), NOW)).toBe('Mon 30 Mar · in 3 days')
})

test('several whole days stay until the last one ends', () => {
  const trip = { all_day: true, ends_at: new Date('2026-03-28T00:00').toISOString() }
  const lasting = event(1, '2026-03-25T00:00', trip)
  const over = event(2, '2026-03-24T00:00', { ...trip, ends_at: new Date('2026-03-27T00:00').toISOString() })

  expect(ids(nextEvents([lasting, over], NOW, 5))).toEqual([1])
  expect(whenText(lasting, NOW)).toBe('Today, until Fri 27 Mar')
})
