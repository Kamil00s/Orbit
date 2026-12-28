import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { afterEach, expect, test, vi } from 'vitest'

import { QuickAddBar } from './QuickAddBar'

afterEach(cleanup)

function renderBar(text: string) {
  const onSubmit = vi.fn()
  render(
    <QuickAddBar
      inputRef={createRef<HTMLInputElement>()}
      placeholder=""
      text={text}
      onChangeText={vi.fn()}
      onSubmit={onSubmit}
      hint={null}
      onShow={null}
      errorMessage={null}
      isSaving={false}
    />,
  )
  return onSubmit
}

test('the Add button sends the sentence, and is there only when something is typed', () => {
  const onSubmit = renderBar('zakupy jutro')
  fireEvent.click(screen.getByText('Add'))
  expect(onSubmit).toHaveBeenCalledOnce()
  cleanup()

  renderBar('  ')
  expect(screen.queryByText('Add')).toBeNull()
})
