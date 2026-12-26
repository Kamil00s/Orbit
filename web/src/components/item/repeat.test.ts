import { expect, test } from 'vitest'

import { moveWeekday, repeatText } from './repeat'

const WEDNESDAY = new Date('2026-11-25T10:00')
const THURSDAY = new Date('2026-11-26T10:00')

test('moving an event moves only its weekday', () => {
  expect(moveWeekday([0, 2, 4], WEDNESDAY, THURSDAY)).toEqual([0, 3, 4])
  expect(moveWeekday([2], WEDNESDAY, WEDNESDAY)).toEqual([2])
  expect(moveWeekday([], WEDNESDAY, THURSDAY)).toEqual([])
})

test('repeat as text', () => {
  expect(repeatText({ frequency: 'daily' })).toBe('every day')
  expect(repeatText({ frequency: 'weekly', interval: 2, weekdays: [0, 2] })).toBe(
    'every 2 weeks on Mon, Wed',
  )
  expect(repeatText({ frequency: 'monthly', until: '2027-01-31' })).toMatch(
    /^every month until Sun,? 31 Jan$/,
  )
})
