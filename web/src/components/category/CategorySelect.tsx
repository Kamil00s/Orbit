import type { Category } from '../../api/client'
import { FormRow } from '../ui/FormRow'
import { CategoryDot } from './CategoryDot'

type Props = { categories: Category[]; value: string; onChange: (categoryId: string) => void }

/** The category, with a dot in its color: this is how the item will look in the calendar. */
export function CategorySelect({ categories, value, onChange }: Props) {
  const chosen = categories.find((category) => String(category.id) === value) ?? null

  return (
    <FormRow label="Category">
      <CategoryDot category={chosen} />
      <select className="input" value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">No category</option>
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {category.name}
          </option>
        ))}
      </select>
    </FormRow>
  )
}
