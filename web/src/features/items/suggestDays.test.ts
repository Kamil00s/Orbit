import { expect, test } from 'vitest'

import { suggestDays } from './suggestDays'

const labels = (now: string) => suggestDays(new Date(now)).map(({ label, day }) => `${label} ${day}`)

test('in the middle of the week', () => {
  expect(labels('2026-11-24T23:59')).toEqual([
    'Today 2026-11-24',
    'Tomorrow 2026-11-25',
    'Weekend 2026-11-28',
    'Next week 2026-11-30',
  ])
})

test('the same day is never suggested twice', () => {
  const friday = labels('2026-11-27T10:00')
  expect(friday).toEqual(['Today 2026-11-27', 'Tomorrow 2026-11-28', 'Next week 2026-11-30'])
})

test('on Sunday the weekend means the next one, also when the clocks change', () => {
  expect(labels('2026-10-25T00:30')).toEqual([
    'Today 2026-10-25',
    'Tomorrow 2026-10-26', // which is also the next Monday
    'Weekend 2026-10-31',
  ])
})
