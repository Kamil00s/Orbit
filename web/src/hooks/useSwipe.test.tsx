import { cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import { useSwipe } from './useSwipe'

afterEach(cleanup)

function swipe(right: number, down: number, time: number) {
  const onLeft = vi.fn()
  const onRight = vi.fn()
  function Area() {
    return <div {...useSwipe(onLeft, onRight)}>area</div>
  }
  render(<Area />)
  const area = screen.getByText('area')

  const touch = createEvent.touchStart(area, { touches: [{ clientX: 200, clientY: 200 }] })
  const lift = createEvent.touchEnd(area, {
    changedTouches: [{ clientX: 200 + right, clientY: 200 + down }],
  })
  Object.defineProperty(touch, 'timeStamp', { value: 1000 })
  Object.defineProperty(lift, 'timeStamp', { value: 1000 + time })
  fireEvent(area, touch)
  fireEvent(area, lift)
  return { left: onLeft.mock.calls.length, right: onRight.mock.calls.length }
}

test('a quick move to the side', () => {
  expect(swipe(-100, 10, 150)).toEqual({ left: 1, right: 0 })
  cleanup()
  expect(swipe(100, 10, 150)).toEqual({ left: 0, right: 1 })
})

test.each([
  ['a tap', 0, 0, 80],
  ['scrolling', 70, 200, 150],
  ['dragging an event', 100, 0, 600],
])('%s is not a swipe', (_name, right, down, time) => {
  expect(swipe(right, down, time)).toEqual({ left: 0, right: 0 })
})
