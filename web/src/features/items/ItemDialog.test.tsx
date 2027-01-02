import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'

import type { User } from '../../api/client'
import { addDays, dayTitle } from '../../components/calendar/days'
import { ItemDialog } from './ItemDialog'
import { EMPTY_FORM, formForTime, type ItemForm } from './itemForm'

beforeAll(() => {
  // jsdom doesn't have showModal(); for tests it's enough that the dialog counts as open
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  // jsdom doesn't know popovers either: their content is simply always on the page
  HTMLElement.prototype.showPopover = vi.fn()
  HTMLElement.prototype.hidePopover = vi.fn()
  HTMLElement.prototype.scrollTo = vi.fn()
})

const EXAM = { id: 8, name: 'Exam', color: 'red', in_countdown: false }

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
        categories={[{ id: 7, name: 'University', color: 'blue', in_countdown: false }]}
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

test('the cursor is in the title at once, although the type is first', () => {
  renderDialog(EMPTY_FORM)

  expect(document.activeElement).toBe(screen.getByLabelText('Title'))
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

  fireEvent.click(screen.getByText('anna'))
  fireEvent.click(screen.getByText('Save'))
  expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ guest_ids: [2] }))

  fireEvent.click(screen.getByText('Task'))
  expect(screen.queryByText('anna')).toBeNull()
})

test('nobody shares with me: nobody to invite', () => {
  renderDialog(EVENT_FORM)

  expect(screen.queryByText('Invite')).toBeNull()
})

test('all day hides the hours, and the second click brings them back', () => {
  const onSave = renderDialog(EVENT_FORM)

  fireEvent.click(screen.getByText('All day'))
  expect(screen.queryByLabelText('From')).toBeNull()
  fireEvent.click(screen.getByText('Save'))
  expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ all_day: true, ends_at: null }))

  fireEvent.click(screen.getByText('All day'))
  expect(screen.getByLabelText<HTMLInputElement>('From').value).toBe('10:00')
})

const dayButton = () => screen.getByRole('button', { name: /^Day:/ })

test('a day is chosen in the small calendar, also in another month', () => {
  const onSave = renderDialog({ ...EMPTY_FORM, title: 'x', day: '2026-11-24' })

  fireEvent.click(screen.getByLabelText('Next month'))
  fireEvent.click(screen.getByLabelText(dayTitle(new Date(2026, 11, 4))))
  fireEvent.click(screen.getByText('Save'))

  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ due_at: '2026-12-04' }))
})

test('the date of a task can be removed, of an event it cannot', () => {
  const onSave = renderDialog({ ...EMPTY_FORM, title: 'x', day: '2026-11-24' })

  fireEvent.click(screen.getByText('No date'))
  expect(screen.queryByText('No date')).toBeNull()
  expect(dayButton().textContent).toBe('Choose a date')
  fireEvent.click(screen.getByText('Save'))
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ due_at: null }))

  fireEvent.click(screen.getByText('Event'))
  expect(dayButton().textContent).not.toBe('Choose a date') // an event must have some day
  expect(screen.queryByText('No date')).toBeNull()
})

test('an hour can be typed in short, scrolled, or clicked', () => {
  const onSave = renderDialog({ ...EVENT_FORM, startTime: '' })
  const from = screen.getByLabelText<HTMLInputElement>('From')

  type('From', '930')
  expect(from.value).toBe('930') // not changed while typing
  fireEvent.blur(from)
  expect(from.value).toBe('09:30')

  // jsdom has no popovers, so the test itself says "it has just opened"
  const popover = from.nextElementSibling!
  fireEvent(popover, Object.assign(new Event('toggle'), { newState: 'open' }))
  expect(from.value).toBe('09:30') // opening alone changes nothing

  const hours = screen.getByLabelText('Hour')
  hours.scrollTop = 14 * 40 // the 14th option, each 40 pixels high
  fireEvent.scroll(hours)
  expect(from.value).toBe('14:30')
  fireEvent.click(within(screen.getByLabelText('Minutes')).getByText('45'))
  fireEvent.click(screen.getByText('Save'))
  const start = new Date('2026-11-24T14:45').toISOString()
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ starts_at: start, ends_at: null }))
})

test('location: typed or chosen with one click, only for events', () => {
  const onSave = renderDialog(EVENT_FORM, { locations: ['Gym', 'Office'] })

  fireEvent.click(screen.getByText('Gym'))
  expect(screen.queryByText('Office')).toBeNull() // chosen, so nothing more to suggest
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

test('last day: the same as the first one until another is chosen, and it can go back', () => {
  const onSave = renderDialog(EVENT_FORM)
  const lastDay = () => screen.getByRole('button', { name: /^Last day:/ })
  // two calendars on the page: the first day's, then the last day's
  const chooseLast = (day: Date) => fireEvent.click(screen.getAllByLabelText(dayTitle(day))[1])
  expect(lastDay().textContent).toBe(dayButton().textContent)

  chooseLast(new Date(2026, 10, 25))
  expect(lastDay().textContent).not.toBe(dayButton().textContent)
  expect(screen.getByLabelText<HTMLInputElement>('To').required).toBe(true)

  fireEvent.click(screen.getByText('All day'))
  fireEvent.click(screen.getByText('Save'))
  const { starts_at, ends_at } = onSave.mock.lastCall![0] // from midnight, over two days
  expect(new Date(ends_at)).toEqual(addDays(new Date(starts_at), 2))

  chooseLast(new Date(2026, 10, 24))
  fireEvent.click(screen.getByText('Save'))
  expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ ends_at: null }))
})
