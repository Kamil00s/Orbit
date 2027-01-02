import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, expect, test, vi } from 'vitest'

import type { Category, DayItem, Item } from '../../api/client'
import { CountdownDialog } from './CountdownDialog'

// jsdom doesn't have showModal() yet
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
})
afterEach(cleanup)

const EXAM: Category = { id: 7, name: 'Exam', color: 'red', in_countdown: true }
const TASK: DayItem = {
  id: 1,
  type: 'task',
  title: 'Report',
  category: null,
  due_at: '2026-11-27',
  completed_at: null,
  parent: null,
  notes: null,
  in_countdown: null,
  steps: [],
  created_at: '2026-01-01T10:00:00Z',
}

function renderDialog(categories: Category[], items: Item[], isLoading = false) {
  const callbacks = {
    onChangeText: vi.fn(),
    onToggleCategory: vi.fn(),
    onToggleItem: vi.fn(),
    onClose: vi.fn(),
  }
  const data = { categories, items, isLoading, text: '', errorMessage: null }
  render(<CountdownDialog {...data} {...callbacks} />)
  return callbacks
}

test('shows what is chosen, and a click changes it', () => {
  const { onToggleCategory, onToggleItem } = renderDialog([EXAM], [TASK])
  const category = screen.getByRole('button', { name: 'Exam' })
  const task = screen.getByRole('button', { name: /Report/ })

  expect(category.getAttribute('aria-pressed')).toBe('true')
  expect(task.getAttribute('aria-pressed')).toBe('false')

  fireEvent.click(category)
  fireEvent.click(task)
  expect(onToggleCategory).toHaveBeenCalledWith(EXAM)
  expect(onToggleItem).toHaveBeenCalledWith(TASK)
})

test('without categories there is no empty section, and "nothing found" waits for the answer', () => {
  renderDialog([], [], true)
  expect(screen.queryByText('Whole categories')).toBeNull()
  expect(screen.queryByText('Nothing found.')).toBeNull()
  cleanup()

  renderDialog([], [])
  expect(screen.getByText('Nothing found.')).toBeDefined()
})

test('only what is chosen says that it can be unpinned', () => {
  renderDialog([EXAM, { ...EXAM, id: 8, name: 'Sport', in_countdown: false }], [
    TASK,
    { ...TASK, id: 2, title: 'Trip', in_countdown: true },
    { ...TASK, id: 3, title: 'Physics', category: EXAM },
    { ...TASK, id: 4, title: 'Left out', category: EXAM, in_countdown: false },
  ])

  expect(screen.getByRole('button', { name: 'Exam' }).title).toBe('Unpin')
  expect(screen.getByRole('button', { name: 'Sport' }).title).toBe('')
  expect(screen.getByRole('button', { name: /Trip/ }).textContent).toContain('Unpin')
  expect(screen.getByRole('button', { name: /Physics/ }).textContent).toContain('Unpin')
  expect(screen.getByRole('button', { name: /Left out/ }).textContent).not.toContain('Unpin')
  expect(screen.getByRole('button', { name: /Report/ }).textContent).not.toContain('Unpin')
})
