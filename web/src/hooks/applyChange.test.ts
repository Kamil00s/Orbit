import { expect, test } from 'vitest'

import type { DayItem } from '../api/client'
import { hoursText, isTimed } from '../components/item/itemTime'
import { applyChange } from './useItems'

const TASK: DayItem = {
  id: 1,
  type: 'task',
  title: 'Call',
  category: { id: 7, name: 'Home', color: 'blue', in_countdown: false },
  due_at: '2026-11-25',
  completed_at: null,
  parent: null,
  notes: null,
  in_countdown: false,
  steps: [],
  created_at: '2026-11-17T10:00:00Z',
}

test('a task becoming an event has its hour at once, and is not a task anymore', () => {
  const data = { type: 'event', title: 'Call', starts_at: '2026-11-25T09:00:00Z' } as const

  const event = applyChange(TASK, data)

  expect(isTimed(event) && hoursText(event)).toBe('10:00')
  expect(event).toMatchObject({ id: 1, type: 'event', category: TASK.category })
  expect('due_at' in event).toBe(false)
})

test('a task moved to another day is still a task', () => {
  const data = { type: 'task', title: 'Call', due_at: '2026-11-26' } as const

  expect(applyChange(TASK, data)).toEqual({ ...TASK, due_at: '2026-11-26' })
})
