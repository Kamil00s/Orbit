import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, expect, test, vi } from 'vitest'

import type { Item, TimedItem } from '../../api/client'
import { CALENDAR_MODES, type CalendarMode } from './calendarModes'
import { CalendarView } from './CalendarView'

beforeAll(() => {
  // jsdom doesn't have it; the month uses it to measure its height
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
})

afterEach(cleanup)

const TUESDAY = new Date('2026-11-24T00:00')
const BASE = { category: null, notes: null, in_countdown: false, steps: [], created_at: '2026-11-17T10:00:00Z' }
const LECTURE: TimedItem = {
  ...BASE,
  id: 1,
  type: 'event',
  title: 'Lecture',
  starts_at: '2026-11-24T09:00:00Z',
  ends_at: null,
  guests: [],
  invited_by: null,
  repeat: null,
  occurrence_day: null,
  all_day: false,
  location: null,
}
const TASK: Item = {
  ...BASE,
  id: 2,
  type: 'task',
  title: 'Student card',
  due_at: '2026-11-27',
  completed_at: null,
  parent: null,
}

function renderView(mode: CalendarMode, isPhone: boolean, items: Item[] = []) {
  const callbacks = {
    onSelectItem: vi.fn(),
    onToggleItem: vi.fn(),
    onSelectTime: vi.fn(),
    onSelectDay: vi.fn(),
    onOpenDay: vi.fn(),
  }
  const { container } = render(
    <CalendarView
      mode={mode}
      isPhone={isPhone}
      day={TUESDAY}
      days={CALENDAR_MODES[mode].days(TUESDAY)}
      items={items}
      now={new Date('2026-11-24T12:00')}
      {...callbacks}
    />,
  )
  return { ...callbacks, container }
}

test('the week is a list on a phone and columns on a computer', () => {
  expect(renderView('week', true).container.querySelectorAll('.week-list__day').length).toBe(7)
  cleanup()
  expect(renderView('week', false).container.querySelectorAll('.day-column').length).toBe(7)
})

test('week list: everything is under its day, a click opens it', () => {
  const { container, onSelectItem, onSelectDay } = renderView('week', true, [LECTURE, TASK])
  const days = container.querySelectorAll('.week-list__day')

  expect(days[1].textContent).toBe('Tue24Lecture10:00')
  expect(days[4].textContent).toBe('Fri27Student card')
  fireEvent.click(screen.getByText('Lecture'))
  expect(onSelectItem).toHaveBeenCalledWith(LECTURE)
  expect(onSelectDay).not.toHaveBeenCalled() // not a click on an empty place
})

test('week list: an empty place adds something, the date opens the day', () => {
  const { container, onSelectDay, onOpenDay } = renderView('week', true)

  fireEvent.click(container.querySelectorAll('.week-list__day')[4])
  expect(onSelectDay).toHaveBeenCalledExactlyOnceWith(new Date('2026-11-27T00:00'))
  fireEvent.click(screen.getByLabelText('Open 2026-11-24'))
  expect(onOpenDay).toHaveBeenCalledWith(TUESDAY)
  expect(onSelectDay).toHaveBeenCalledOnce()
})

test('the day view on a phone has a row of days to jump to', () => {
  const { onOpenDay } = renderView('day', true)

  expect(screen.getByLabelText('Show 2026-11-24').getAttribute('aria-current')).toBe('date')
  fireEvent.click(screen.getByLabelText('Show 2026-11-29'))
  expect(onOpenDay).toHaveBeenCalledWith(new Date('2026-11-29T00:00'))
  cleanup()

  renderView('day', false)
  expect(screen.queryByLabelText('Show 2026-11-24')).toBeNull()
})

test('a tap on a square of the month opens the day on a phone, adds on a computer', () => {
  const onPhone = renderView('month', true)
  fireEvent.click(onPhone.container.querySelectorAll('.month-day')[2])
  expect(onPhone.onOpenDay).toHaveBeenCalledOnce()
  cleanup()

  const onComputer = renderView('month', false)
  fireEvent.click(onComputer.container.querySelectorAll('.month-day')[2])
  expect(onComputer.onSelectDay).toHaveBeenCalledOnce()
})
