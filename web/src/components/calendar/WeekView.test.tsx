import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import type { Item } from '../../api/client'
import { WeekView } from './WeekView'

afterEach(cleanup)

const MONDAY = new Date('2026-11-23T00:00')
const BASE = { title: 'x', created_at: '2026-11-17T10:00:00Z' }
const EVENT: Item = {
  ...BASE,
  id: 1,
  type: 'event',
  title: 'Wykład',
  starts_at: '2026-11-24T09:00:00Z',
  ends_at: null,
}
const TASK: Item = { ...BASE, id: 2, type: 'task', title: 'Legitymacja', due_at: '2026-11-27' }

function renderWeek(items: Item[]) {
  const callbacks = { onSelectItem: vi.fn(), onSelectTime: vi.fn(), onSelectDay: vi.fn() }
  const now = new Date('2026-11-24T12:00')
  const { container } = render(
    <WeekView monday={MONDAY} items={items} now={now} {...callbacks} />,
  )
  return { ...callbacks, columns: container.querySelectorAll('.day-column') }
}

test('empty week has seven day columns', () => {
  expect(renderWeek([]).columns.length).toBe(7)
})

test('event lands in its day column with a local hour; task in the strip, not in a column', () => {
  const { columns } = renderWeek([EVENT, TASK])

  expect(columns[1].textContent).toBe('Wykład10:00')
  expect(columns[4].textContent).toBe('')
  expect(screen.getByText('Legitymacja')).toBeDefined()
})

test('click on an event selects it and does not start a new one', () => {
  const { onSelectItem, onSelectTime } = renderWeek([EVENT])

  fireEvent.click(screen.getByText('Wykład'))

  expect(onSelectItem).toHaveBeenCalledWith(EVENT)
  expect(onSelectTime).not.toHaveBeenCalled()
})

test('click on an empty place picks the half hour that was clicked', () => {
  const { columns, onSelectTime } = renderWeek([])
  // jsdom draws nothing, so every element has size 0: we say how tall the column is
  columns[1].getBoundingClientRect = () => new DOMRect(0, 0, 100, 1440)

  fireEvent.click(columns[1], { clientY: 10 * 60 + 47 })

  expect(onSelectTime).toHaveBeenCalledWith(new Date('2026-11-24T10:30'))
})

test('plus in the strip picks the day', () => {
  const { onSelectDay } = renderWeek([])

  fireEvent.click(screen.getByLabelText('Dodaj bez godziny, 2026-11-27'))

  expect(onSelectDay).toHaveBeenCalledWith(new Date('2026-11-27T00:00'))
})
