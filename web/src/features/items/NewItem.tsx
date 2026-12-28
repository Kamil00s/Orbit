import type { User } from '../../api/client'
import { useCategories } from '../../hooks/useCategories'
import { useCreateItem } from '../../hooks/useItems'
import { useLocations } from '../../hooks/useLocations'
import { useConnectedPeople, useCreateSuggestion } from '../../hooks/useSharing'
import { ItemDialog } from './ItemDialog'
import type { ItemForm } from './itemForm'

type Props = {
  form: ItemForm
  people?: User[] // whose calendars I can suggest to
  onSuggested?: (personId: number) => void
  onClose: () => void
}

/** Connects the item window with "create" and "suggest" on the server. */
export function NewItem({ form, people = [], onSuggested, onClose }: Props) {
  const categories = useCategories()
  const connected = useConnectedPeople()
  const locations = useLocations()
  const createItem = useCreateItem()
  const createSuggestion = useCreateSuggestion()
  const error = createItem.error ?? createSuggestion.error

  return (
    <ItemDialog
      title="New item"
      initialForm={form}
      categories={categories.data ?? []} // not loaded yet -> the form still works without them
      people={people}
      connected={connected}
      locations={locations.data} // not loaded yet -> no suggestions, the field still works
      onSave={(item) => createItem.mutate(item, { onSuccess: onClose })}
      onSuggest={(ownerId, data) =>
        createSuggestion.mutate(
          { ownerId, data },
          {
            onSuccess: () => {
              onSuggested?.(ownerId)
              onClose()
            },
          },
        )
      }
      onClose={onClose}
      isSaving={createItem.isPending || createSuggestion.isPending}
      errorMessage={error?.message ?? null}
    />
  )
}
