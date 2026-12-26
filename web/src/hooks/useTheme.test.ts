import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'

import { useTheme } from './useTheme'

afterEach(() => {
  cleanup()
  localStorage.clear()
  delete document.documentElement.dataset.theme
})

test('dark is the default', () => {
  expect(renderHook(() => useTheme()).result.current.theme).toBe('dark')
})

test('switching changes the page and is remembered; the second time goes back', () => {
  const { result } = renderHook(() => useTheme())

  act(() => result.current.toggleTheme())
  expect(result.current.theme).toBe('light')
  expect(document.documentElement.dataset.theme).toBe('light')
  expect(localStorage.getItem('orbit.theme')).toBe('light')

  act(() => result.current.toggleTheme())
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(localStorage.getItem('orbit.theme')).toBe('dark')
})

test('starts from what index.html has already set', () => {
  document.documentElement.dataset.theme = 'light'

  expect(renderHook(() => useTheme()).result.current.theme).toBe('light')
})
