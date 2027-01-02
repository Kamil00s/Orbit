import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'

import type { TimedItem } from '../../api/client'
import { EditItem } from './EditItem'

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
})

// Every request that changes something, like "DELETE /api/items/5"
let sent: string[] = []

beforeEach(() => {
  sent = []
  vi.stubGlobal('fetch', (path: string, init?: RequestInit) => {
    if (init?.method) sent.push(`${init.method} ${path}`)
    return Promise.resolve(new Response('[]'))
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const SINGLE: TimedItem = {
  id: 5,
  type: 'event',
  title: 'Lecture',
  category: null,
  starts_at: '2026-12-02T09:00:00Z',
  ends_at: null,
  guests: [],
  invited_by: null,
  repeat: null,
  occurrence_day: null,
  all_day: false,
  location: null,
  notes: null,
  in_countdown: false,
  steps: [],
  created_at: '2026-11-17T10:00:00Z',
}
const OCCURRENCE: TimedItem = {
  ...SINGLE,
  repeat: { frequency: 'weekly', interval: 1, weekdays: [2], until: null },
  occurrence_day: '2026-12-02',
}

function open(item: TimedItem) {
  const onClose = vi.fn()
  const onDeleted = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <EditItem item={item} onDeleted={onDeleted} onClose={onClose} />
    </QueryClientProvider>,
  )
  return { onClose, onDeleted }
}

test.each([
  ['Only this event', 'this', 1],
  ['This and all future events', 'following', 0], // too much to bring back
])('deleting a repeating event: %s', async (button, scope, undoCount) => {
  const { onClose, onDeleted } = open(OCCURRENCE)

  fireEvent.click(screen.getByText('Delete'))
  expect(sent).toEqual([]) // it asks first
  fireEvent.click(screen.getByText(button))

  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(sent).toEqual([`DELETE /api/items/5/occurrences/2026-12-02?scope=${scope}`])
  expect(onDeleted).toHaveBeenCalledTimes(undoCount)
})

test('cancelling the question deletes nothing and keeps the edit window', () => {
  const { onClose } = open(OCCURRENCE)

  fireEvent.click(screen.getByText('Delete'))
  fireEvent.click(screen.getAllByText('Cancel')[1])

  expect(screen.queryByText('Only this event')).toBeNull()
  expect(screen.getByLabelText('Title')).toBeDefined()
  expect(sent).toEqual([])
  expect(onClose).not.toHaveBeenCalled()
})

test('saving a repeating event asks too', async () => {
  const { onClose } = open(OCCURRENCE)

  fireEvent.click(screen.getByText('Save'))
  fireEvent.click(screen.getByText('This and all future events'))

  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(sent).toEqual(['PUT /api/items/5/occurrences/2026-12-02?scope=following'])
})

test('an event that does not repeat is saved and deleted without questions', async () => {
  const { onClose, onDeleted } = open(SINGLE)

  fireEvent.click(screen.getByText('Delete'))

  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(sent).toEqual(['DELETE /api/items/5'])
  expect(onDeleted).toHaveBeenCalledWith(SINGLE)
})
