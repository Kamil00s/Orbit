import type { ItemType } from '../../api/client'

type TypeConfig = {
  label: string
  icon: string // before the title on the calendar; colors mean categories, not types
  isCommon?: boolean // has its own button when adding; the rest is on a list
  hasHours: boolean // true: happens at a specific hour; false: at most has a day
}

// Everything that differs between item types lives here, not in `if (item.type === ...)`.
// Record<ItemType, ...> forces an entry for every type the API knows: add a type in the
// backend, run `pnpm gen:api`, and TypeScript will point here until you add it.
export const ITEM_TYPES: Record<ItemType, TypeConfig> = {
  event: { label: 'Event', icon: '', isCommon: true, hasHours: true },
  task: { label: 'Task', icon: '', isCommon: true, hasHours: false },
  deadline: { label: 'Deadline', icon: '⚑', hasHours: false },
  exam: { label: 'Exam', icon: '✎', hasHours: false },
  goal: { label: 'Goal', icon: '◎', hasHours: false },
  spark: { label: 'Someday', icon: '✦', hasHours: false },
  habit: { label: 'Habit', icon: '↻', hasHours: false },
  note: { label: 'Note', icon: '≡', hasHours: false },
}

// Object.keys returns plain strings; we know they are exactly the item types
export const ITEM_TYPE_NAMES = Object.keys(ITEM_TYPES) as ItemType[]
