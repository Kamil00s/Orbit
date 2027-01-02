import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, expect, test, vi } from 'vitest'

import type { TimedItem } from '../../api/client'
import { CalendarsSection } from './CalendarsSection'
import { ShareDialog } from './ShareDialog'
import { SharedEventDialog } from './SharedEventDialog'
import { WaitingDialog } from './WaitingDialog'

beforeAll(() => {
  // jsdom doesn't have showModal(); for tests it's enough that the dialog counts as open
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
})

afterEach(cleanup)

const ANNA = { id: 2, username: 'anna' }
const INVITATION: TimedItem = {
  id: 5,
  type: 'event',
  title: 'Dinner',
  category: null,
  starts_at: '2026-11-27T17:00:00Z',
  ends_at: null,
  guests: [],
  invited_by: ANNA,
  repeat: null,
  occurrence_day: null,
  all_day: false,
  location: null,
  notes: null,
  in_countdown: false,
  steps: [],
  created_at: '2026-11-24T10:00:00Z',
}
const WINDOW = { onClose: vi.fn(), isSaving: false, errorMessage: null }

test('invitation shows what, when and from whom; both answers work', () => {
  const onAccept = vi.fn()
  const onDecline = vi.fn()
  render(<WaitingDialog title="Invitations" events={[INVITATION]} {...{ onAccept, onDecline }} {...WINDOW} />)

  expect(screen.getByText(/27 Nov, 18:00 · from anna/)).toBeDefined()
  fireEvent.click(screen.getByText('Accept'))
  fireEvent.click(screen.getByText('Decline'))

  expect(onAccept).toHaveBeenCalledWith(INVITATION)
  expect(onDecline).toHaveBeenCalledWith(INVITATION)
})

test('no invitations: says so', () => {
  render(<WaitingDialog title="Invitations" events={[]} onAccept={vi.fn()} onDecline={vi.fn()} {...WINDOW} />)

  expect(screen.getByText('Nothing is waiting for you.')).toBeDefined()
})

test('sharing: adds a person and ends sharing in both directions', () => {
  const onShare = vi.fn()
  const onEnd = vi.fn()
  const given = { id: 1, user: ANNA }
  const received = { id: 2, user: { id: 3, username: 'ola' } }
  render(<ShareDialog given={[given]} received={[received]} {...{ onShare, onEnd }} {...WINDOW} />)

  fireEvent.change(screen.getByLabelText('Share with'), { target: { value: ' ewa ' } })
  fireEvent.click(screen.getByText('Share'))
  expect(onShare).toHaveBeenCalledWith('ewa')

  fireEvent.click(screen.getByLabelText('Remove: anna'))
  expect(onEnd).toHaveBeenCalledWith(given)
  fireEvent.click(screen.getByLabelText('Leave: ola'))
  expect(onEnd).toHaveBeenCalledWith(received)
})

test("someone else's event is read only, with at most one action", () => {
  const onClick = vi.fn()
  const { rerender } = render(
    <SharedEventDialog event={INVITATION} note="anna's calendar" action={null} {...WINDOW} />,
  )
  expect(screen.getByText("anna's calendar")).toBeDefined()
  expect(screen.queryByLabelText('Title')).toBeNull()
  expect(screen.getAllByRole('button', { hidden: true }).length).toBe(1) // only Close

  const action = { label: 'Leave', onClick }
  const guests = [{ user: ANNA, status: 'accepted' as const }]
  rerender(
    <SharedEventDialog event={{ ...INVITATION, guests }} note="" action={action} {...WINDOW} />,
  )
  fireEvent.click(screen.getByText('Leave'))

  expect(onClick).toHaveBeenCalledOnce()
  expect(screen.getByText('anna: accepted')).toBeDefined()
})

test('invitation to a repeating event says from whom and how it repeats', () => {
  const repeat = { frequency: 'weekly' as const, interval: 1, weekdays: [4], until: null }
  const invitation = { ...INVITATION, repeat }
  render(
    <WaitingDialog
      title="Invitations"
      events={[invitation]}
      onAccept={vi.fn()}
      onDecline={vi.fn()}
      {...WINDOW}
    />,
  )

  expect(screen.getByText(/18:00 · every week.* · from anna/)).toBeDefined()
})

test('checkboxes show and hide calendars', () => {
  const callbacks = { onToggleMine: vi.fn(), onShowPerson: vi.fn(), onHidePerson: vi.fn() }
  const people = [ANNA, { id: 3, username: 'ola' }]
  render(
    <CalendarsSection people={people} visible={{ mine: true, ownerIds: [3] }} {...callbacks} />,
  )

  fireEvent.click(screen.getByLabelText('My calendar'))
  fireEvent.click(screen.getByLabelText('anna'))
  fireEvent.click(screen.getByLabelText('ola'))

  expect(callbacks.onToggleMine).toHaveBeenCalledOnce()
  expect(callbacks.onShowPerson).toHaveBeenCalledWith(2)
  expect(callbacks.onHidePerson).toHaveBeenCalledWith(3)
})

test('location of an event is shown to other people', () => {
  const event = { ...INVITATION, location: 'Cafe & Bar' }
  render(<SharedEventDialog event={event} note="" action={null} {...WINDOW} />)
  expect(screen.getByText('Cafe & Bar').getAttribute('href')).toContain('query=Cafe%20%26%20Bar')
  cleanup()

  render(<WaitingDialog title="Invitations" events={[event]} onAccept={vi.fn()} onDecline={vi.fn()} {...WINDOW} />)
  expect(screen.getByText('Cafe & Bar')).toBeDefined()
})

test('a guest sees the notes', () => {
  const event = { ...INVITATION, notes: 'Code 1234' }
  render(<SharedEventDialog event={event} note="" action={null} {...WINDOW} />)

  expect(screen.getByText('Code 1234')).toBeDefined()
})
