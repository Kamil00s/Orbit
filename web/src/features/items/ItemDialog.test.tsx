import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, expect, test, vi } from 'vitest'

import type { User } from '../../api/client'
import { toDayString } from '../../components/calendar/days'
import { ItemDialog } from './ItemDialog'
import { EMPTY_FORM, formForTime, type ItemForm } from './itemForm'

beforeAll(() => {
  // jsdom doesn't have showModal(); for tests it's enough that the dialog counts as open
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
})

afterEach(cleanup)

type Extra = {
  errorMessage?: string
  onDelete?: () => void
  people?: User[]
  locations?: string[]
  onSuggest?: () => void
}

function renderDialog(form: ItemForm, { errorMessage, ...props }: Extra = {}) {
  const onSave = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ItemDialog
        title="Test"
        initialForm={form}
        categories={[{ id: 7, name: 'University', color: 'blue' }]}
        onSave={onSave}
        {...props}
        onClose={vi.fn()}
        isSaving={false}
        errorMessage={errorMessage ?? null}
      />
    </QueryClientProvider>,
  )
  return onSave
}

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

test('saves a task with only a title', () => {
  const onSave = renderDialog(EMPTY_FORM)

  type('Title', 'Call')
  fireEvent.click(screen.getByText('Save'))

  expect(onSave).toHaveBeenCalledWith({
    type: 'task',
    title: 'Call',
    category_id: null,
    due_at: null,
  })
})

test('does not save a title made of spaces', () => {
  const onSave = renderDialog(EMPTY_FORM)

  type('Title', '   ')
  fireEvent.click(screen.getByText('Save'))

  expect(onSave).not.toHaveBeenCalled()
})

test('hours are visible only for types that have them', () => {
  renderDialog(formForTime(new Date('2026-11-24T10:00')))
  expect(screen.getByLabelText('From')).toBeDefined()

  fireEvent.click(screen.getByText('Task'))

  expect(screen.queryByLabelText('From')).toBeNull()
})

test('shows the error from the server', () => {
  renderDialog(EMPTY_FORM, { errorMessage: 'The server is not responding' })

  expect(screen.getByText('The server is not responding')).toBeDefined()
})

test('a new item has no delete button, an existing one has', () => {
  renderDialog(EMPTY_FORM)
  expect(screen.queryByText('Delete')).toBeNull()
  cleanup()

  const onDelete = vi.fn()
  renderDialog(EMPTY_FORM, { onDelete })
  fireEvent.click(screen.getByText('Delete'))

  expect(onDelete).toHaveBeenCalledOnce()
})

test('chosen category is saved', () => {
  const onSave = renderDialog({ ...EMPTY_FORM, title: 'x' })

  type('Category', '7')
  fireEvent.click(screen.getByText('Save'))

  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ category_id: 7 }))
})

const PEOPLE = [{ id: 2, username: 'anna' }]
const EVENT_FORM = { ...formForTime(new Date('2026-11-24T10:00')), title: 'Dinner' }

test("event for someone else's calendar becomes a suggestion", () => {
  const onSuggest = vi.fn()
  const onSave = renderDialog(EVENT_FORM, { people: PEOPLE, onSuggest })

  type('Calendar', '2')
  expect(screen.queryByLabelText('Category')).toBeNull() // categories are personal
  fireEvent.click(screen.getByText('Suggest'))

  expect(onSuggest).toHaveBeenCalledWith(2, expect.objectContaining({ title: 'Dinner' }))
  expect(onSave).not.toHaveBeenCalled()
})

test('a task is always mine, even if a person was chosen before', () => {
  const onSuggest = vi.fn()
  const onSave = renderDialog(EVENT_FORM, { people: PEOPLE, onSuggest })

  type('Calendar', '2')
  fireEvent.click(screen.getByText('Task'))
  expect(screen.queryByLabelText('Calendar')).toBeNull()
  fireEvent.click(screen.getByText('Save'))

  expect(onSave).toHaveBeenCalledOnce()
  expect(onSuggest).not.toHaveBeenCalled()
})

test('nobody shares with me: no calendar to choose', () => {
  renderDialog(EVENT_FORM)

  expect(screen.queryByLabelText('Calendar')).toBeNull()
})

test('all day hides the hours, and unticking brings them back', () => {
  const onSave = renderDialog(EVENT_FORM)

  fireEvent.click(screen.getByLabelText('All day'))
  expect(screen.queryByLabelText('From')).toBeNull()
  fireEvent.click(screen.getByText('Save'))
  expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ all_day: true, ends_at: null }))

  fireEvent.click(screen.getByLabelText('All day'))
  expect(screen.getByLabelText<HTMLInputElement>('From').value).toBe('10:00')
})

test('a suggested day is chosen with one click; only an event must have a day', () => {
  const onSave = renderDialog({ ...EMPTY_FORM, title: 'x' })

  fireEvent.click(screen.getByText('Today'))
  const day = screen.getByLabelText<HTMLInputElement>('Day').value
  expect(day).toBe(toDayString(new Date()))
  expect(screen.getByText('Today').getAttribute('aria-pressed')).toBe('true')

  fireEvent.click(screen.getByText('No date'))
  fireEvent.click(screen.getByText('Save'))
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ due_at: null }))

  fireEvent.click(screen.getByText('Event'))
  expect(screen.queryByText('No date')).toBeNull()
})

test('location: typed or chosen with one click, only for events', () => {
  const onSave = renderDialog(EVENT_FORM, { locations: ['Gym', 'Office'] })

  fireEvent.click(screen.getByText('Gym'))
  expect(screen.getByText('Gym').getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(screen.getByText('Save'))
  expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ location: 'Gym' }))

  type('Location', ' Cafe ')
  fireEvent.click(screen.getByText('Save'))
  expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ location: 'Cafe' }))

  fireEvent.click(screen.getByText('Task'))
  expect(screen.queryByLabelText('Location')).toBeNull()
})

test('no locations used before: only the field', () => {
  renderDialog(EVENT_FORM)

  expect(screen.getByLabelText('Location')).toBeDefined()
  expect(screen.queryByLabelText('Suggested locations')).toBeNull()
})
