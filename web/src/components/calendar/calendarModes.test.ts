import { expect, test } from 'vitest'

import { CALENDAR_MODES } from './calendarModes'
import { toDayString } from './days'

const { day, week, month } = CALENDAR_MODES
const TUESDAY = new Date('2026-11-24T00:00')

/** First day, last day and number of days on the screen. */
function range(days: Date[]): [string, string, number] {
  return [toDayString(days[0]), toDayString(days[days.length - 1]), days.length]
}

test('each view shows its days', () => {
  expect(range(day.days(TUESDAY))).toEqual(['2026-11-24', '2026-11-24', 1])
  expect(range(week.days(TUESDAY))).toEqual(['2026-11-23', '2026-11-29', 7])
  expect(range(month.days(TUESDAY))).toEqual(['2026-10-26', '2026-12-06', 42])
})

test('month takes as many weeks as it needs: four, five or six', () => {
  expect(range(month.days(new Date('2027-02-10T00:00')))).toEqual(['2027-02-01', '2027-02-28', 28])
  expect(range(month.days(new Date('2026-10-10T00:00')))).toEqual(['2026-09-28', '2026-11-01', 35])
  // 1 August 2026 is a Saturday and the month has 31 days
  expect(range(month.days(new Date('2026-08-15T00:00')))).toEqual(['2026-07-27', '2026-09-06', 42])
})

test.each(['2026-03-15', '2026-10-15'])('month with a clock change has no lost day: %s', (text) => {
  const days = month.days(new Date(`${text}T00:00`))

  expect(days.every((date) => date.getHours() === 0)).toBe(true)
  expect(new Set(days.map(toDayString)).size).toBe(days.length) // none twice
  expect(days.length % 7).toBe(0)
})

test('arrows move by a day, a week and a month', () => {
  expect(toDayString(day.move(TUESDAY, 1))).toBe('2026-11-25')
  expect(toDayString(week.move(TUESDAY, -1))).toBe('2026-11-17')
  expect(toDayString(month.move(TUESDAY, 2))).toBe('2027-01-01') // also over New Year
})

test('moving from 31 January does not skip February', () => {
  expect(toDayString(month.move(new Date('2026-01-31T00:00'), 1))).toBe('2026-02-01')
})

test('titles', () => {
  expect(day.title(TUESDAY)).toMatch(/^Tuesday,? 24 November 2026$/) // comma: browser version
  expect(week.title(new Date('2026-12-03T00:00'))).toBe('November – December 2026')
  expect(month.title(TUESDAY)).toBe('November 2026')
})
