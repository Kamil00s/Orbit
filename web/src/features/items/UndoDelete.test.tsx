import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import type { DayItem, Item } from '../../api/client'
import { UndoDelete } from './UndoDelete'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const TASK: DayItem = {
  id: 5,
  type: 'task',
  title: 'Call',
  category: null,
  due_at: null,
  completed_at: null,
  parent: null,
  notes: null,
  in_countdown: false,
  steps: [],
  created_at: '2026-11-17T10:00:00Z',
}

function renderUndo(item: Item) {
  const onClose = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <UndoDelete item={item} onClose={onClose} />
    </QueryClientProvider>,
  )
  return onClose
}

/** Remembers requests; every added item gets the id 9. */
function fakeServer(): string[] {
  const sent: string[] = []
  vi.stubGlobal('fetch', (path: string, init: RequestInit) => {
    sent.push(`${init.method} ${path}`)
    return Promise.resolve(new Response(JSON.stringify({ ...TASK, id: 9 })))
  })
  return sent
}

test('Undo adds the thing again and closes the message', async () => {
  const sent = fakeServer()
  const onClose = renderUndo(TASK)

  fireEvent.click(screen.getByText('Undo'))

  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(sent).toEqual(['POST /api/items'])
})

test('a finished task comes back finished', async () => {
  const sent = fakeServer()
  const onClose = renderUndo({ ...TASK, completed_at: '2026-11-23T10:00:00Z' })

  fireEvent.click(screen.getByText('Undo'))

  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(sent).toEqual(['POST /api/items', 'PUT /api/items/9/completed'])
})

test('something counted down to goes back to the countdown', async () => {
  const sent = fakeServer()
  const onClose = renderUndo({ ...TASK, in_countdown: true })

  fireEvent.click(screen.getByText('Undo'))

  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(sent).toEqual(['POST /api/items', 'PUT /api/items/9/countdown'])
})

test('when the server is off, it says so and stays', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
  const onClose = renderUndo(TASK)

  fireEvent.click(screen.getByText('Undo'))

  expect(await screen.findByText('Could not undo: The server is not responding')).toBeDefined()
  expect(onClose).not.toHaveBeenCalled()
})

test('disappears by itself after a few seconds', () => {
  vi.useFakeTimers()
  const onClose = renderUndo(TASK)

  vi.advanceTimersByTime(7000)
  expect(onClose).not.toHaveBeenCalled()
  vi.advanceTimersByTime(1000)
  expect(onClose).toHaveBeenCalledOnce()
})

test('steps go back under the restored goal', async () => {
  const sent = fakeServer()
  const step = { id: 6, completed_at: null }
  const onClose = renderUndo({ ...TASK, steps: [step, { ...step, id: 7 }] })

  fireEvent.click(screen.getByText('Undo'))

  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(sent).toEqual(['POST /api/items', 'PUT /api/items/6/parent', 'PUT /api/items/7/parent'])
})

test('one occurrence of a repeating event comes back to its series', async () => {
  const sent = fakeServer()
  const { due_at: _day, completed_at: _done, parent: _parent, ...common } = TASK
  const onClose = renderUndo({
    ...common,
    type: 'event',
    starts_at: '2026-11-24T10:00:00Z',
    ends_at: null,
    all_day: false,
    location: null,
    repeat: { frequency: 'daily' },
    occurrence_day: '2026-11-24',
    guests: [],
    invited_by: null,
  })

  fireEvent.click(screen.getByText('Undo'))

  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(sent).toEqual(['POST /api/items/5/occurrences/2026-11-24/restore'])
})
