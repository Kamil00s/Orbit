import type { Category, CategoryWrite } from '../../api/client'
import { PRESET_COLORS } from '../../components/category/categoryColor'
import { useCreateCategory } from '../../hooks/useCategories'
import { t } from '../../language/language'
import { CategoryDialog } from './CategoryDialog'

type Props = {
  onCreated?: (category: Category) => void // e.g. to choose it at once
  onClose: () => void
}

/** Connects the category window with "create" on the server. */
export function NewCategory({ onCreated, onClose }: Props) {
  const createCategory = useCreateCategory()

  function save(data: CategoryWrite) {
    createCategory.mutate(data, {
      onSuccess: (category) => {
        onCreated?.(category) // ?. = call it if it was given
        onClose()
      },
    })
  }

  return (
    <CategoryDialog
      title={t('New category')}
      initialForm={{ name: '', color: PRESET_COLORS[0] }}
      onSave={save}
      onClose={onClose}
      isSaving={createCategory.isPending}
      errorMessage={createCategory.error?.message ?? null}
    />
  )
}
