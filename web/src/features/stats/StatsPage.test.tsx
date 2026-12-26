import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import { fetchActivities, ServerUnavailableError, type Activity } from '../../api/client'
import { StatsPage } from './StatsPage'

// the real module, only with this one function replaced
vi.mock('../../api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../api/client')>()),
  fetchActivities: vi.fn(),
}))

afterEach(cleanup)

function activity(title: string, total: number): Activity {
  return {
    title,
    color: null,
    total,
    this_week: 1,
    this_month: 2,
    weeks_in_a_row: 3,
    weeks: [{ first_day: '2026-11-23', days: [1, 0, 0, 0, 0, 0, 0] }],
  }
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <StatsPage />
    </QueryClientProvider>,
  )
}

test('shows the most frequent activity first, another one after a click', async () => {
  vi.mocked(fetchActivities).mockResolvedValue([activity('Gym', 40), activity('Pool', 7)])
  renderPage()

  const gym = await screen.findByRole('button', { name: /Gym/ })
  const pool = screen.getByRole('button', { name: /Pool/ })
  expect(gym.getAttribute('aria-pressed')).toBe('true')

  fireEvent.click(pool)
  expect(pool.getAttribute('aria-pressed')).toBe('true')
  expect(gym.getAttribute('aria-pressed')).toBe('false')
})

test('empty calendar: says what will be here', async () => {
  vi.mocked(fetchActivities).mockResolvedValue([])
  renderPage()

  expect(await screen.findByText(/Nothing to count yet/)).toBeDefined()
})

test('says when the server does not answer', async () => {
  vi.mocked(fetchActivities).mockRejectedValue(new ServerUnavailableError())
  renderPage()

  expect(await screen.findByText(/server/i)).toBeDefined()
})
