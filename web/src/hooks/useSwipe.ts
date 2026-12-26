import { useRef, type TouchEvent } from 'react'

const MIN_DISTANCE = 60 // pixels
const MAX_TIME = 250 // ms; a finger held longer can be dragging an event (CalendarDrag)

/** A quick move of one finger to the left or right. Give the result to an element as props. */
export function useSwipe(onLeft: () => void, onRight: () => void) {
  // a ref, not state: nothing on the screen changes when the finger touches it
  const start = useRef({ x: 0, y: 0, time: 0 })

  function onTouchStart(event: TouchEvent) {
    const { clientX, clientY } = event.touches[0]
    start.current = { x: clientX, y: clientY, time: event.timeStamp }
  }

  function onTouchEnd(event: TouchEvent) {
    const { clientX, clientY } = event.changedTouches[0]
    const right = clientX - start.current.x
    const down = clientY - start.current.y
    const isQuick = event.timeStamp - start.current.time < MAX_TIME
    const isSideways = Math.abs(right) > 2 * Math.abs(down) // otherwise it's scrolling
    if (!isQuick || !isSideways || Math.abs(right) < MIN_DISTANCE) return
    if (right < 0) onLeft()
    else onRight()
  }

  return { onTouchStart, onTouchEnd }
}
