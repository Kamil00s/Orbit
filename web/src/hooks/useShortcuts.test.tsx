import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import { useShortcuts } from './useShortcuts'

afterEach(cleanup)

function renderPage(isDialogOpen = false) {
  const action = vi.fn()
  function Page() {
    useShortcuts({ n: action })
    return (
      <>
        <input aria-label="text" />
        <input aria-label="tick" type="checkbox" />
        <dialog open={isDialogOpen} />
      </>
    )
  }
  render(<Page />)
  return action
}

test('works anywhere on the page, also with Caps Lock and after ticking a checkbox', () => {
  const action = renderPage()

  fireEvent.keyDown(document.body, { key: 'n' })
  fireEvent.keyDown(document.body, { key: 'N' })
  fireEvent.keyDown(screen.getByLabelText('tick'), { key: 'n' })

  expect(action).toHaveBeenCalledTimes(3)
})

test('stays silent while typing, with Ctrl, and for other keys', () => {
  const action = renderPage()

  fireEvent.keyDown(screen.getByLabelText('text'), { key: 'n' })
  fireEvent.keyDown(document.body, { key: 'n', ctrlKey: true })
  fireEvent.keyDown(document.body, { key: 'x' })

  expect(action).not.toHaveBeenCalled()
})

test('stays silent when a window is open', () => {
  const action = renderPage(true)

  fireEvent.keyDown(document.body, { key: 'n' })

  expect(action).not.toHaveBeenCalled()
})
