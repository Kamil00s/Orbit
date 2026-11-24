import { PRESET_COLORS } from '../../components/category/categoryColor'
import { useCreateCategory } from '../../hooks/useCategories'
import { CategoryDialog } from './CategoryDialog'

type Props = { onClose: () => void }

/** Connects the category window with "create" on the server. */
export function NewCategory({ onClose }: Props) {
  const createCategory = useCreateCategory()

  return (
    <CategoryDialog
      title="New category"
      initialForm={{ name: '', color: PRESET_COLORS[0] }}
      onSave={(data) => createCategory.mutate(data, { onSuccess: onClose })}
      onClose={onClose}
      isSaving={createCategory.isPending}
      errorMessage={createCategory.error?.message ?? null}
    />
  )
}
