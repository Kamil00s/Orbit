import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import {
  fetchActivities,
  fetchCountdown,
  ServerUnavailableError,
  setItemCountdown,
  type Activity,
  type DayItem,
} from '../../api/client'
import { toDayString } from '../../components/calendar/days'
import { StatsPage } from './StatsPage'

// the real module, only with these functions replaced
vi.mock('../../api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../api/client')>()),
  fetchActivities: vi.fn(),
  fetchCountdown: vi.fn(),
  setItemCountdown: vi.fn(),
}))

beforeEach(() => {
  vi.mocked(fetchCountdown).mockResolvedValue([])
})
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
      <StatsPage onDeleted={vi.fn()} />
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

test('counts down to what was chosen, and says when nothing was', async () => {
  vi.mocked(fetchActivities).mockResolvedValue([])
  renderPage()
  expect(await screen.findByText(/Nothing to count down to/)).toBeDefined()
  cleanup()

  const task: DayItem = {
    id: 1,
    type: 'task',
    title: 'Report',
    category: null,
    due_at: toDayString(new Date()),
    completed_at: null,
    parent: null,
    notes: null,
    in_countdown: true,
    steps: [],
    created_at: '2026-01-01T10:00:00Z',
  }
  vi.mocked(fetchCountdown).mockResolvedValue([task])
  renderPage()
  expect(await screen.findByRole('button', { name: /Report.*Today/ })).toBeDefined()

  // "Unpin" on the tile: gone at once, and only from the countdown
  vi.mocked(setItemCountdown).mockResolvedValue()
  vi.mocked(fetchCountdown).mockResolvedValue([])
  fireEvent.click(screen.getByRole('button', { name: 'Unpin: Report' }))
  expect(await screen.findByText(/Nothing to count down to/)).toBeDefined()
  expect(setItemCountdown).toHaveBeenCalledWith(1, false)
})
