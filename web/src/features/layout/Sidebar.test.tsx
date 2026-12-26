import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { fetchInvitations, fetchSuggestions, type TimedItem } from '../../api/client'
import { Sidebar } from './Sidebar'

vi.mock('../../api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../api/client')>()),
  fetchInvitations: vi.fn(),
  fetchSuggestions: vi.fn(),
}))

beforeEach(() => {
  vi.mocked(fetchInvitations).mockResolvedValue([])
  vi.mocked(fetchSuggestions).mockResolvedValue([])
})
afterEach(cleanup)

function renderSidebar() {
  const callbacks = {
    onChangeView: vi.fn(),
    onOpenFeed: vi.fn(),
    onStartTour: vi.fn(),
    onLogout: vi.fn(),
  }
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Sidebar view="calendar" {...callbacks}>
        <p>sections</p>
      </Sidebar>
    </QueryClientProvider>,
  )
  return callbacks
}

const more = () => screen.getByRole('button', { name: 'More' })

test('More opens the menu, choosing a tab closes it', () => {
  const { onChangeView } = renderSidebar()
  fireEvent.click(more())
  expect(more().getAttribute('aria-expanded')).toBe('true')

  fireEvent.click(screen.getByText('Tasks'))

  expect(more().getAttribute('aria-expanded')).toBe('false')
  expect(onChangeView).toHaveBeenCalledWith('tasks')
})

test('the guide closes the menu, because it points at what is under it', () => {
  const { onStartTour } = renderSidebar()
  fireEvent.click(more())
  fireEvent.click(screen.getByText('How it works'))

  expect(more().getAttribute('aria-expanded')).toBe('false')
  expect(onStartTour).toHaveBeenCalledOnce()
})

test('More has a dot only when an invitation waits', async () => {
  renderSidebar()
  expect(more().querySelector('.sidebar__dot')).toBeNull()
  cleanup()

  vi.mocked(fetchInvitations).mockResolvedValue([{ id: 1 } as TimedItem])
  renderSidebar()
  await screen.findByText(/Invitations/)
  expect(more().querySelector('.sidebar__dot')).not.toBeNull()
})
