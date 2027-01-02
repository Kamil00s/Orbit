import { expect, test } from 'vitest'

import type { Guest, Item } from '../../api/client'
import {
  copyOf,
  buildItem,
  EMPTY_FORM,
  formForDay,
  formForItem,
  formForPlanning,
  formForTime,
  formWeekdays,
  withDay,
  withType,
  type ItemForm,
} from './itemForm'

const EVENT_FORM = { ...formForTime(new Date('2026-11-24T10:00')), title: ' Lecture ' }

test('title alone makes a task without a date', () => {
  expect(buildItem({ ...EMPTY_FORM, title: 'x' })).toEqual({
    type: 'task',
    title: 'x',
    category_id: null,
    notes: null,
    due_at: null,
  })
})

test('clicked day becomes the due day', () => {
  const form = { ...formForDay(new Date('2026-11-24T00:00')), title: 'x' }

  expect(buildItem(form)).toEqual({
    type: 'task',
    title: 'x',
    category_id: null,
    notes: null,
    due_at: '2026-11-24',
  })
})

test('clicked hour becomes the start in UTC; the end stays empty', () => {
  expect(buildItem(EVENT_FORM)).toEqual({
    type: 'event',
    title: 'Lecture',
    category_id: null,
    notes: null,
    starts_at: '2026-11-24T09:00:00.000Z',
    ends_at: null,
    all_day: false,
    location: null,
    repeat: null,
    guest_ids: [],
  })
})

test('end before start means the next day', () => {
  const item = buildItem({ ...EVENT_FORM, startTime: '22:00', endTime: '01:00' })

  expect(item).toMatchObject({
    starts_at: '2026-11-24T21:00:00.000Z',
    ends_at: '2026-11-25T00:00:00.000Z',
  })
})

test('the same hour is another moment in summer and in winter', () => {
  const summer = buildItem({ ...EVENT_FORM, day: '2026-07-01' })

  expect(summer).toMatchObject({ starts_at: '2026-07-01T08:00:00.000Z' })
})

test('hours typed before changing the type to a task are not sent', () => {
  expect(buildItem({ ...EVENT_FORM, type: 'task' })).toEqual({
    type: 'task',
    title: 'Lecture',
    category_id: null,
    notes: null,
    due_at: '2026-11-24',
  })
})

// Opening an item and saving it without changes must send back exactly what it had
const BASE = { id: 1, title: 'x', category: null, notes: null, in_countdown: false, steps: [], created_at: '2026-11-17T10:00:00Z' }
const UNIVERSITY = { id: 7, name: 'University', color: 'blue', in_countdown: false }
const DAY = { ...BASE, completed_at: null, parent: null }
const EVENT = {
  ...BASE,
  type: 'event' as const,
  guests: [],
  invited_by: null,
  repeat: null,
  occurrence_day: null,
  all_day: false,
  location: null,
}

test.each<[string, Item]>([
  ['no date', { ...DAY, type: 'task', due_at: null }],
  ['a day', { ...DAY, type: 'task', due_at: '2026-11-24' }],
  ['a category', { ...DAY, type: 'task', due_at: null, category: UNIVERSITY }],
  ['no end', { ...EVENT, starts_at: '2026-11-24T09:00:00.000Z', ends_at: null }],
  [
    'over midnight',
    {
      ...EVENT,
      starts_at: '2026-11-24T21:00:00.000Z',
      ends_at: '2026-11-25T00:00:00.000Z',
    },
  ],
  [
    'several days',
    { ...EVENT, starts_at: '2026-11-24T17:00:00.000Z', ends_at: '2026-11-26T11:00:00.000Z' },
  ],
  [
    'several days, until midnight',
    { ...EVENT, starts_at: '2026-11-24T17:00:00.000Z', ends_at: '2026-11-26T23:00:00.000Z' },
  ],
  [
    'several whole days, over the clock change',
    {
      ...EVENT,
      starts_at: '2026-10-23T22:00:00.000Z',
      ends_at: '2026-10-26T23:00:00.000Z',
      all_day: true,
    },
  ],
  [
    'over the clock change',
    {
      ...EVENT,
      starts_at: '2026-03-28T22:00:00.000Z',
      ends_at: '2026-03-29T02:00:00.000Z',
    },
  ],
])('editing without changes keeps the item: %s', (_, item) => {
  const { category_id, ...fields } = buildItem(formForItem(item))

  expect({ ...item, guest_ids: [] }).toMatchObject(fields) // guests: see the test below
  expect(category_id).toBe(item.category?.id ?? null)
})

