import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import type { Guest } from '../../api/client'
import { GuestFields } from './GuestFields'

afterEach(cleanup)

const ANNA = { id: 2, username: 'anna' }
const OLA = { id: 3, username: 'ola' }
const ANNA_ACCEPTED: Guest = { user: ANNA, status: 'accepted' }

test('nobody to invite: shows nothing', () => {
  const { container } = render(
    <GuestFields people={[]} guests={[]} value={[]} onChange={vi.fn()} />,
  )

  expect(container.textContent).toBe('')
})

test('invites people and takes it back', () => {
  const onChange = vi.fn()
  render(<GuestFields people={[ANNA, OLA]} guests={[]} value={[2]} onChange={onChange} />)

  fireEvent.click(screen.getByText('ola'))
  expect(onChange).toHaveBeenLastCalledWith([2, 3])
  fireEvent.click(screen.getByText('anna'))
  expect(onChange).toHaveBeenLastCalledWith([])
})

test('a guest is listed once, with the answer, also when we stopped sharing', () => {
  const props = { guests: [ANNA_ACCEPTED], value: [2], onChange: vi.fn() }
  const { rerender } = render(<GuestFields people={[ANNA, OLA]} {...props} />)
  expect(screen.getAllByRole('button').length).toBe(2)
  expect(screen.getByText('anna · accepted')).toBeDefined()

  rerender(<GuestFields people={[]} {...props} />)
  expect(screen.getAllByRole('button').length).toBe(1)
})
