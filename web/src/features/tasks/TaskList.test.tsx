import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import type { DayItem } from '../../api/client'
import { TaskList } from './TaskList'

afterEach(cleanup) // remove the rendered component after each test

const NOW = new Date('2026-11-24T12:00')
const TASK: DayItem = {
  id: 1,
  type: 'task',
  title: 'Calculus',
  category: { id: 7, name: 'University', color: 'blue', in_countdown: false },
  due_at: null,
  completed_at: null,
  parent: null,
  notes: null,
  in_countdown: false,
  steps: [],
  created_at: '2026-11-17T10:00:00Z',
}

function renderList(items: DayItem[]) {
  const callbacks = { onSelect: vi.fn(), onToggle: vi.fn(), onPlan: vi.fn(), onDelete: vi.fn(), onPostpone: vi.fn() }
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

test('progress of steps, and the goal of a step', () => {
  const step = { id: 5, completed_at: null }
  const goal = { ...TASK, steps: [step, { id: 6, completed_at: '2026-11-23T10:00:00Z' }] }
  renderList([goal, { ...TASK, id: 5, due_at: '2026-11-25', parent: { id: 1, title: 'Run again' } }])

  expect(screen.getByText('1/2')).toBeDefined()
  expect(screen.getByText('↳ Run again')).toBeDefined()
})

test('a finger to the right ticks, to the left moves to tomorrow', () => {
  const { onToggle, onPostpone } = renderList([TASK])
  const row = screen.getByText('Calculus')
  function swipe(distance: number) {
    fireEvent.touchStart(row, { touches: [{ clientX: 200, clientY: 20 }] })
    fireEvent.touchEnd(row, { changedTouches: [{ clientX: 200 + distance, clientY: 22 }] })
  }

  swipe(100)
  expect([onToggle.mock.calls.length, onPostpone.mock.calls.length]).toEqual([1, 0])
  swipe(-100)
  expect([onToggle.mock.calls.length, onPostpone.mock.calls.length]).toEqual([1, 1])
})

test('a ticked task stays for a moment with its animation, then goes to Done', () => {
  vi.useFakeTimers() // we move the time ourselves instead of waiting
  try {
    const onToggle = vi.fn()
    const rest = { now: NOW, onSelect: vi.fn(), onToggle, onPlan: vi.fn(), onDelete: vi.fn(), onPostpone: vi.fn() }
    const { rerender } = render(<TaskList items={[TASK]} {...rest} />)

    fireEvent.click(screen.getByLabelText('Done: Calculus'))
    expect(onToggle).toHaveBeenCalledTimes(1) // saved at once
    rerender(<TaskList items={[{ ...TASK, completed_at: '2026-11-24T11:00:00Z' }]} {...rest} />)

    const row = () => screen.getByText('Calculus').closest('li')?.className
    expect(row()).toContain('item-row--leaving')
    expect(screen.queryByText('Done (1)')).toBeNull()

    act(() => vi.advanceTimersByTime(650))
    expect(row()).not.toContain('item-row--leaving')
    expect(screen.getByText('Done (1)')).toBeDefined()
  } finally {
    vi.useRealTimers()
  }
})
