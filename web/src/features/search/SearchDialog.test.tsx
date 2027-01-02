import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, expect, test, vi } from 'vitest'

import type { DayItem, Item } from '../../api/client'
import { SearchDialog } from './SearchDialog'

// jsdom doesn't have showModal() yet
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
})
afterEach(cleanup)

const TASK: DayItem = {
  id: 1,
  type: 'task',
  title: 'Buy paint',
  category: null,
  due_at: null,
  completed_at: null,
  parent: null,
  notes: null,
  in_countdown: false,
  steps: [],
  created_at: '2026-01-01T10:00:00Z',
}

function renderDialog(results: Item[] | null) {
  const callbacks = { onChangeText: vi.fn(), onSelect: vi.fn(), onClose: vi.fn() }
  render(<SearchDialog text="paint" results={results} error={null} {...callbacks} />)
  return callbacks
}

test('a result opens with a click; a task without a day has no date', () => {
  const { onSelect } = renderDialog([TASK, { ...TASK, id: 2, title: 'Paint', due_at: '2026-11-27' }])

  expect(screen.getByText('Fri, 27 Nov 2026')).toBeDefined()
  fireEvent.click(screen.getByText('Buy paint'))

  expect(onSelect).toHaveBeenCalledWith(TASK)
})

test('says when nothing was found, but not while waiting', () => {
  renderDialog(null)
  expect(screen.queryByText('Nothing found.')).toBeNull()
  cleanup()

  renderDialog([])
  expect(screen.getByText('Nothing found.')).toBeDefined()
})
