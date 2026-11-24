import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import type { Item } from '../../api/client'
import { ItemList } from './ItemList'

afterEach(cleanup) // remove the rendered component after each test

const CREATED_AT = '2026-11-17T10:00:00Z'
const ITEMS: Item[] = [
  { id: 1, type: 'task', title: 'Odnowić legitymację', due_at: null, created_at: CREATED_AT },
  { id: 2, type: 'exam', title: 'Analiza', due_at: null, created_at: CREATED_AT },
]

test('shows empty state when there are no items', () => {
  render(<ItemList items={[]} onSelect={vi.fn()} />)

  expect(screen.getByText(/Pusto/)).toBeDefined()
})

test('shows each item with its type label', () => {
  render(<ItemList items={ITEMS} onSelect={vi.fn()} />)

  expect(screen.getByText('Odnowić legitymację')).toBeDefined()
  expect(screen.getByText('Egzamin')).toBeDefined()
})

test('a click selects the item', () => {
  const onSelect = vi.fn()
  render(<ItemList items={ITEMS} onSelect={onSelect} />)

  fireEvent.click(screen.getByText('Analiza'))

  expect(onSelect).toHaveBeenCalledWith(ITEMS[1])
})
