import { expect, test } from 'vitest'

import { categoryCssColor, cssColor } from './categoryColor'

test('preset becomes a CSS variable, custom color stays as it is', () => {
  expect(cssColor('blue')).toBe('var(--color-category-blue)')
  expect(cssColor('#12ab9f')).toBe('#12ab9f')
})

test('item without a category gets the neutral color', () => {
  expect(categoryCssColor(null)).toBe('var(--color-category-none)')
  expect(categoryCssColor({ id: 1, name: 'x', color: 'red', in_countdown: false })).toBe('var(--color-category-red)')
})
