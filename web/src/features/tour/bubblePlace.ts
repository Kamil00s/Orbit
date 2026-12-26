import type { CSSProperties } from 'react'

export type Box = { top: number; bottom: number; left: number; right: number }
type Size = { width: number; height: number }

const GAP = 12 // pixels between the bubble and what it points at
export const BUBBLE_WIDTH = 320
const BUBBLE_HEIGHT = 260 // a bit more than the longest text needs

/** Where to draw the bubble: below its target, else above it, else in the middle of it. */
export function bubblePlace(target: Box | null, screen: Size): CSSProperties {
  const middle = target ?? { top: 0, bottom: screen.height, left: 0, right: screen.width }
  const lastLeft = screen.width - BUBBLE_WIDTH - GAP // further right it would leave the screen

  if (target !== null) {
    const left = Math.max(GAP, Math.min(target.left, lastLeft))
    if (target.bottom + GAP + BUBBLE_HEIGHT <= screen.height) {
      return { left, top: target.bottom + GAP }
    }
    if (target.top - GAP - BUBBLE_HEIGHT >= 0) {
      return { left, bottom: screen.height - target.top + GAP } // distance from the bottom edge
    }
  }
  return {
    left: Math.max(GAP, (middle.left + middle.right - BUBBLE_WIDTH) / 2),
    top: Math.max(GAP, (middle.top + middle.bottom - BUBBLE_HEIGHT) / 2),
  }
}
