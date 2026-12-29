import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'

import {
  createAgentKey,
  deleteAgentKey,
  fetchAgentKeys,
  updateAgentKey,
  type AgentKey,
} from '../../api/client'
import { Agents } from './Agents'

vi.mock('../../api/client', () => ({
  createAgentKey: vi.fn(),
  deleteAgentKey: vi.fn(),
  fetchAgentKeys: vi.fn(),
  updateAgentKey: vi.fn(),
}))

const MUSE: AgentKey = { id: 1, name: 'Muse', permissions: ['read', 'add'], last_used_at: null }
const CLAUDE: AgentKey = {
  id: 2,
  name: 'Claude',
  permissions: ['read'],
  last_used_at: '2026-11-24T09:00:00Z',
}

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
})
beforeEach(() => {
  vi.clearAllMocks()
})
afterEach(cleanup)

function renderAgents(agents: AgentKey[]) {
  vi.mocked(fetchAgentKeys).mockResolvedValue(agents)
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Agents onClose={vi.fn()} />
    </QueryClientProvider>,
  )
}

const checked = (label: RegExp) => screen.getByRole<HTMLInputElement>('checkbox', { name: label }).checked

test('no agents yet; a new one gets a key that is shown once', async () => {
  vi.mocked(createAgentKey).mockResolvedValue({ key: 'secret-1' })
  renderAgents([])
  expect(await screen.findByText('No agents yet.')).toBeDefined()

  fireEvent.click(screen.getByText('New agent'))
  expect([checked(/^Read/), checked(/^Add/), checked(/^Change/), checked(/^Delete/)]).toEqual([
    true, true, false, false,
  ])
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: ' Muse ' } })
  fireEvent.click(screen.getByRole('checkbox', { name: /^Delete/ }))
  fireEvent.click(screen.getByText('Create key'))

  expect((await screen.findByLabelText<HTMLInputElement>('Key')).value).toBe('secret-1')
  expect(vi.mocked(createAgentKey).mock.calls[0][0]).toEqual({
    name: 'Muse',
    permissions: ['read', 'add', 'delete'],
  })
  const guide = screen.getByLabelText<HTMLInputElement>('Instructions for the agent')
  expect(guide.value).toBe(`${window.location.origin}/api/agent-guide`)

  fireEvent.click(screen.getByText('I copied it'))
  expect(screen.queryByLabelText('Key')).toBeNull()
  expect(screen.getByText('AI agents')).toBeDefined()
})

test('the list says what each agent can do and when it was here', async () => {
  renderAgents([MUSE, CLAUDE])

  expect(await screen.findByText('Read, Add · not used yet')).toBeDefined()
  expect(screen.getByText(/Read · last used .*10:00/)).toBeDefined()
})

test('permissions can be changed, but not all taken away', async () => {
  vi.mocked(updateAgentKey).mockResolvedValue(CLAUDE)
  renderAgents([CLAUDE])
  fireEvent.click(await screen.findByText('Claude'))

  fireEvent.click(screen.getByRole('checkbox', { name: /^Read/ }))
  expect(screen.getByText<HTMLButtonElement>('Save').disabled).toBe(true)
  fireEvent.click(screen.getByRole('checkbox', { name: /^Add/ }))
  fireEvent.click(screen.getByText('Save'))

  expect(await screen.findByText('AI agents')).toBeDefined()
  expect(updateAgentKey).toHaveBeenCalledWith(2, { name: 'Claude', permissions: ['add'] })
})

test('a key can be deleted; when the server refuses, the window says why', async () => {
  vi.mocked(deleteAgentKey).mockRejectedValueOnce(new Error('Server is down'))
  vi.mocked(deleteAgentKey).mockResolvedValueOnce()
  renderAgents([MUSE])
  fireEvent.click(await screen.findByText('Muse'))

  fireEvent.click(screen.getByText('Delete key'))
  expect(await screen.findByText('Server is down')).toBeDefined()
  fireEvent.click(screen.getByText('Delete key'))

  expect(await screen.findByText('AI agents')).toBeDefined()
  expect(vi.mocked(deleteAgentKey).mock.calls[1][0]).toBe(1)
})
