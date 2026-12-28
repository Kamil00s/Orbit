import { useCategories } from '../../hooks/useCategories'
import { useCreateItem } from '../../hooks/useItems'
import { useLocations } from '../../hooks/useLocations'
import { useConnectedPeople } from '../../hooks/useSharing'
import { t } from '../../language/language'
import { ItemDialog } from './ItemDialog'
import type { ItemForm } from './itemForm'

type Props = { form: ItemForm; onClose: () => void }

/** Connects the item window with "create" on the server. */
export function NewItem({ form, onClose }: Props) {
  const categories = useCategories()
  const connected = useConnectedPeople()
  const locations = useLocations()
  const createItem = useCreateItem()

  return (
    <ItemDialog
      title={t('New item')}
      initialForm={form}
      categories={categories.data ?? []} // not loaded yet -> the form still works without them
      connected={connected}
      locations={locations.data} // not loaded yet -> no suggestions, the field still works
      onSave={(item) => createItem.mutate(item, { onSuccess: onClose })}
      onClose={onClose}
      isSaving={createItem.isPending}
      errorMessage={createItem.error?.message ?? null}
    />
  )
}
