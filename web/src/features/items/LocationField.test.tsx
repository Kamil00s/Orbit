import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { LocationField } from './LocationField'

let sent: string[] = [] // every text sent to the address search
let answer: () => Response

beforeEach(() => {
  sent = []
  answer = () => new Response('["Berlin, Deutschland"]')
  vi.stubGlobal('fetch', (_path: string, init: RequestInit) => {
    sent.push(String(init.body))
    return Promise.resolve(answer())
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

/** Remembers the text, like the real form does. */
function Form({ initial }: { initial: string }) {
  const [location, setLocation] = useState(initial)
  return (
    <LocationField value={location} suggestions={['Gym', 'Office']} onChange={setLocation} />
  )
}

function renderField(initial = ''): HTMLInputElement {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Form initial={initial} />
    </QueryClientProvider>,
  )
  return screen.getByLabelText<HTMLInputElement>('Location')
}

const pause = () => new Promise((resolve) => setTimeout(resolve, 350)) // longer than the debounce

test('a found address is chosen with one click, and is not searched again', async () => {
  const input = renderField()
  fireEvent.change(input, { target: { value: 'Berl' } })

  fireEvent.click(await screen.findByText('Berlin, Deutschland'))
  await pause()

  expect(input.value).toBe('Berlin, Deutschland')
  expect(sent).toEqual(['{"text":"Berl"}'])
  expect(screen.queryByRole('group')).toBeNull() // chosen, so nothing more to suggest
})

test('typing leaves only matching usual places; short text is not sent', async () => {
  fireEvent.change(renderField(), { target: { value: 'gy' } })
  await pause()

  expect(screen.getByText('Gym')).toBeDefined()
  expect(screen.queryByText('Office')).toBeNull()
  expect(sent).toEqual([])
})

test('opening an event sends its location nowhere, but it can be opened in maps', async () => {
  renderField('Main St 5, Berlin')
  await pause()

  expect(sent).toEqual([])
  const link = screen.getByText('Open in maps').getAttribute('href')
  expect(link).toContain('query=Main%20St%205%2C%20Berlin')
})

test('when the search does not work, the field still takes any text', async () => {
  answer = () => new Response('{}', { status: 500 })
  const input = renderField()
  fireEvent.change(input, { target: { value: 'room 204' } })
  await pause()

  expect(sent).toHaveLength(1)
  expect(input.value).toBe('room 204')
  expect(screen.queryByRole('group')).toBeNull()
})
