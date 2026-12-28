import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, expect, test, vi } from 'vitest'

import { NotificationsDialog } from './NotificationsDialog'

// jsdom doesn't have showModal() yet
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
})
afterEach(cleanup)

function renderDialog(state: { canNotify: boolean; isOn: boolean }) {
  const callbacks = {
    onTurnOn: vi.fn(),
    onTurnOff: vi.fn(),
    onTest: vi.fn(),
    onChangeMinutes: vi.fn(),
    onClose: vi.fn(),
  }
  render(
    <NotificationsDialog {...state} {...callbacks} minutes={30} isBusy={false} errorMessage={null} />,
  )
  return callbacks
}

test('turned off: can be turned on, there is nothing to test yet', () => {
  const { onTurnOn } = renderDialog({ canNotify: true, isOn: false })

  fireEvent.click(screen.getByText('Turn on'))

  expect(onTurnOn).toHaveBeenCalledOnce()
  expect(screen.queryByText('Send a test')).toBeNull()
})

test('without https it explains why, and the time can still be chosen', () => {
  const { onChangeMinutes } = renderDialog({ canNotify: false, isOn: false })

  expect(screen.getByText(/need an address with https/)).toBeDefined()
  expect(screen.queryByText('Turn on')).toBeNull()
  fireEvent.change(screen.getByLabelText('Before events'), { target: { value: '60' } })
  fireEvent.change(screen.getByLabelText('Before events'), { target: { value: 'null' } })

  expect(onChangeMinutes.mock.calls).toEqual([[60], [null]])
})