// --- repeating (24 November 2026 is a Tuesday, number 1) ---

const WEEKLY_FORM: ItemForm = { ...EVENT_FORM, frequency: 'weekly' }

test('weekly always includes the weekday of the event itself', () => {
  expect(buildItem(WEEKLY_FORM)).toMatchObject({
    repeat: { frequency: 'weekly', interval: 1, weekdays: [1], until: null },
  })
  expect(buildItem({ ...WEEKLY_FORM, weekdays: [4, 1, 0] })).toMatchObject({
    repeat: { weekdays: [0, 1, 4] },
  })
})

test('weekdays chosen before changing to monthly are not sent', () => {
  const form: ItemForm = { ...WEEKLY_FORM, weekdays: [4], frequency: 'monthly', until: '2027-01-31' }

  expect(buildItem(form)).toMatchObject({
    repeat: { frequency: 'monthly', interval: 1, weekdays: [], until: '2027-01-31' },
  })
})

test('changing the day moves the weekday', () => {
  const thursday = withDay({ ...WEEKLY_FORM, weekdays: [1, 4] }, '2026-11-26')

  expect(thursday).toMatchObject({ day: '2026-11-26', weekdays: [3, 4] })
})

test('clearing the day does not break the form', () => {
  const empty = withDay(WEEKLY_FORM, '')

  expect(formWeekdays(empty)).toEqual([])
  expect(withDay(empty, '2026-11-26').day).toBe('2026-11-26')
})

test('editing an occurrence without changes keeps how it repeats', () => {
  const repeat = { frequency: 'weekly' as const, interval: 2, weekdays: [1, 3], until: '2027-01-31' }
  const item: Item = {
    ...EVENT,
    starts_at: '2026-11-24T09:00:00.000Z',
    ends_at: null,
    repeat,
    occurrence_day: '2026-11-24',
  }

  expect(buildItem(formForItem(item))).toMatchObject({ repeat })
})

test('a copy has the exact times, also when the event takes several days', () => {
  const trip: Item = {
    ...EVENT,
    category: UNIVERSITY,
    starts_at: '2026-10-23T08:00:30Z', // over the clock change on the 25th
    ends_at: '2026-10-27T18:00:00Z',
  }

  expect(copyOf(trip)).toMatchObject({
    type: 'event',
    title: trip.title,
    category_id: 7,
    starts_at: trip.starts_at,
    ends_at: trip.ends_at,
  })
})

test('a copy of a task without a day', () => {
  expect(copyOf({ ...DAY, type: 'task', due_at: null })).toEqual({
    type: 'task',
    title: 'x',
    category_id: null,
    notes: null,
    due_at: null,
    parent_id: null,
  })
})

test('editing without changes keeps the guests, also the ones who declined', () => {
  const guests: Guest[] = [
    { user: { id: 2, username: 'anna' }, status: 'accepted' },
    { user: { id: 3, username: 'ola' }, status: 'declined' },
  ]
  const item: Item = { ...EVENT, starts_at: '2026-11-24T09:00:00.000Z', ends_at: null, guests }

  expect(buildItem(formForItem(item))).toMatchObject({ guest_ids: [2, 3] })
})

test('all day: starts at local midnight, and hours typed before are not sent', () => {
  const form = { ...EVENT_FORM, allDay: true, endTime: '12:00' }

  expect(buildItem(form)).toMatchObject({
    starts_at: '2026-11-23T23:00:00.000Z',
    ends_at: null,
    all_day: true,
  })
  expect(buildItem({ ...form, day: '2026-07-01' })).toMatchObject({
    starts_at: '2026-06-30T22:00:00.000Z', // in summer the midnight is at another hour in UTC
  })
})

