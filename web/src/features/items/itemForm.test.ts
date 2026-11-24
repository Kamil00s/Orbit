import { expect, test } from 'vitest'

import { buildItem, EMPTY_FORM, formForDay, formForTime } from './itemForm'

const EVENT_FORM = { ...formForTime(new Date('2026-11-24T10:00')), title: ' Wykład ' }

test('title alone makes a task without a date', () => {
  expect(buildItem({ ...EMPTY_FORM, title: 'x' })).toEqual({
    type: 'task',
    title: 'x',
    due_at: null,
  })
})

test('clicked day becomes the due day', () => {
  const form = { ...formForDay(new Date('2026-11-24T00:00')), title: 'x' }

  expect(buildItem(form)).toEqual({ type: 'task', title: 'x', due_at: '2026-11-24' })
})

test('clicked hour becomes the start in UTC; the end stays empty', () => {
  expect(buildItem(EVENT_FORM)).toEqual({
    type: 'event',
    title: 'Wykład',
    starts_at: '2026-11-24T09:00:00.000Z',
    ends_at: null,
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
    title: 'Wykład',
    due_at: '2026-11-24',
  })
})
