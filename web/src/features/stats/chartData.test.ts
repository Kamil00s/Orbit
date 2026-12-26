import { expect, test } from 'vitest'

import { toDayString } from '../../components/calendar/days'
import { describeDay, monthLabel, weekBars, yearDays } from './chartData'

const WEEKS = [
  { first_day: '2026-10-19', days: [0, 0, 0, 0, 0, 0, 1] }, // the clock changes on this Sunday
  { first_day: '2026-10-26', days: [1, 0, 1, 0, 2, 0, 0] },
  { first_day: '2026-11-02', days: [1, 0, 1, 0, 0, 0, 0] },
]

test('bars: only the last weeks, the best one is the tallest', () => {
  expect(weekBars(WEEKS, 2)).toEqual([
    { firstDay: '2026-10-26', count: 4, height: 100 },
    { firstDay: '2026-11-02', count: 2, height: 50 },
  ])
})

test('bars: only empty weeks have no height', () => {
  const empty = [{ first_day: '2026-11-02', days: [0, 0, 0, 0, 0, 0, 0] }]
  expect(weekBars(empty, 12)[0].height).toBe(0)
})

test('year: every day once, also around the clock change, up to today', () => {
  const days = yearDays(WEEKS, new Date(2026, 10, 4, 0, 0)) // Wednesday, midnight

  expect(days).toHaveLength(7 + 7 + 3)
  expect(new Set(days.map(({ day }) => toDayString(day))).size).toBe(17)
  expect(toDayString(days[6].day)).toBe('2026-10-25')
  expect(days[6].count).toBe(1)
  expect(toDayString(days[16].day)).toBe('2026-11-04')
})

test('month name stands only above its first week', () => {
  expect([0, 1, 2].map((index) => monthLabel(WEEKS, index))).toEqual([null, null, 'Nov'])
})

test('a day in words', () => {
  const day = new Date(2026, 10, 27)
  expect([0, 1, 2].map((count) => describeDay({ day, count }).split(': ')[1])).toEqual([
    'nothing',
    'once',
    '2 times',
  ])
})
