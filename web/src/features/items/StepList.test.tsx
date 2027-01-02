import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import type { DayItem, SuggestedStep } from '../../api/client'
import { StepList } from './StepList'

afterEach(cleanup)

const STEP: DayItem = {
  id: 1,
  type: 'task',
  title: 'Read chapter 1',
  category: null,
  due_at: '2026-11-27',
  completed_at: null,
  parent: { id: 9, title: 'Exam' },
  notes: null,
  in_countdown: false,
  steps: [],
  created_at: '2026-11-17T10:00:00Z',
}

function renderSteps(steps: DayItem[], suggested: SuggestedStep[] = []) {
  const callbacks = { onAdd: vi.fn(), onAddSuggested: vi.fn(), onToggle: vi.fn(), onDelete: vi.fn() }
  const onSubmit = vi.fn((event) => event.preventDefault())
  render(
    <form onSubmit={onSubmit}>
      <StepList steps={steps} suggested={suggested} {...callbacks} isSaving={false} errorMessage={null} />
    </form>,
  )
  return { ...callbacks, onSubmit }
}

test('Enter adds a step once and does not send the form', () => {
  const { onAdd, onSubmit } = renderSteps([])
  const field = screen.getByLabelText('Add a step')

  fireEvent.change(field, { target: { value: ' Practice ' } })
  fireEvent.keyDown(field, { key: 'Enter' })
  fireEvent.blur(field) // now empty, so nothing more is added

  expect(onAdd.mock.calls).toEqual([['Practice']])
  expect(onSubmit).not.toHaveBeenCalled()
})

test('a step can be ticked and deleted', () => {
  const { onToggle, onDelete } = renderSteps([STEP])

  fireEvent.click(screen.getByLabelText('Read chapter 1'))
  fireEvent.click(screen.getByLabelText('Delete: Read chapter 1'))

  expect(onToggle).toHaveBeenCalledWith(STEP)
  expect(onDelete).toHaveBeenCalledWith(STEP)
})

test('suggested steps are added all at once', () => {
  const suggested = [{ title: 'Quick review', due_at: '2026-11-29' }]
  const { onAddSuggested } = renderSteps([], suggested)

  fireEvent.click(screen.getByText('Add these steps'))

  expect(onAddSuggested).toHaveBeenCalledWith(suggested)
})
