import { useRef, type WheelEvent } from 'react'

const MIN_DISTANCE = 60 // pixels
const PAUSE = 150 // ms without any movement: the gesture is over

/** Two fingers moved sideways on a touchpad. The browser reports it as many small "wheel" events,
 * and a Mac sends more of them after the fingers are lifted. That's why we add them up, and one
 * gesture works only once: the next one can start after a short pause. */
export function useTouchpadSwipe(onLeft: () => void, onRight: () => void) {
  // a ref, not state: nothing on the screen changes while the fingers move
  const gesture = useRef({ distance: 0, isDone: false, lastTime: 0 })

  function onWheel(event: WheelEvent) {
    if (document.querySelector('dialog[open]') !== null) return // a window covers the calendar
    if (event.timeStamp - gesture.current.lastTime > PAUSE) {
      gesture.current = { distance: 0, isDone: false, lastTime: 0 }
    }
    gesture.current.lastTime = event.timeStamp

    const isSideways = Math.abs(event.deltaX) > Math.abs(event.deltaY) // otherwise it's scrolling
    if (!isSideways || gesture.current.isDone) return
    gesture.current.distance += event.deltaX
    if (Math.abs(gesture.current.distance) < MIN_DISTANCE) return
    gesture.current.isDone = true
    // the fingers go left = the page would scroll to the right = a positive number
    if (gesture.current.distance > 0) onLeft()
    else onRight()
  }

  return { onWheel }
}
