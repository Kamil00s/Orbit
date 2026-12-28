import type { Category } from '../../api/client'
import { useDeleteCategory, useUpdateCategory } from '../../hooks/useCategories'
import { t } from '../../language/language'
import { CategoryDialog } from './CategoryDialog'

type Props = { category: Category; onClose: () => void }

/** Connects the category window with "update" and "delete" on the server. */
export function EditCategory({ category, onClose }: Props) {
  const updateCategory = useUpdateCategory()
  const deleteCategory = useDeleteCategory()
  const error = updateCategory.error ?? deleteCategory.error

  return (
    <CategoryDialog
      title={t('Edit category')}
      initialForm={{ name: category.name, color: category.color }}
      onSave={(data) => updateCategory.mutate({ id: category.id, data }, { onSuccess: onClose })}
      onDelete={() => deleteCategory.mutate(category.id, { onSuccess: onClose })}
      onClose={onClose}
      isSaving={updateCategory.isPending || deleteCategory.isPending}
      errorMessage={error?.message ?? null}
    />
  )
}
