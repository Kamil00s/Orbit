import type { ItemType } from '../../api/client'
import { t } from '../../language/language'

type TypeConfig = {
  label: string
  hasHours: boolean // true: happens at a specific hour; false: at most has a day
}

// Only two: everything else (an exam, a goal, a birthday) is a category. What differs between
// them lives here, not in `if (item.type === ...)`. Record<ItemType, ...> forces an entry for
// every type the API knows.
export const ITEM_TYPES: Record<ItemType, TypeConfig> = {
  event: { label: t('Event'), hasHours: true },
  task: { label: t('Task'), hasHours: false },
}

// Object.keys returns plain strings; we know they are exactly the item types
export const ITEM_TYPE_NAMES = Object.keys(ITEM_TYPES) as ItemType[]
