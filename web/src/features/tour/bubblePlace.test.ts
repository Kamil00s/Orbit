import { expect, test } from 'vitest'

import { bubblePlace } from './bubblePlace'

const SCREEN = { width: 1200, height: 800 }

test('below the target when there is room', () => {
  const target = { top: 10, bottom: 50, left: 300, right: 900 }
  expect(bubblePlace(target, SCREEN)).toEqual({ left: 300, top: 62 })
})

test('above the target when it is at the bottom of the screen', () => {
  const target = { top: 700, bottom: 780, left: 0, right: 200 }
  expect(bubblePlace(target, SCREEN)).toEqual({ left: 12, bottom: 112 })
})

test('in the middle of a target that fills the screen', () => {
  const target = { top: 100, bottom: 790, left: 220, right: 1180 }
  expect(bubblePlace(target, SCREEN)).toEqual({ left: 540, top: 315 })
})

test('never past the right edge', () => {
  const target = { top: 10, bottom: 50, left: 1100, right: 1190 }
  expect(bubblePlace(target, SCREEN)).toEqual({ left: 868, top: 62 })
})

test('without a target: in the middle of the screen', () => {
  expect(bubblePlace(null, SCREEN)).toEqual({ left: 440, top: 270 })
})
