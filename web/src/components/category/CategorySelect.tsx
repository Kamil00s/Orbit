import type { Category } from '../../api/client'
import { FormRow } from '../ui/FormRow'
import { CategoryDot } from './CategoryDot'

type Props = {
  categories: Category[]
  value: string // empty = no category
  suggestions?: Category[] // the best ones for this item, one click each
  onChange: (categoryId: string) => void
  onAddNew: () => void
}

const ADD_NEW = 'new' // not an id, so it can't be mistaken for a category

/** The category, with a dot in its color: this is how the item will look in the calendar. */
export function CategorySelect({ categories, value, suggestions = [], onChange, onAddNew }: Props) {
  const chosen = categories.find((category) => String(category.id) === value) ?? null

  function choose(option: string) {
    if (option === ADD_NEW) onAddNew()
    else onChange(option)
  }

  return (
    <>
      <FormRow label="Category">
        <CategoryDot category={chosen} />
        <select className="input" value={value} onChange={(event) => choose(event.target.value)}>
          <option value="">No category</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
          <option value={ADD_NEW}>New category…</option>
        </select>
      </FormRow>
      {suggestions.length > 0 && (
        <div className="form-suggestions" role="group" aria-label="Suggested categories">
          {suggestions.map((category) => (
            <button
              key={category.id}
              className="pill"
              type="button"
              aria-pressed={String(category.id) === value} // highlighted by CSS
              onClick={() => onChange(String(category.id))}
            >
              <CategoryDot category={category} />
              {category.name}
            </button>
          ))}
        </div>
      )}
    </>
  )
}
