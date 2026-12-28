import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import { QuickAdd } from './QuickAdd'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function renderQuickAdd(shownDays: Date[] = [], onShowDay = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <QuickAdd shownDays={shownDays} onShowDay={onShowDay} />
    </QueryClientProvider>,
  )
  return screen.getByLabelText('Quick add') as HTMLInputElement
}

/** A server that understands everything as a task and remembers what was sent to it. */
function fakeServer(dueAt: string | null = null): string[] {
  const sent: string[] = []
  vi.stubGlobal('fetch', (path: string, init: RequestInit) => {
    if (path === '/api/categories') return Promise.resolve(new Response('[]'))
    sent.push(`${path} ${String(init.body)}`)
    const draft = { type: 'task', title: 'Call', due_at: dueAt }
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

test('"Show" leads to the added thing', async () => {
  fakeServer('2027-02-12')
  const onShowDay = vi.fn()
  const input = renderQuickAdd([new Date(2026, 10, 24)], onShowDay)

  fireEvent.change(input, { target: { value: 'Call' } })
  fireEvent.submit(input)
  fireEvent.click(await screen.findByText('Show'))

  expect(onShowDay).toHaveBeenCalledWith(new Date(2027, 1, 12))
})

test.each([
  ['has no date', null],
  ['is already on the screen', '2026-11-24'],
])('no "Show" when the added thing %s', async (_name, dueAt) => {
  fakeServer(dueAt)
  const input = renderQuickAdd([new Date(2026, 10, 24)])

  fireEvent.change(input, { target: { value: 'Call' } })
  fireEvent.submit(input)

  await screen.findByText(/^Added/)
  expect(screen.queryByText('Show')).toBeNull()
})

test('N puts the cursor in the field, Escape takes it away', () => {
  const input = renderQuickAdd()

  fireEvent.keyDown(document.body, { key: 'n' })
  expect(document.activeElement).toBe(input)

  fireEvent.keyDown(input, { key: 'Escape' })
  expect(document.activeElement).not.toBe(input)
})
