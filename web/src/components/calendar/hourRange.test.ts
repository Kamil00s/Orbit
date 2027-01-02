import { expect, test } from 'vitest'

import type { TimedItem } from '../../api/client'
import { blocksForDay } from './dayLayout'
import { cutBlocks, firstMinuteToSee, hoursIn, isInRange, topInRange, visibleHours } from './hourRange'

const TUESDAY = new Date('2026-11-24T00:00')
const WEDNESDAY = new Date('2026-11-25T00:00')
const DAYTIME = { first: 7, last: 23 }

/** Event from local times, like '2026-11-24T10:00'. */
function event(start: string, end: string | null = null): TimedItem {
  return {
    id: 1,
    type: 'event',
    title: 'x',
    category: null,
    guests: [],
    invited_by: null,
    repeat: null,
    occurrence_day: null,
    all_day: false,
    location: null,
    starts_at: new Date(start).toISOString(),
    ends_at: end === null ? null : new Date(end).toISOString(),
    notes: null,
    in_countdown: false,
    steps: [],
    created_at: '2026-11-17T10:00:00Z',
  }
}

test('empty calendar and daytime events: no night', () => {
  expect(visibleHours([], [TUESDAY])).toEqual(DAYTIME)
  expect(visibleHours([event('2026-11-24T08:00')], [TUESDAY])).toEqual(DAYTIME)
})

test('event that begins or ends outside makes the view longer, to full hours', () => {
  expect(visibleHours([event('2026-11-24T05:30')], [TUESDAY])).toEqual({ first: 5, last: 23 })
  const late = event('2026-11-24T22:00', '2026-11-24T23:15')
  expect(visibleHours([late], [TUESDAY])).toEqual({ first: 7, last: 24 })
})

test('event over midnight does not bring the whole night with it', () => {
  const party = event('2026-11-24T22:00', '2026-11-25T02:00')

  expect(visibleHours([party], [TUESDAY, WEDNESDAY])).toEqual({ first: 7, last: 24 })
})

test('event from another week changes nothing', () => {
  expect(visibleHours([event('2026-11-10T03:00')], [TUESDAY])).toEqual(DAYTIME)
})

test.each(['2026-03-29', '2026-10-25'])('day of the clock change: %s', (day) => {
  const early = event(`${day}T05:00`, `${day}T06:00`)

  expect(visibleHours([early], [new Date(`${day}T00:00`)])).toEqual({ first: 5, last: 23 })
})

test('blocks are cut to the visible hours', () => {
  const night = [event('2026-11-24T22:00', '2026-11-25T02:00')]
  const shift = [event('2026-11-24T22:00', '2026-11-25T09:00')]

  expect(cutBlocks(blocksForDay(night, WEDNESDAY), DAYTIME)).toEqual([]) // only at night
  const [morning] = cutBlocks(blocksForDay(shift, WEDNESDAY), DAYTIME)
  expect([morning.start, morning.end]).toEqual([7 * 60, 9 * 60])
})

test('places in the column are counted from its first hour', () => {
  expect(topInRange(7 * 60, DAYTIME)).toBe('0%')
  expect(topInRange(15 * 60, DAYTIME)).toBe('50%')
  expect(hoursIn({ first: 21, last: 24 })).toEqual([21, 22, 23])
})

test('the line "now" is not drawn at night', () => {
  expect(isInRange(7 * 60, DAYTIME)).toBe(true)
  expect(isInRange(6 * 60 + 59, DAYTIME)).toBe(false)
  expect(isInRange(23 * 60, DAYTIME)).toBe(false)
})

test('scrolls to an hour before now, or before the first event of another day', () => {
  const now = new Date('2026-11-24T15:20')
  const items = [event('2026-11-25T18:00'), event('2026-11-25T12:30')]

  expect(firstMinuteToSee(items, [TUESDAY], now)).toBe(14 * 60 + 20)
  expect(firstMinuteToSee(items, [WEDNESDAY], now)).toBe(11 * 60 + 30)
  expect(firstMinuteToSee([], [WEDNESDAY], now)).toBe(8 * 60)
})
