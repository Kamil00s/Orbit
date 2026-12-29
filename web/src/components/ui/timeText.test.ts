import { expect, test } from 'vitest'

import { readTime } from './timeText'

test.each([
  ['9', '09:00'],
  ['14', '14:00'],
  ['930', '09:30'],
  ['1430', '14:30'],
  ['9:07', '09:07'],
  [' 9.30 ', '09:30'],
  ['0:00', '00:00'],
  ['23:59', '23:59'],
])('%s is %s', (text, time) => {
  expect(readTime(text)).toBe(time)
})

test.each(['', '24', '9:60', '9:3', 'noon', '12345'])('"%s" is not an hour', (text) => {
  expect(readTime(text)).toBe('')
})
