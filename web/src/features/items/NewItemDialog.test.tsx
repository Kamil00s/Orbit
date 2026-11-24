import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, expect, test, vi } from 'vitest'

import { EMPTY_FORM, formForTime, type ItemForm } from './itemForm'
import { NewItemDialog } from './NewItemDialog'

beforeAll(() => {
  // jsdom doesn't have showModal(); for tests it's enough that the dialog counts as open
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
})

afterEach(cleanup)

function renderDialog(form: ItemForm, errorMessage: string | null = null) {
  const onSave = vi.fn()
  render(
    <NewItemDialog
      initialForm={form}
      onSave={onSave}
      onClose={vi.fn()}
      isSaving={false}
      errorMessage={errorMessage}
    />,
  )
  return onSave
}

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

test('saves a task with only a title', () => {
  const onSave = renderDialog(EMPTY_FORM)

  type('Tytuł', 'Zadzwonić')
  fireEvent.click(screen.getByText('Dodaj'))

  expect(onSave).toHaveBeenCalledWith({ type: 'task', title: 'Zadzwonić', due_at: null })
})

test('does not save a title made of spaces', () => {
  const onSave = renderDialog(EMPTY_FORM)

  type('Tytuł', '   ')
  fireEvent.click(screen.getByText('Dodaj'))

  expect(onSave).not.toHaveBeenCalled()
})

test('hours are visible only for types that have them', () => {
  renderDialog(formForTime(new Date('2026-11-24T10:00')))
  expect(screen.getByLabelText('Od')).toBeDefined()

  type('Rodzaj', 'exam')

  expect(screen.queryByLabelText('Od')).toBeNull()
})

test('shows the error from the server', () => {
  renderDialog(EMPTY_FORM, 'Serwer nie odpowiada')

  expect(screen.getByText('Serwer nie odpowiada')).toBeDefined()
})
