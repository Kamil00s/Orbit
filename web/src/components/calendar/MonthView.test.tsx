import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import type { Item } from '../../api/client'
import { monthDays, toDayString } from './days'
import { MonthView } from './MonthView'

afterEach(cleanup)

const NOVEMBER = new Date('2026-11-24T00:00')

function task(id: number, title: string, day: string | null): Item {
  return {
    id,
    type: 'task',
    title,
    category: null,
    due_at: day,
    completed_at: null,
    created_at: '2026-11-17T10:00:00Z',
  }
}

function renderMonth(items: Item[]) {
  const callbacks = { onSelectItem: vi.fn(), onSelectDay: vi.fn(), onOpenDay: vi.fn() }
  const days = monthDays(NOVEMBER)
  const { container } = render(
    <MonthView month={NOVEMBER} days={days} items={items} now={NOVEMBER} {...callbacks} />,
  )
  const squares = container.querySelectorAll('.month-day')
  const square = (day: string) => squares[days.findIndex((date) => toDayString(date) === day)]
  return { ...callbacks, container, squares, square }
}

test('empty month: six weeks, today marked, other months dimmed', () => {
  const { squares, square } = renderMonth([])

  expect(squares.length).toBe(42)
  expect(square('2026-11-24').className).toBe('month-day month-day--today')
  expect(square('2026-12-01').className).toBe('month-day month-day--outside')
})

test('items sit on their days; without a day nowhere', () => {
  const { square } = renderMonth([task(1, 'Pay rent', '2026-11-27'), task(2, 'Someday', null)])

  expect(square('2026-11-27').textContent).toBe('27Pay rent')
  expect(screen.queryByText('Someday')).toBeNull()
})

test('a full day shows three items and opens the rest in the day view', () => {
  const titles = ['one', 'two', 'three', 'four', 'five']
  const { onOpenDay, onSelectDay } = renderMonth(
    titles.map((title, index) => task(index, title, '2026-11-27')),
  )

  expect(screen.queryByText('four')).toBeNull()
  fireEvent.click(screen.getByText('+2 more'))

  expect(onOpenDay).toHaveBeenCalledWith(new Date('2026-11-27T00:00'))
  expect(onSelectDay).not.toHaveBeenCalled()
})

test('click on an empty place adds, on an item selects it, on a number opens the day', () => {
  const rent = task(1, 'Pay rent', '2026-11-27')
  const { square, onSelectDay, onSelectItem, onOpenDay } = renderMonth([rent])

  fireEvent.click(screen.getByText('Pay rent'))
  fireEvent.click(screen.getByLabelText('Open 2026-11-25'))
  expect(onSelectItem).toHaveBeenCalledWith(rent)
  expect(onOpenDay).toHaveBeenCalledWith(new Date('2026-11-25T00:00'))
  expect(onSelectDay).not.toHaveBeenCalled()

  fireEvent.click(square('2026-11-26'))
  expect(onSelectDay).toHaveBeenCalledWith(new Date('2026-11-26T00:00'))
})
