import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import { dayTitle } from './days'
import { MiniCalendar } from './MiniCalendar'

afterEach(cleanup)

const NOW = new Date('2026-10-20T12:00')

test('nothing chosen: shows this month, and a click gives the day', () => {
  const onChoose = vi.fn()
  render(<MiniCalendar value="" now={NOW} onChoose={onChoose} />)

  expect(screen.getByText('October 2026')).toBeDefined()
  // the clocks change on this day, it has 25 hours
  fireEvent.click(screen.getByLabelText(dayTitle(new Date(2026, 9, 25))))
  expect(onChoose).toHaveBeenCalledWith('2026-10-25')
})

test('turning pages goes through the new year and chooses nothing', () => {
  const onChoose = vi.fn()
  render(<MiniCalendar value="2026-12-31" now={NOW} onChoose={onChoose} />)

  fireEvent.click(screen.getByLabelText('Next month'))
  expect(screen.getByText('January 2027')).toBeDefined()
  expect(onChoose).not.toHaveBeenCalled()
})

test('days before the earliest one are disabled', () => {
  render(<MiniCalendar value="" min="2026-10-15" now={NOW} onChoose={vi.fn()} />)

  const isDisabled = (day: Date) =>
    screen.getByLabelText<HTMLButtonElement>(dayTitle(day)).disabled
  expect(isDisabled(new Date(2026, 9, 14))).toBe(true)
  expect(isDisabled(new Date(2026, 9, 15))).toBe(false)
})
