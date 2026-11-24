import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'

import { useVisibleCalendars } from './useVisibleCalendars'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

/** renderHook runs a hook without a component; act waits until React updates its state. */
function visibleAfterRefresh() {
  return renderHook(() => useVisibleCalendars()).result.current.visible
}

test('at the beginning only my calendar is visible', () => {
  expect(visibleAfterRefresh()).toEqual({ mine: true, ownerIds: [] })
})

test('choices are remembered after a refresh', () => {
  const { result } = renderHook(() => useVisibleCalendars())

  act(() => result.current.showPerson(2))
  act(() => result.current.showPerson(3))
  act(() => result.current.showPerson(3)) // twice changes nothing
  act(() => result.current.hidePerson(2))
  act(() => result.current.toggleMine())

  expect(visibleAfterRefresh()).toEqual({ mine: false, ownerIds: [3] })
})

test('broken saved text is ignored', () => {
  localStorage.setItem('orbit.visibleCalendars', '{oops')

  expect(visibleAfterRefresh()).toEqual({ mine: true, ownerIds: [] })
})
