import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, expect, test, vi } from 'vitest'

import type { ImportResult } from '../../api/client'
import { ImportDialog } from './ImportDialog'

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
})

afterEach(cleanup)

function renderDialog(result: ImportResult | null = null, errorMessage: string | null = null) {
  const onImport = vi.fn()
  render(
    <ImportDialog
      categories={[{ id: 7, name: 'Old calendar', color: 'blue', in_countdown: false }]}
      result={result}
      onImport={onImport}
      onClose={vi.fn()}
      isBusy={false}
      errorMessage={errorMessage}
    />,
  )
  return onImport
}

const file = new File(['BEGIN:VCALENDAR'], 'home.ics')

function chooseFile() {
  fireEvent.change(screen.getByLabelText('Calendar file'), { target: { files: [file] } })
}

test('a file is required, a category is not', () => {
  const onImport = renderDialog()
  const button = screen.getByText<HTMLButtonElement>('Import')
  expect(button.disabled).toBe(true)

  chooseFile()
  fireEvent.click(button)

  expect(onImport).toHaveBeenCalledWith(file, null)
})

test('sends the chosen category', () => {
  const onImport = renderDialog()

  chooseFile()
  fireEvent.change(screen.getByLabelText('Category'), { target: { value: '7' } })
  fireEvent.click(screen.getByText('Import'))

  expect(onImport).toHaveBeenCalledWith(file, 7)
})

test('shows what was added and what was not', () => {
  renderDialog({
    added: 120,
    already_there: 3,
    split: ['Rent', 'Board meeting'],
    skipped: [{ title: 'Board games', day: '2026-11-24', reason: 'It was cancelled' }],
  })

  expect(screen.getByText('Added: 120')).toBeDefined()
  expect(screen.getByText(/left as they are: 3/)).toBeDefined()
  expect(screen.getByText(/separate event/).textContent).toContain('Rent, Board meeting')
  expect(screen.getByText(/Board games \(2026-11-24\)/).textContent).toContain('It was cancelled')
})

test('says nothing about skipped events when there are none', () => {
  renderDialog({ added: 0, already_there: 0, split: [], skipped: [] })

  expect(screen.getByText('Added: 0')).toBeDefined()
  expect(screen.queryByText(/Not imported/)).toBeNull()
  expect(screen.queryByText(/separate event/)).toBeNull()
})

test('shows an error', () => {
  renderDialog(null, 'This is not a calendar file')

  expect(screen.getByText('This is not a calendar file')).toBeDefined()
})
