import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import type { Item, TimedItem } from '../../api/client'
import { weekDays } from './days'
import { DaysView } from './DaysView'

afterEach(cleanup)

const MONDAY = new Date('2026-11-23T00:00')
const BASE = { title: 'x', category: null, created_at: '2026-11-17T10:00:00Z' }
const EVENT: TimedItem = {
  ...BASE,
  id: 1,
  type: 'event',
  title: 'Lecture',
  starts_at: '2026-11-24T09:00:00Z',
  ends_at: null,
  proposed_by: null,
  guests: [],
  invited_by: null,
  repeat: null,
  occurrence_day: null,
  all_day: false,
  location: null,
}
const TASK: Item = {
  ...BASE,
  id: 2,
  type: 'task',
  title: 'Student card',
  due_at: '2026-11-27',
  completed_at: null,
}

function renderWeek(items: Item[], days = weekDays(MONDAY)) {
  const callbacks = {
    onSelectItem: vi.fn(),
    onToggleItem: vi.fn(),
    onSelectTime: vi.fn(),
    onSelectDay: vi.fn(),
    onOpenDay: vi.fn(),
  }
  const now = new Date('2026-11-24T12:00')
  const { container } = render(
    <DaysView days={days} items={items} now={now} {...callbacks} />,
  )
  return { ...callbacks, columns: container.querySelectorAll('.day-column') }
}

test('empty week has seven day columns', () => {
  expect(renderWeek([]).columns.length).toBe(7)
})

test('day view has one column and only that day', () => {
  const { columns } = renderWeek([EVENT, TASK], [new Date('2026-11-27T00:00')])

  expect(columns.length).toBe(1)
  expect(columns[0].textContent).toBe('') // the lecture is on another day
  expect(screen.getByText('Student card')).toBeDefined()
})

test('event lands in its day column with a local hour; task in the strip, not in a column', () => {
  const { columns } = renderWeek([EVENT, TASK])

  expect(columns[1].textContent).toBe('Lecture10:00')
  expect(columns[4].textContent).toBe('')
  expect(screen.getByText('Student card')).toBeDefined()
})

test('click on an event selects it and does not start a new one', () => {
  const { onSelectItem, onSelectTime } = renderWeek([EVENT])

  fireEvent.click(screen.getByText('Lecture'))

  expect(onSelectItem).toHaveBeenCalledWith(EVENT)
  expect(onSelectTime).not.toHaveBeenCalled()
})

test('click on an empty place picks the half hour that was clicked', () => {
  const { columns, onSelectTime } = renderWeek([])
  // jsdom draws nothing, so every element has size 0: we say how tall the column is
  columns[1].getBoundingClientRect = () => new DOMRect(0, 0, 100, 16 * 60) // 16 hours, from 7:00

  fireEvent.click(columns[1], { clientY: 3 * 60 + 47 })

  expect(onSelectTime).toHaveBeenCalledWith(new Date('2026-11-24T10:30'))
})

test('plus in the strip picks the day', () => {
  const { onSelectDay } = renderWeek([])

  fireEvent.click(screen.getByLabelText('Add without an hour, 2026-11-27'))

  expect(onSelectDay).toHaveBeenCalledWith(new Date('2026-11-27T00:00'))
})

test('color of a chip comes from its category', () => {
  const category = { id: 1, name: 'University', color: '#12ab9f' }
  renderWeek([{ ...EVENT, category }, TASK])

  const chipColor = (title: string) =>
    screen.getByText(title).closest<HTMLElement>('.item-chip')?.style.getPropertyValue('--chip-color')
  expect(chipColor('Lecture')).toBe('#12ab9f')
  expect(chipColor('Student card')).toBe('var(--color-category-none)')
})

test("someone else's event shows whose it is, and whether it waits for approval", () => {
  const anna = { id: 2, username: 'anna' }
  const me = { id: 1, username: 'me' }
  renderWeek([EVENT, { ...EVENT, id: 9, title: 'Dinner', sharedBy: anna, proposed_by: me }])

  const chip = screen.getByText('Dinner').closest('.item-chip')
  expect(chip?.textContent).toContain('anna')
  expect(chip?.className).toContain('item-chip--shared')
  expect(chip?.className).toContain('item-chip--waiting')
  expect(screen.getByText('Lecture').closest('.item-chip')?.className).toBe('item-chip')
})

test('a task can be ticked in the calendar without opening it; an event cannot', () => {
  const { onToggleItem, onSelectItem } = renderWeek([EVENT, TASK])

  fireEvent.click(screen.getByLabelText('Done: Student card'))

  expect(onToggleItem).toHaveBeenCalledWith(TASK)
  expect(onSelectItem).not.toHaveBeenCalled()
  expect(screen.queryByLabelText('Done: Lecture')).toBeNull()
})

test('an all-day event is above the hours, not between them', () => {
  const birthday = { ...EVENT, starts_at: '2026-11-23T23:00:00Z', all_day: true }
  const { columns } = renderWeek([birthday])

  expect(Array.from(columns, (column) => column.textContent).join('')).toBe('')
  expect(screen.getByText('Lecture').closest('.day-header')?.textContent).toContain('24')
})
