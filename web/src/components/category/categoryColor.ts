import type { Category } from '../../api/client'

// Same names as PresetColor in backend/app/schemas.py. The shades are in styles/tokens.css.
export const PRESET_COLORS = [
  'blue',
  'green',
  'yellow',
  'orange',
  'red',
  'pink',
  'purple',
  'gray',
]

/** A preset is saved by its name, a custom color as #rrggbb. */
export function isCustomColor(color: string): boolean {
  return color.startsWith('#')
}

/** Saved color -> something CSS understands. */
export function cssColor(color: string): string {
  return isCustomColor(color) ? color : `var(--color-category-${color})`
}

export function categoryCssColor(category: Category | null): string {
  return category === null ? 'var(--color-category-none)' : cssColor(category.color)
}
