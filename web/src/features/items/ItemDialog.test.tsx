import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'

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

const EXAM = { id: 8, name: 'Exam', color: 'red' }

// A server that suggests "Exam" for exams, and creates it when asked
beforeEach(() => {
  vi.stubGlobal('fetch', (path: string, init?: RequestInit) => {
    if (init?.method === 'POST') return Promise.resolve(new Response(JSON.stringify(EXAM)))
    const isExam = path.startsWith('/api/categories/suggested') && path.includes('Exam')
    return Promise.resolve(new Response(JSON.stringify(isExam ? [EXAM] : [])))
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

type Extra = {
  errorMessage?: string
  onDelete?: () => void
  connected?: User[]
  locations?: string[]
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
    notes: null,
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

test('people are invited to an event; a task is only mine', () => {
  const onSave = renderDialog(EVENT_FORM, { connected: PEOPLE })

  fireEvent.click(screen.getByLabelText('anna'))
  fireEvent.click(screen.getByText('Save'))
  expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ guest_ids: [2] }))

  fireEvent.click(screen.getByText('Task'))
  expect(screen.queryByLabelText('anna')).toBeNull()
})

test('nobody shares with me: nobody to invite', () => {
  renderDialog(EVENT_FORM)

  expect(screen.queryByText('Invite')).toBeNull()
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

test('a category fitting the title is suggested and chosen with one click', async () => {
  const onSave = renderDialog(EMPTY_FORM)

  type('Title', 'Exam in maths')
  fireEvent.click(await screen.findByRole('button', { name: 'Exam' }))
  fireEvent.click(screen.getByText('Save'))

  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ category_id: 8 }))
})

test('a new category is chosen at once, and what was typed stays', async () => {
  const onSave = renderDialog(EMPTY_FORM)
  type('Title', 'Maths')
  type('Category', 'new')

  type('Name', 'Exam')
  const [saveItem, saveCategory] = screen.getAllByText('Save')
  fireEvent.click(saveCategory)
  await waitFor(() => expect(screen.queryByLabelText('Name')).toBeNull())
  expect(onSave).not.toHaveBeenCalled() // only the category was saved so far

  fireEvent.click(saveItem)
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ title: 'Maths', category_id: 8 }))
})
