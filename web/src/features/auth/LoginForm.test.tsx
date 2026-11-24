import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import { LoginForm } from './LoginForm'

afterEach(cleanup)

test('sends typed login and password', () => {
  const onLogin = vi.fn() // a fake function that remembers how it was called
  render(<LoginForm onLogin={onLogin} isPending={false} errorMessage={null} />)

  fireEvent.change(screen.getByLabelText('Username'), { target: { value: ' owner ' } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } })
  fireEvent.click(screen.getByText('Log in'))

  expect(onLogin).toHaveBeenCalledWith('owner', 'secret')
})

test('shows the error message from the server', () => {
  render(<LoginForm onLogin={vi.fn()} isPending={false} errorMessage="Wrong username or password" />)

  expect(screen.getByText('Wrong username or password')).toBeDefined()
})

test('password field hides what you type', () => {
  render(<LoginForm onLogin={vi.fn()} isPending={false} errorMessage={null} />)

  expect(screen.getByLabelText('Password').getAttribute('type')).toBe('password')
})
