import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, expect, test, vi } from 'vitest'

import { CategoryDialog } from './CategoryDialog'

beforeAll(() => {
  // jsdom doesn't have showModal(); for tests it's enough that the dialog counts as open
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
})

afterEach(cleanup)

function renderDialog(name: string, color: string) {
  const onSave = vi.fn()
  const { container } = render(
    <CategoryDialog
      title="Test"
      initialForm={{ name, color }}
      onSave={onSave}
      onClose={vi.fn()}
      isSaving={false}
      errorMessage={null}
    />,
  )
  return { onSave, customInput: container.querySelector('input[type="color"]')! }
}

test('saves the name and a ready-made color', () => {
  const { onSave } = renderDialog('', 'blue')

  fireEvent.change(screen.getByLabelText('Name'), { target: { value: ' University ' } })
  fireEvent.click(screen.getByLabelText('green'))
  fireEvent.click(screen.getByText('Save'))

  expect(onSave).toHaveBeenCalledWith({ name: 'University', color: 'green' })
})

test('saves a custom color', () => {
  const { onSave, customInput } = renderDialog('Home', 'blue')

  fireEvent.change(customInput, { target: { value: '#12ab9f' } })
  fireEvent.click(screen.getByText('Save'))

  expect(onSave).toHaveBeenCalledWith({ name: 'Home', color: '#12ab9f' })
})

test('marks which color is chosen', () => {
  renderDialog('Home', 'red')

  expect(screen.getByLabelText('red').getAttribute('aria-pressed')).toBe('true')
  expect(screen.getByLabelText('blue').getAttribute('aria-pressed')).toBe('false')
})

test('does not save an empty name', () => {
  const { onSave } = renderDialog('  ', 'blue')

  fireEvent.click(screen.getByText('Save'))

  expect(onSave).not.toHaveBeenCalled()
})
