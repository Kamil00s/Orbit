import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import { QuickAdd } from './QuickAdd'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function renderQuickAdd() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <QuickAdd />
    </QueryClientProvider>,
  )
  return screen.getByLabelText('Quick add') as HTMLInputElement
}

/** A server that understands everything as a task and remembers what was sent to it. */
function fakeServer(): string[] {
  const sent: string[] = []
  vi.stubGlobal('fetch', (path: string, init: RequestInit) => {
    sent.push(`${path} ${String(init.body)}`)
    const draft = { type: 'task', title: 'Call', due_at: null }
    return Promise.resolve(new Response(JSON.stringify(draft)))
  })
  return sent
}

test('shows what it understood before anything is saved', async () => {
  const sent = fakeServer()

  fireEvent.change(renderQuickAdd(), { target: { value: 'Call' } })

  expect(await screen.findByText('Task · Call · no date')).toBeDefined()
  expect(sent).toEqual(['/api/items/quick-add {"text":"Call"}'])
})

test('Enter saves what the server understood and clears the field', async () => {
  const sent = fakeServer()
  const input = renderQuickAdd()

  fireEvent.change(input, { target: { value: 'Call' } })
  fireEvent.submit(input)

  expect(await screen.findByText('Added: Task · Call · no date')).toBeDefined()
  expect(input.value).toBe('')
  expect(sent).toContain('/api/items {"type":"task","title":"Call","due_at":null}')
})

test('empty sentence is not sent', () => {
  const sent = fakeServer()
  const input = renderQuickAdd()

  fireEvent.change(input, { target: { value: '   ' } })
  fireEvent.submit(input)

  expect(sent).toEqual([])
})

test('when the server is off, it says so and keeps the text', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
  const input = renderQuickAdd()

  fireEvent.change(input, { target: { value: 'Call' } })
  fireEvent.submit(input)

  expect(await screen.findByText('The server is not responding')).toBeDefined()
  expect(input.value).toBe('Call')
})
