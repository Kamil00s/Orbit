import type { Item } from '../../api/client'
import { useCategories } from '../../hooks/useCategories'
import { useDeleteItem, useUpdateItem } from '../../hooks/useItems'
import { ItemDialog } from './ItemDialog'
import { formForItem } from './itemForm'

type Props = { item: Item; onClose: () => void }

/** Connects the item window with "update" and "delete" on the server. */
export function EditItem({ item, onClose }: Props) {
  const categories = useCategories()
  const updateItem = useUpdateItem()
  const deleteItem = useDeleteItem()
  const error = updateItem.error ?? deleteItem.error

  return (
    <ItemDialog
      title="Edit"
      initialForm={formForItem(item)}
      categories={categories.data ?? []}
      onSave={(data) => updateItem.mutate({ id: item.id, data }, { onSuccess: onClose })}
      onDelete={() => deleteItem.mutate(item.id, { onSuccess: onClose })}
      onClose={onClose}
      isSaving={updateItem.isPending || deleteItem.isPending}
      errorMessage={error?.message ?? null}
    />
  )
}
