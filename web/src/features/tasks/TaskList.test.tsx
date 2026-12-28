import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import type { DayItem } from '../../api/client'
import { TaskList } from './TaskList'

afterEach(cleanup) // remove the rendered component after each test

const NOW = new Date('2026-11-24T12:00')
const TASK: DayItem = {
  id: 1,
  type: 'task',
  title: 'Calculus',
  category: { id: 7, name: 'University', color: 'blue' },
  due_at: null,
  completed_at: null,
  notes: null,
  created_at: '2026-11-17T10:00:00Z',
}

function renderList(items: DayItem[]) {
  const callbacks = { onSelect: vi.fn(), onToggle: vi.fn(), onPlan: vi.fn(), onDelete: vi.fn() }
  render(<TaskList items={items} now={NOW} {...callbacks} />)
  return callbacks
}

test('empty list says so', () => {
  renderList([])

  expect(screen.getByText(/No tasks yet/)).toBeDefined()
})

test('row shows the category; only sections with items are visible', () => {
  renderList([TASK])

  expect(screen.getByText('University')).toBeDefined()
  expect(screen.getByText('No date')).toBeDefined()
  expect(screen.queryByText('Today')).toBeNull()
})

test('item without category and day is fine', () => {
  renderList([{ ...TASK, category: null }])

  expect(screen.getByText('Calculus')).toBeDefined()
})

test('checkbox ticks, the rest of the row opens', () => {
  const { onSelect, onToggle } = renderList([TASK])

  fireEvent.click(screen.getByLabelText('Done: Calculus'))
  expect(onToggle).toHaveBeenCalledWith(TASK)
  expect(onSelect).not.toHaveBeenCalled()

  fireEvent.click(screen.getByText('Calculus'))
  expect(onSelect).toHaveBeenCalledWith(TASK)
})

test('when everything is done, the list says so and keeps the done ones', () => {
  renderList([{ ...TASK, completed_at: '2026-11-23T10:00:00Z' }])

  expect(screen.getByText('All done.')).toBeDefined()
  expect(screen.getByText('Done (1)')).toBeDefined()
})

test('an open task can be put in the calendar, a done one cannot', () => {
  const { onSelect, onPlan } = renderList([TASK])
  fireEvent.click(screen.getByLabelText('Put in the calendar: Calculus'))
  expect(onPlan).toHaveBeenCalledWith(TASK)
  expect(onSelect).not.toHaveBeenCalled()
  cleanup()

  renderList([{ ...TASK, completed_at: '2026-11-23T10:00:00Z' }])
  expect(screen.queryByLabelText('Put in the calendar: Calculus')).toBeNull()
})

test.each([
  ['open', null],
  ['done', '2026-11-23T10:00:00Z'],
])('an %s task can be deleted from the list', (_name, completedAt) => {
  const task = { ...TASK, completed_at: completedAt }
  const { onSelect, onDelete } = renderList([task])

  fireEvent.click(screen.getByLabelText('Delete: Calculus'))

  expect(onDelete).toHaveBeenCalledWith(task)
  expect(onSelect).not.toHaveBeenCalled()
})