test('editing an all-day event without changes keeps it; the hours are empty', () => {
  const birthday: Item = { ...EVENT, starts_at: '2026-11-23T23:00:00.000Z', ends_at: null, all_day: true }
  const form = formForItem(birthday)

  expect(form).toMatchObject({ day: '2026-11-24', allDay: true, startTime: '', endTime: '' })
  expect(buildItem(form)).toMatchObject({ starts_at: birthday.starts_at, all_day: true })
})

test('editing without changes keeps the notes, also of a task; only spaces mean no notes', () => {
  const task: Item = { ...DAY, type: 'task', due_at: null, notes: 'Room 5\nLaptop' }

  expect(copyOf(task)).toMatchObject({ notes: 'Room 5\nLaptop' })
  expect(buildItem({ ...formForItem(task), type: 'event', day: '2026-11-24', startTime: '10:00' })).toMatchObject({
    notes: 'Room 5\nLaptop',
  })
  expect(buildItem({ ...formForItem(task), notes: ' \n ' })).toMatchObject({ notes: null })
})

test('editing without changes keeps the location; cleared text means no location', () => {
  const event: Item = { ...EVENT, starts_at: '2026-11-24T09:00:00.000Z', ends_at: null, location: 'Gym' }

  expect(copyOf(event)).toMatchObject({ location: 'Gym' })
  expect(buildItem({ ...formForItem(event), location: '  ' })).toMatchObject({ location: null })
})

test.each([
  ['no day', null, '2026-11-24'],
  ['a day that has passed', '2026-11-20', '2026-11-24'],
  ['a day ahead', '2026-11-27', '2026-11-27'],
])('planning a task with %s: an event, still without an hour', (_name, due_at, day) => {
  const task: Item = { ...DAY, type: 'task', due_at }

  const form = formForPlanning(task, new Date('2026-11-24T23:30'))

  expect(form).toMatchObject({ type: 'event', title: task.title, day, startTime: '' })
})

test('a copy of a step stays under its goal', () => {
  const step: Item = { ...DAY, type: 'task', due_at: null, parent: { id: 7, title: 'Goal' } }

  expect(copyOf(step)).toMatchObject({ parent_id: 7 })
})

test('several days: whole ones end at the midnight after the last, with hours at the hour', () => {
  const form = { ...EVENT_FORM, endDay: '2026-11-26', endTime: '09:00' }

  expect(buildItem(form)).toMatchObject({ ends_at: '2026-11-26T08:00:00.000Z' })
  expect(buildItem({ ...form, allDay: true })).toMatchObject({ ends_at: '2026-11-26T23:00:00.000Z' })
})

test('changing the first day moves the last one', () => {
  const form = { ...EVENT_FORM, day: '2026-10-23', endDay: '2026-10-26' } // over the clock change

  expect(withDay(form, '2026-10-30')).toMatchObject({ day: '2026-10-30', endDay: '2026-11-02' })
})

test('an event without a day gets today; a chosen day and a task stay as they were', () => {
  const now = new Date('2026-11-24T23:30')

  expect(withType(EMPTY_FORM, 'event', now).day).toBe('2026-11-24')
  expect(withType({ ...EMPTY_FORM, day: '2026-12-01' }, 'event', now).day).toBe('2026-12-01')
  expect(withType(EMPTY_FORM, 'task', now).day).toBe('')
})

test('neither the last day nor the end of repeating stays before the first day', () => {
  const form: ItemForm = { ...EMPTY_FORM, day: '2026-11-24', endDay: '2026-11-25', until: '2026-11-30' }

  expect(withDay(form, '').endDay).toBe('')
  expect(withDay(form, '2026-12-05')).toMatchObject({ endDay: '2026-12-06', until: '2026-12-05' })
  expect(withDay(form, '2026-11-26').until).toBe('2026-11-30')
})
