import { expect, test } from 'vitest'

import { describeDraft } from './describeDraft'

test('title alone', () => {
  expect(describeDraft({ type: 'task', title: 'Call' })).toBe('Task · Call · no date')
})

test('a day', () => {
  const text = describeDraft({ type: 'exam', title: 'Algebra', due_at: '2026-11-27' })

  expect(text).toMatch(/^Exam · Algebra · Fri,? 27 Nov$/)
})

test('an hour is shown in local time, the end and the repeat only when they exist', () => {
  const event = { type: 'event' as const, title: 'Gym', starts_at: '2026-11-25T06:00:00Z' }

  expect(describeDraft(event)).toMatch(/^Event · Gym · Wed,? 25 Nov, 07:00$/)
  expect(
    describeDraft({
      ...event,
      ends_at: '2026-11-25T07:30:00Z',
      repeat: { frequency: 'weekly' as const, weekdays: [2] },
    }),
  ).toMatch(/, 07:00–08:30 · every week on Wed$/)
})
