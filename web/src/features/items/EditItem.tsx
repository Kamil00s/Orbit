import { useState } from 'react'

import type { Item, ItemCreate, Scope } from '../../api/client'
import { isTimed, occurrenceDay } from '../../components/item/itemTime'
import { useCategories } from '../../hooks/useCategories'
import { useDeleteItem, useUpdateItem } from '../../hooks/useItems'
import { useLocations } from '../../hooks/useLocations'
import { useConnectedPeople } from '../../hooks/useSharing'
import { t } from '../../language/language'
import { ItemDialog } from './ItemDialog'
import { formForItem, type ItemForm } from './itemForm'
import { ScopeDialog } from './ScopeDialog'
import { Steps } from './Steps'

type Props = {
  item: Item
  initialForm?: ItemForm // missing = the item as it is now
  onDeleted: (item: Item) => void // not called for "this and all future": it can't be undone
  onClose: () => void
}

/** Connects the item window with "update" and "delete" on the server. */
export function EditItem({ item, initialForm = formForItem(item), onDeleted, onClose }: Props) {
  const categories = useCategories()
  const connected = useConnectedPeople()
  const locations = useLocations()
  const updateItem = useUpdateItem()
  const deleteItem = useDeleteItem()
  // Repeating event: what the user wants to do, while we ask "only this or all future?"
  const [waitingSave, setWaitingSave] = useState<ItemCreate | null>(null)
  const [isDeleteWaiting, setIsDeleteWaiting] = useState(false)
  const isOccurrence = occurrenceDay(item) !== null
  const isSaving = updateItem.isPending || deleteItem.isPending
  // A repeating event has no steps: it wouldn't be clear which day they belong to
  const canHaveSteps = !isOccurrence && (isTimed(item) || item.parent === null)
  const errorMessage = (updateItem.error ?? deleteItem.error)?.message ?? null

  function save(data: ItemCreate, scope: Scope) {
    updateItem.mutate({ item, data, scope }, { onSuccess: onClose })
  }

  function remove(scope: Scope) {
    deleteItem.mutate(
      { item, scope },
      {
        onSuccess: () => {
          onClose()
          if (scope === 'this') onDeleted(item)
        },
      },
    )
  }

  return (
    <>
      <ItemDialog
        title={t('Edit')}
        initialForm={initialForm}
        categories={categories.data ?? []}
        connected={connected}
        locations={locations.data} // not loaded yet -> no suggestions, the field still works
        steps={canHaveSteps && <Steps parent={item} />}
        guests={isTimed(item) ? item.guests : []}
        onSave={(data) => (isOccurrence ? setWaitingSave(data) : save(data, 'this'))}
        onDelete={() => (isOccurrence ? setIsDeleteWaiting(true) : remove('this'))}
        onClose={onClose}
        isSaving={isSaving}
        errorMessage={errorMessage}
      />
      {waitingSave !== null && (
        <ScopeDialog
          title={t('Save repeating event')}
          note={t('“Only this event” keeps the way it repeats unchanged.')}
          onChoose={(scope) => save(waitingSave, scope)}
          onClose={() => setWaitingSave(null)}
          isSaving={isSaving}
          errorMessage={errorMessage}
        />
      )}
      {isDeleteWaiting && (
        <ScopeDialog
          title={t('Delete repeating event')}
          onChoose={remove}
          onClose={() => setIsDeleteWaiting(false)}
          isSaving={isSaving}
          errorMessage={errorMessage}
        />
      )}
    </>
  )
}
