import { expect, test } from 'vitest'

import { personCssColor } from './personColor'

test('the same person always has the same color, the next one another', () => {
  const anna = { id: 2, username: 'anna' }

  expect(personCssColor(anna)).toBe(personCssColor({ ...anna, username: 'renamed' }))
  expect(personCssColor(anna)).not.toBe(personCssColor({ id: 3, username: 'ola' }))
})

test('ids bigger than the palette still have a color', () => {
  expect(personCssColor({ id: 123, username: 'x' })).toMatch(/^var\(--color-category-\w+\)$/)
})
