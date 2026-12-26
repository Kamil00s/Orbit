import { expect, test } from 'vitest'

import { calendarName } from './calendarName'

const KAMIL = { id: 1, username: 'kamil' }
const ANNA = { id: 2, username: 'anna' }

test('name says whose calendars are shown', () => {
  expect(calendarName([KAMIL])).toBe("kamil's calendar")
  expect(calendarName([ANNA])).toBe("anna's calendar")
  expect(calendarName([KAMIL, ANNA])).toBe('kamil + anna')
  expect(calendarName([])).toBe('No calendar selected')
})
