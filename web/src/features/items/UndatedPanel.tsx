import type { Item } from '../../api/client'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { useCreateItem, useUndatedItems } from '../../hooks/useItems'
import { AddItemForm } from './AddItemForm'
import { ItemList } from './ItemList'

type Props = { onSelectItem: (item: Item) => void }

/** Panel next to the calendar: things without any date. Grows into the Inbox in stage 2. */
export function UndatedPanel({ onSelectItem }: Props) {
  const items = useUndatedItems()
  const createItem = useCreateItem()

  return (
    <aside className="panel">
      <h2 className="panel__title">Bez terminu</h2>
      <AddItemForm
        onAdd={(title) => createItem.mutate({ type: 'task', title })}
        isSaving={createItem.isPending}
      />
      {createItem.isError && (
        <p className="status status--error">Nie udało się dodać. Spróbuj jeszcze raz.</p>
      )}
      {items.isPending && <div className="skeleton" />}
      {items.isError && <ErrorMessage error={items.error} />}
      {items.isSuccess && <ItemList items={items.data} onSelect={onSelectItem} />}
    </aside>
  )
}
