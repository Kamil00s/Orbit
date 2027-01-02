import { expect, test } from 'vitest'

import { describeDraft, draftDay } from './describeDraft'

test('title alone', () => {
  expect(describeDraft({ type: 'task', title: 'Call' }, [])).toBe('Task · Call · no date')
})

test('a day', () => {
  const text = describeDraft({ type: 'task', title: 'Algebra', due_at: '2026-11-27' }, [])

  expect(text).toMatch(/^Task · Algebra · Fri,? 27 Nov$/)
})

test('an hour is shown in local time, the end and the repeat only when they exist', () => {
  const event = { type: 'event' as const, title: 'Gym', starts_at: '2026-11-25T06:00:00Z' }

  expect(describeDraft(event, [])).toMatch(/^Event · Gym · Wed,? 25 Nov, 07:00$/)
  expect(
    describeDraft(
      {
        ...event,
        ends_at: '2026-11-25T07:30:00Z',
        repeat: { frequency: 'weekly' as const, weekdays: [2] },
      },
      [],
    ),
  ).toMatch(/, 07:00–08:30 · every week on Wed$/)
})

test('the category it will get', () => {
  const categories = [{ id: 7, name: 'Exam', color: 'blue', in_countdown: false }]
  const draft = { type: 'task' as const, title: 'Exam in maths' }

  expect(describeDraft({ ...draft, category_id: 7 }, categories)).toMatch(/ · no date · Exam$/)
  expect(describeDraft({ ...draft, category_id: null }, categories)).toMatch(/ · no date$/)
})

test('the day on which the calendar will show it', () => {
  const event = { type: 'event', title: 'x', starts_at: '2026-11-24T23:30:00Z' } as const

  expect(draftDay(event)).toEqual(new Date(2026, 10, 25)) // in Poland it's already the 25th
  expect(draftDay({ type: 'task', title: 'x', due_at: '2026-11-24' })).toEqual(
    new Date(2026, 10, 24),
  )
  expect(draftDay({ title: 'x' })).toBeNull()
})
