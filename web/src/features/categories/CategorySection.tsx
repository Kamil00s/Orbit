import { useState } from 'react'

import type { Category } from '../../api/client'
import { CategoryDot } from '../../components/category/CategoryDot'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { useCategories } from '../../hooks/useCategories'
import { t } from '../../language/language'
import { EditCategory } from './EditCategory'
import { NewCategory } from './NewCategory'

/** The list of categories in the sidebar. A click on one edits it. */
export function CategorySection() {
  const categories = useCategories()
  const [isAdding, setIsAdding] = useState(false)
  const [edited, setEdited] = useState<Category | null>(null)

  return (
    <section data-tour="categories">
      <div className="sidebar__heading">
        <h2>{t('Categories')}</h2>
        <button
          className="sidebar__add"
          type="button"
          onClick={() => setIsAdding(true)}
          aria-label={t('Add category')}
        >
          +
        </button>
      </div>
      {categories.isPending && <div className="skeleton" />}
      {categories.isError && <ErrorMessage error={categories.error} />}
      {categories.isSuccess && categories.data.length === 0 && (
        <p className="status sidebar__empty">{t('No categories yet. Add one to use colors.')}</p>
      )}
      {categories.data?.map((category) => (
        <button
          key={category.id}
          className="sidebar__item"
          type="button"
          onClick={() => setEdited(category)}
        >
          <CategoryDot category={category} />
          <span className="sidebar__name">{category.name}</span>
        </button>
      ))}

      {isAdding && <NewCategory onClose={() => setIsAdding(false)} />}
      {edited !== null && <EditCategory category={edited} onClose={() => setEdited(null)} />}
    </section>
  )
}
