import type { ItemType } from '../../api/client'

type TypeConfig = {
  label: string
  color: string
  hasHours: boolean // true: happens at a specific hour; false: at most has a day
}

// Everything that differs between item types lives here, not in `if (item.type === ...)`.
// Record<ItemType, ...> forces an entry for every type the API knows: add a type in the
// backend, run `pnpm gen:api`, and TypeScript will point here until you add it.
export const ITEM_TYPES: Record<ItemType, TypeConfig> = {
  event: { label: 'Wydarzenie', color: 'var(--color-type-event)', hasHours: true },
  task: { label: 'Zadanie', color: 'var(--color-type-task)', hasHours: false },
  deadline: { label: 'Termin', color: 'var(--color-type-deadline)', hasHours: false },
  exam: { label: 'Egzamin', color: 'var(--color-type-exam)', hasHours: false },
  goal: { label: 'Cel', color: 'var(--color-type-goal)', hasHours: false },
  spark: { label: 'Kiedyś', color: 'var(--color-type-spark)', hasHours: false },
  habit: { label: 'Nawyk', color: 'var(--color-type-habit)', hasHours: false },
  note: { label: 'Notatka', color: 'var(--color-type-note)', hasHours: false },
}

// Object.keys returns plain strings; we know they are exactly the item types
export const ITEM_TYPE_NAMES = Object.keys(ITEM_TYPES) as ItemType[]
