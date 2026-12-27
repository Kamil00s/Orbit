import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, expect, test, vi } from 'vitest'

import { FeedDialog } from './FeedDialog'

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
})

afterEach(cleanup)

function renderDialog(link: string | null) {
  const callbacks = { onRenew: vi.fn(), onTurnOff: vi.fn(), onImport: vi.fn(), onClose: vi.fn() }
  render(
    <FeedDialog
      link={link === null ? null : new URL(link)}
      {...callbacks}
      isBusy={false}
      errorMessage={null}
    />,
  )
  return callbacks
}

test('turned off: only offers to create the link', () => {
  const { onRenew } = renderDialog(null)

  expect(screen.queryByLabelText('Calendar link')).toBeNull()
  fireEvent.click(screen.getByText('Create link'))

  expect(onRenew).toHaveBeenCalledOnce()
})

test('turned on: shows the link, opens it in Calendar, can be renewed and turned off', () => {
  const { onRenew, onTurnOff } = renderDialog('https://orbit.example:8443/api/calendar-feed/abc.ics')

  const input = screen.getByLabelText<HTMLInputElement>('Calendar link')
  expect(input.value).toBe('https://orbit.example:8443/api/calendar-feed/abc.ics')
  expect(screen.getByText('Open in Calendar').getAttribute('href')).toBe(
    'webcal://orbit.example:8443/api/calendar-feed/abc.ics',
  )
  expect(screen.queryByText(/only on this computer/)).toBeNull()

  fireEvent.click(screen.getByText('New link'))
  fireEvent.click(screen.getByText('Turn off'))
  expect(onRenew).toHaveBeenCalledOnce()
  expect(onTurnOff).toHaveBeenCalledOnce()
})

test('leads to importing a file', () => {
  const { onImport } = renderDialog(null)

  fireEvent.click(screen.getByText('Import a file'))

  expect(onImport).toHaveBeenCalledOnce()
})

test('says when a phone could not open the link', () => {
  renderDialog('http://localhost:8080/api/calendar-feed/abc.ics')

  expect(screen.getByText(/only on this computer/)).toBeDefined()
})
