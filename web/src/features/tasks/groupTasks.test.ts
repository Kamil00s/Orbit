import { expect, test } from 'vitest'

import type { DayItem } from '../../api/client'
import { doneTasks, groupTasks } from './groupTasks'

const NOW = new Date('2026-11-24T12:00')

function task(id: number, dueAt: string | null, completedAt: string | null = null): DayItem {
  return {
    id,
    type: 'task',
    title: `task ${id}`,
    category: null,
    due_at: dueAt,
    completed_at: completedAt,
    notes: null,
    in_countdown: false,
    steps: [],
    parent: null,
    created_at: '2026-11-17T10:00:00Z',
  }
}

/** Ids in every section: { Today: [1], ... } */
function ids(items: DayItem[], now: Date = NOW): Record<string, number[]> {
  return Object.fromEntries(
    groupTasks(items, now).map((group) => [group.name, group.items.map((item) => item.id)]),
  )
}

test('no tasks: all sections are empty', () => {
  expect(ids([])).toEqual({ Today: [], Upcoming: [], 'No date': [] })
  expect(doneTasks([])).toEqual([])
})

test('tasks go to sections by day; a late one is in Today', () => {
  const items = [
    task(1, '2026-11-20'),
    task(2, '2026-11-24'),
    task(3, '2026-11-25'),
    task(4, null),
  ]

  expect(ids(items)).toEqual({ Today: [1, 2], Upcoming: [3], 'No date': [4] })
})

test('just after midnight "today" is already the new day', () => {
  const items = [task(1, '2026-11-25')]

  expect(ids(items, new Date('2026-11-24T23:59')).Upcoming).toEqual([1])
  expect(ids(items, new Date('2026-11-25T00:00')).Today).toEqual([1])
})

test('on the day of the clock change today is still today', () => {
  const items = [task(1, '2026-10-25'), task(2, '2026-10-26')]

  expect(ids(items, new Date('2026-10-25T23:30'))).toMatchObject({ Today: [1], Upcoming: [2] })
})

test('done tasks leave the sections; the latest is first', () => {
  const items = [
    task(1, null, '2026-11-20T10:00:00Z'),
    task(2, '2026-11-24', '2026-11-23T10:00:00Z'),
    task(3, null),
  ]

  expect(ids(items)).toEqual({ Today: [], Upcoming: [], 'No date': [3] })
  expect(doneTasks(items).map((item) => item.id)).toEqual([2, 1])
})

test('a step is on the list only when it has a day', () => {
  const parent = { id: 9, title: 'Goal' }
  const steps = [task(1, null), task(2, '2026-11-24'), task(3, null, '2026-11-23T10:00:00Z')].map(
    (step) => ({ ...step, parent }),
  )

  expect(groupTasks(steps, NOW).flatMap((group) => group.items.map((item) => item.id))).toEqual([2])
  expect(doneTasks(steps)).toEqual([])
})
