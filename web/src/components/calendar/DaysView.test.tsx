import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import type { Item, TimedItem } from '../../api/client'
import { weekDays } from './days'
import { DaysView } from './DaysView'

afterEach(cleanup)

const MONDAY = new Date('2026-11-23T00:00')
const BASE = { title: 'x', category: null, notes: null, in_countdown: false, steps: [], created_at: '2026-11-17T10:00:00Z' }
const EVENT: TimedItem = {
  ...BASE,
  id: 1,
  type: 'event',
  title: 'Lecture',
  starts_at: '2026-11-24T09:00:00Z',
  ends_at: null,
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
  parent: null,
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
  const category = { id: 1, name: 'University', color: '#12ab9f', in_countdown: false }
  renderWeek([{ ...EVENT, category }, TASK])

  const chipColor = (title: string) =>
    screen.getByText(title).closest<HTMLElement>('.item-chip')?.style.getPropertyValue('--chip-color')
  expect(chipColor('Lecture')).toBe('#12ab9f')
  expect(chipColor('Student card')).toBe('var(--color-category-none)')
})

test("someone else's event shows whose it is", () => {
  const anna = { id: 2, username: 'anna' }
  renderWeek([EVENT, { ...EVENT, id: 9, title: 'Dinner', sharedBy: anna }])

  const chip = screen.getByText('Dinner').closest('.item-chip')
  expect(chip?.textContent).toContain('anna')
  expect(chip?.className).toContain('item-chip--shared')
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

test('an all-day event colors the whole column of each of its days, and only those', () => {
  const category = { id: 1, name: 'Holiday', color: '#12ab9f', in_countdown: false }
  const trip = {
    ...EVENT,
    starts_at: '2026-11-23T23:00:00Z', // Tuesday and Wednesday
    ends_at: '2026-11-25T23:00:00Z',
    all_day: true,
    category,
  }
  const { columns } = renderWeek([trip, { ...EVENT, id: 9 }])

  const tints = Array.from(columns, (column) =>
    column.querySelectorAll<HTMLElement>('.all-day-tint__event'),
  )
  expect(tints.map((tint) => tint.length)).toEqual([0, 1, 1, 0, 0, 0, 0])
  expect(tints[1][0].style.getPropertyValue('--chip-color')).toBe('#12ab9f')
  expect(columns[1].textContent).toBe('Lecture10:00') // an event with an hour is still there
})

test('an all-day event without a category or an end colors one day in the usual color', () => {
  const { columns } = renderWeek([{ ...EVENT, starts_at: '2026-11-23T23:00:00Z', all_day: true }])

  const tints = columns[1].querySelectorAll<HTMLElement>('.all-day-tint__event')
  expect(tints.length).toBe(1)
  expect(tints[0].style.getPropertyValue('--chip-color')).toBe('var(--color-category-none)')
  expect(columns[2].querySelector('.all-day-tint__event')).toBeNull()
})

test('events at the same time lie on each other, also from two calendars; one alone is full width', () => {
  const anna = { id: 2, username: 'anna' }
  const dinner = { ...EVENT, id: 9, title: 'Dinner', sharedBy: anna }
  const evening = { ...EVENT, id: 10, title: 'Cinema', starts_at: '2026-11-24T18:00:00Z' }
  renderWeek([EVENT, dinner, evening])

  const place = (title: string) => {
    const style = screen.getByText(title).closest<HTMLElement>('.day-column__block')?.style
    return [style?.left, style?.width, style?.getPropertyValue('--card')]
  }
  expect(place('Lecture')).toEqual(['0%', '85%', '0'])
  expect(place('Dinner')).toEqual(['50%', '50%', '1']) // begins before the lecture's tile ends
  expect(place('Cinema')).toEqual(['0%', '100%', '0'])
})

test('pointing at an event shows its hours; a task has none', () => {
  renderWeek([{ ...EVENT, ends_at: '2026-11-24T10:30:00Z' }, TASK])

  expect(screen.getByText('Lecture').closest('button')?.title).toBe('Event: Lecture\n10:00–11:30')
  expect(screen.getByText('Student card').closest('button')?.title).toBe('Task: Student card')
})

test('pointing at an event without an end or without hours', () => {
  const birthday = { ...EVENT, id: 9, title: 'Birthday', starts_at: '2026-11-23T23:00:00Z', all_day: true }
  renderWeek([EVENT, birthday])

  expect(screen.getByText('Lecture').closest('button')?.title).toBe('Event: Lecture\n10:00')
  expect(screen.getByText('Birthday').closest('button')?.title).toBe('Event: Birthday\nall day')
})

test('a tile flashes when it is ticked, not when the calendar opens with a done task', () => {
  const done = { ...TASK, completed_at: '2026-11-24T11:00:00Z' }
  const rest = { days: weekDays(MONDAY), now: new Date('2026-11-24T12:00'), onSelectItem: vi.fn(),
    onToggleItem: vi.fn(), onSelectTime: vi.fn(), onSelectDay: vi.fn(), onOpenDay: vi.fn() }
  const chip = () => screen.getByText('Student card').closest('.item-chip')?.className
  render(<DaysView items={[done]} {...rest} />)
  expect(chip()).not.toContain('just-ticked')
  cleanup()

  const { rerender } = render(<DaysView items={[TASK]} {...rest} />)
  fireEvent.click(screen.getByLabelText('Done: Student card'))
  rerender(<DaysView items={[done]} {...rest} />)
  expect(chip()).toContain('just-ticked')
})
