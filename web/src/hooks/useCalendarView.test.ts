import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import { startOfDay } from '../components/calendar/days'
import { useCalendarView } from './useCalendarView'

afterEach(() => {
  cleanup()
  localStorage.clear()
  sessionStorage.clear()
})

function viewAfterRefresh() {
  return renderHook(() => useCalendarView()).result.current
}

test('at the beginning it shows this week', () => {
  expect(viewAfterRefresh()).toMatchObject({ mode: 'week', day: startOfDay(new Date()) })
})

test('on a phone it starts with one day', () => {
  vi.stubGlobal('innerWidth', 390)
  expect(viewAfterRefresh().mode).toBe('day')
  vi.unstubAllGlobals()
})

test('mode and day are remembered after a refresh', () => {
  const { result } = renderHook(() => useCalendarView())
  const clockChange = new Date(2026, 9, 25) // a day with 25 hours

  act(() => result.current.changeMode('month'))
  act(() => result.current.changeDay(clockChange))

  expect(viewAfterRefresh()).toMatchObject({ mode: 'month', day: clockChange })
})

test('in a new browser tab the mode stays, but the day is today', () => {
  const { result } = renderHook(() => useCalendarView())
  act(() => result.current.changeMode('day'))
  act(() => result.current.changeDay(new Date(2030, 0, 1)))

  sessionStorage.clear() // the browser does this when the tab is closed

  expect(viewAfterRefresh()).toMatchObject({ mode: 'day', day: startOfDay(new Date()) })
})

test('broken saved text is ignored', () => {
  localStorage.setItem('orbit.calendarMode', 'year')
  sessionStorage.setItem('orbit.calendarDay', 'oops')

  expect(viewAfterRefresh()).toMatchObject({ mode: 'week', day: startOfDay(new Date()) })
})
