import { cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import { useTouchpadSwipe } from './useTouchpadSwipe'

afterEach(cleanup)

type Move = { x: number; y?: number; time: number }

/** Sends the movements to a page with the hook and counts what it did. */
function move(moves: Move[], page = <p>area</p>) {
  const onLeft = vi.fn()
  const onRight = vi.fn()
  function Area() {
    return <div {...useTouchpadSwipe(onLeft, onRight)}>{page}</div>
  }
  render(<Area />)
  const area = screen.getByText('area')
  for (const { x, y = 0, time } of moves) {
    const wheel = createEvent.wheel(area, { deltaX: x, deltaY: y })
    Object.defineProperty(wheel, 'timeStamp', { value: time })
    fireEvent(area, wheel)
  }
  return { left: onLeft.mock.calls.length, right: onRight.mock.calls.length }
}

/** Twenty small movements one after another, like from a real touchpad. */
function longMove(x: number, start: number): Move[] {
  return Array.from({ length: 20 }, (_, index) => ({ x, time: start + index * 16 }))
}

test('one long gesture works once, in its direction', () => {
  expect(move(longMove(30, 1000))).toEqual({ left: 1, right: 0 })
  cleanup()
  expect(move(longMove(-30, 1000))).toEqual({ left: 0, right: 1 })
})

test('after a pause the next gesture works too', () => {
  expect(move([...longMove(30, 1000), ...longMove(30, 2000)])).toEqual({ left: 2, right: 0 })
})

test('scrolling down and a tiny movement do nothing', () => {
  expect(move([{ x: 20, y: 300, time: 1000 }])).toEqual({ left: 0, right: 0 })
  cleanup()
  expect(move([{ x: 20, time: 1000 }])).toEqual({ left: 0, right: 0 })
})

test('nothing happens under an open window', () => {
  expect(move(longMove(30, 1000), <dialog open>area</dialog>)).toEqual({ left: 0, right: 0 })
})
