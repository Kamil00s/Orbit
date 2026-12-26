import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, expect, test, vi } from 'vitest'

import { Tour } from './Tour'
import { TOUR_STEPS } from './tourSteps'

beforeAll(() => {
  // jsdom has neither of these; for tests it's enough that the dialog counts as open
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  Element.prototype.scrollIntoView = vi.fn()
})

afterEach(cleanup)

test('Next leads through every bubble, the last one closes the guide', () => {
  const onClose = vi.fn()
  render(<Tour onClose={onClose} />) // none of the targets is on the page: it still works

  for (const step of TOUR_STEPS.slice(0, -1)) {
    expect(screen.getByText(step.title)).toBeDefined()
    expect(document.activeElement).toBe(screen.getByText('Next')) // so Enter is enough
    fireEvent.click(screen.getByText('Next'))
  }
  expect(onClose).not.toHaveBeenCalled()

  fireEvent.click(screen.getByText('Done'))
  expect(onClose).toHaveBeenCalledOnce()
})

test('Back returns to the previous bubble', () => {
  render(<Tour onClose={vi.fn()} />)
  expect(screen.queryByText('Back')).toBeNull() // nothing before the first one

  fireEvent.click(screen.getByText('Next'))
  fireEvent.click(screen.getByText('Back'))

  expect(screen.getByText(TOUR_STEPS[0].title)).toBeDefined()
})

test('can be left at any moment', () => {
  const onClose = vi.fn()
  render(<Tour onClose={onClose} />)

  fireEvent.click(screen.getByText('Skip'))

  expect(onClose).toHaveBeenCalledOnce()
})
