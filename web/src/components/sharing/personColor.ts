import type { User } from '../../api/client'
import { cssColor, PRESET_COLORS } from '../category/categoryColor'

/** Every person always gets the same color: the rest of dividing their id by the palette size. */
export function personCssColor(person: User): string {
  return cssColor(PRESET_COLORS[person.id % PRESET_COLORS.length])
}
