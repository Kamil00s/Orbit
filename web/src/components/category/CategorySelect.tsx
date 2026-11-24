import type { Category } from '../../api/client'

type Props = { categories: Category[]; value: string; onChange: (categoryId: string) => void }

export function CategorySelect({ categories, value, onChange }: Props) {
  return (
    <select
      className="input"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      aria-label="Category"
    >
      <option value="">No category</option>
      {categories.map((category) => (
        <option key={category.id} value={category.id}>
          {category.name}
        </option>
      ))}
    </select>
  )
}
