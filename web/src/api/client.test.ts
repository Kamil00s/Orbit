import { afterEach, expect, test, vi } from 'vitest'

import { ApiError, fetchUndatedItems, isNotLoggedIn, login, ServerUnavailableError } from './client'

// vi.stubGlobal swaps the browser's fetch for a fake one, so no real server is needed
afterEach(() => {
  vi.unstubAllGlobals()
})

test('no answer at all means server unavailable', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))

  await expect(fetchUndatedItems()).rejects.toBeInstanceOf(ServerUnavailableError)
})

test('502 from the proxy means server unavailable', async () => {
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(null, { status: 502 })))

  await expect(fetchUndatedItems()).rejects.toBeInstanceOf(ServerUnavailableError)
})

test('500 is a regular error, not "server unavailable"', async () => {
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(null, { status: 500 })))

  const error = await fetchUndatedItems().catch((e: unknown) => e)

  expect(error).toBeInstanceOf(Error)
  expect(error).not.toBeInstanceOf(ServerUnavailableError)
})

test('returns items from the response', async () => {
  const items = [{ id: 1, type: 'task', title: 'x', due_at: null, created_at: '2026-11-17T10:00:00Z' }]
  vi.stubGlobal('fetch', () => Promise.resolve(Response.json(items)))

  expect(await fetchUndatedItems()).toEqual(items)
})

test('401 is an ApiError recognized as "not logged in", with the server message', async () => {
  vi.stubGlobal('fetch', () =>
    Promise.resolve(Response.json({ detail: 'Nie jesteś zalogowany' }, { status: 401 })),
  )

  const error = await fetchUndatedItems().catch((e: unknown) => e)

  expect(isNotLoggedIn(error)).toBe(true)
  expect((error as ApiError).message).toBe('Nie jesteś zalogowany')
})

test('login returns nothing on 204', async () => {
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(null, { status: 204 })))

  await expect(login({ username: 'a', password: 'b' })).resolves.toBeUndefined()
})
