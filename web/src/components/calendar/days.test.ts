import { expect, test } from 'vitest'

import {
  addDays,
  fromDayString,
  shortDay,
  shortWeek,
  startOfWeek,
  toDayString,
  toTimeString,
  weekDays,
  weekTitle,
} from './days'

test('tests run in Polish time', () => {
  expect(new Date('2026-11-24T12:00:00Z').getHours()).toBe(13)
})

test.each([
  ['Monday just after midnight', '2026-11-23T00:00'],
  ['Wednesday', '2026-11-25T15:00'],
  ['Sunday just before midnight', '2026-11-29T23:59'],
])('week starts on Monday: %s', (_, moment) => {
  expect(startOfWeek(new Date(moment))).toEqual(new Date('2026-11-23T00:00'))
})

test.each([
  ['clocks go forward', '2026-03-23', '2026-03-30'],
  ['clocks go back', '2026-10-19', '2026-10-26'],
])('a week with a clock change still has 7 days at midnight: %s', (_, monday, nextMonday) => {
  const start = new Date(`${monday}T00:00`)

  expect(weekDays(start).every((day) => day.getHours() === 0)).toBe(true)
  expect(toDayString(addDays(start, 7))).toBe(nextMonday)
})

test('day text is local, also when UTC still has the day before', () => {
  const justAfterMidnight = new Date('2026-11-23T23:30:00Z') // 00:30 in Poland

  expect(toDayString(justAfterMidnight)).toBe('2026-11-24')
  expect(toTimeString(justAfterMidnight)).toBe('00:30')
})

test('title names both months when the week covers two', () => {
  expect(weekTitle(new Date('2026-11-23T00:00'))).toBe('November 2026')
  expect(weekTitle(new Date('2026-11-30T00:00'))).toBe('November – December 2026')
})

test('day text becomes local midnight and back', () => {
  const day = fromDayString('2026-11-27')

  expect(day.getHours()).toBe(0)
  expect(toDayString(day)).toBe('2026-11-27')
  expect(shortDay(day)).toMatch(/^Fri,? 27 Nov$/) // the comma depends on the browser version
})

test('short name of a week, also between two months', () => {
  expect(shortWeek(new Date('2026-11-23T00:00'))).toBe('23–29 Nov')
  expect(shortWeek(new Date('2026-11-30T00:00'))).toBe('30 Nov – 6 Dec')
})
