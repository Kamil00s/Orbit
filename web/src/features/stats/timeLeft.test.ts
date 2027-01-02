import { expect, test } from 'vitest'

import type { DayItem, TimedItem } from '../../api/client'
import { canCountDownTo, timeLeft } from './timeLeft'

const NOW = new Date('2026-03-27T12:00') // Friday; the clock changes on Sunday
const BASE = {
  id: 1,
  title: 'x',
  category: null,
  notes: null,
  in_countdown: true,
  steps: [],
  created_at: '2026-01-01T10:00:00Z',
}

function event(start: string, fields: Partial<TimedItem> = {}): TimedItem {
  return {
    ...BASE,
    type: 'event',
    starts_at: new Date(start).toISOString(),
    ends_at: null,
    all_day: false,
    location: null,
    repeat: null,
    occurrence_day: null,
    guests: [],
    invited_by: null,
    ...fields,
  }
}

function task(dueAt: string | null, completedAt: string | null = null): DayItem {
  return { ...BASE, type: 'task', due_at: dueAt, completed_at: completedAt, parent: null }
}

const text = (item: TimedItem | DayItem) => {
  const { value, unit, rest } = timeLeft(item, NOW)
  return [value, unit, rest].filter((part) => part !== '').join(' ')
}

test('an event with an hour is counted to the minute', () => {
  expect(text(event('2026-03-27T17:20'))).toBe('5 h 20 min')
  expect(text(event('2026-03-28T11:59'))).toBe('23 h 59 min')
  expect(text(event('2026-03-28T12:30'))).toBe('1 day 0 h 30 min')
  expect(text(event('2026-03-28T00:00'))).toBe('12 h 0 min')
})

test('one that has just started shows zero, not a negative time', () => {
  expect(text(event('2026-03-27T11:59'))).toBe('0 h 0 min')
})

test('days stay whole across the clock change', () => {
  expect(text(event('2026-03-30T12:00'))).toBe('3 days 0 h 0 min')
  expect(text(event('2026-03-30T11:00'))).toBe('2 days 23 h 0 min')
})

test('all-day events and tasks are counted in days', () => {
  expect(text(event('2026-03-27T00:00', { all_day: true }))).toBe('Today')
  expect(text(event('2026-03-25T00:00', { all_day: true }))).toBe('Today') // a trip that lasts
  expect(text(task('2026-03-28'))).toBe('Tomorrow')
  expect(text(task('2026-03-30'))).toBe('3 days')
})

test('only my own things that are still ahead can be chosen', () => {
  const anna = { id: 2, username: 'anna' }

  expect(canCountDownTo(event('2026-03-27T18:00'), NOW)).toBe(true)
  expect(canCountDownTo(event('2026-03-27T11:00'), NOW)).toBe(false)
  expect(canCountDownTo(event('2026-03-27T18:00', { invited_by: anna }), NOW)).toBe(false)
  expect(canCountDownTo(task('2026-03-27'), NOW)).toBe(true)
  expect(canCountDownTo(task('2026-03-26'), NOW)).toBe(false)
  expect(canCountDownTo(task(null), NOW)).toBe(false)
  expect(canCountDownTo(task('2026-03-28', '2026-03-27T08:00:00Z'), NOW)).toBe(false)
})
