import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { ENGLISH_STEPS, POLISH_STEPS } from '../features/tour/tourSteps'
import { PL } from './pl'

// The language is read when the file is loaded, so every test loads the files again
beforeEach(() => vi.resetModules())
afterEach(() => {
  localStorage.clear()
  vi.unstubAllGlobals()
})

test('English by default, and values are filled in', async () => {
  const { LANGUAGE, t } = await import('./language')

  expect(LANGUAGE).toBe('en')
  expect(t('Deleted “{title}”', { title: 'Cost: $& {x}' })).toBe('Deleted “Cost: $& {x}”')
})

test('the first time it is the language of the browser; the chosen one wins', async () => {
  vi.stubGlobal('navigator', { language: 'pl-PL' })
  expect((await import('./language')).LANGUAGE).toBe('pl')

  vi.resetModules()
  localStorage.setItem('orbit.language', 'en')
  expect((await import('./language')).LANGUAGE).toBe('en')
})

test('Polish texts, dates and repeating', async () => {
  localStorage.setItem('orbit.language', 'pl')
  const { t } = await import('./language')
  const { monthTitle } = await import('../components/calendar/days')
  const { repeatText } = await import('../components/item/repeat')

  expect(t('Done ({count})', { count: 2 })).toBe('Zrobione (2)')
  expect(monthTitle(new Date(2026, 11, 1))).toBe('grudzień 2026')
  expect(repeatText({ frequency: 'weekly', weekdays: [0, 2] })).toBe('co tydzień w pon, śr')
  expect(repeatText({ frequency: 'daily', interval: 2 })).toBe('co 2 dni')
})

test('switching remembers the other language and loads the page again', async () => {
  const reload = vi.fn()
  vi.stubGlobal('location', { reload })
  const { switchLanguage } = await import('./language')

  switchLanguage()

  expect(localStorage.getItem('orbit.language')).toBe('pl')
  expect(reload).toHaveBeenCalledOnce()
})

test('a message from the server is translated, an unknown one stays', async () => {
  localStorage.setItem('orbit.language', 'pl')
  const { translateMessage } = await import('./language')

  expect(translateMessage('It was cancelled')).toBe('Odwołane')
  expect(translateMessage('Something new')).toBe('Something new')
})

test('every error message of the backend has a translation', () => {
  const service = readFileSync('../backend/app/service.py', 'utf8')
  const messages = [...service.matchAll(/^ {4}message = "(.*)"$/gm)].map((match) => match[1])

  expect(messages.length).toBeGreaterThan(10)
  expect(messages.filter((message) => !(message in PL))).toEqual([])
})

test('translations have the same {values} as the English texts', () => {
  const valuesIn = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort()

  for (const [english, polish] of Object.entries(PL)) {
    expect(valuesIn(polish), english).toEqual(valuesIn(english))
  }
})

test('the guide points at the same things in both languages', () => {
  const targets = (steps: typeof ENGLISH_STEPS) => steps.map((step) => [step.target, step.needsKeyboard])

  expect(targets(POLISH_STEPS)).toEqual(targets(ENGLISH_STEPS))
})
