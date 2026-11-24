import type { Category } from '../../api/client'
import { categoryCssColor } from './categoryColor'

type Props = { category: Category | null }

/** A small circle in the category's color. */
export function CategoryDot({ category }: Props) {
  return <span className="category-dot" style={{ background: categoryCssColor(category) }} />
}
