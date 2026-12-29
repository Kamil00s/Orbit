import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, expect, test, vi } from 'vitest'

import { fetchAgentKey, renewAgentKey, turnOffAgentKey } from '../../api/client'
import { Agent } from './Agent'

vi.mock('../../api/client', () => ({
  fetchAgentKey: vi.fn(),
  renewAgentKey: vi.fn(),
  turnOffAgentKey: vi.fn(),
}))

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
})

afterEach(cleanup)

function renderAgent(isOn: boolean) {
  vi.mocked(fetchAgentKey).mockResolvedValue({ is_on: isOn })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Agent onClose={vi.fn()} />
    </QueryClientProvider>,
  )
}

test('makes a key, shows it with the address of the guide, and forgets it when turned off', async () => {
  vi.mocked(renewAgentKey).mockResolvedValue({ key: 'secret-1' })
  vi.mocked(turnOffAgentKey).mockResolvedValue()
  renderAgent(false)

  const create = await screen.findByText<HTMLButtonElement>('Create key')
  await vi.waitFor(() => expect(create.disabled).toBe(false)) // it waits for the server
  fireEvent.click(create)

  expect((await screen.findByLabelText<HTMLInputElement>('Key')).value).toBe('secret-1')
  const guide = screen.getByLabelText<HTMLInputElement>('Instructions for the agent')
  expect(guide.value).toBe(`${window.location.origin}/api/agent-guide`)

  fireEvent.click(screen.getByText('Turn off'))
  expect(await screen.findByText('Create key')).toBeDefined()
  expect(screen.queryByLabelText('Key')).toBeNull()
})

test('a key made before is not shown, only that it works', async () => {
  renderAgent(true)

  expect(await screen.findByText(/A key is on/)).toBeDefined()
  expect(screen.getByText('New key')).toBeDefined()
  expect(screen.queryByLabelText('Key')).toBeNull()
})

test('says when the server refused', async () => {
  vi.mocked(renewAgentKey).mockRejectedValue(new Error('Server is down'))
  renderAgent(false)

  const create = await screen.findByText<HTMLButtonElement>('Create key')
  await vi.waitFor(() => expect(create.disabled).toBe(false))
  fireEvent.click(create)

  expect(await screen.findByText('Server is down')).toBeDefined()
})
