import { useState } from 'react'

import type { Item } from '../../api/client'
import { addDays, startOfWeek } from '../../components/calendar/days'
import { WeekView } from '../../components/calendar/WeekView'
import { ItemDetails } from '../../components/item/ItemDetails'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { useCreateItem, useDeleteItem, useWeekItems } from '../../hooks/useItems'
import { useNow } from '../../hooks/useNow'
import { useLogout } from '../../hooks/useSession'
import { formForDay, formForTime, type ItemForm } from '../items/itemForm'
import { NewItemDialog } from '../items/NewItemDialog'
import { UndatedPanel } from '../items/UndatedPanel'
import { CalendarHeader } from './CalendarHeader'

/** Home screen: the week, the panel next to it, and the dialogs. Connects data with views. */
export function CalendarPage() {
  const now = useNow()
  const [monday, setMonday] = useState(() => startOfWeek(new Date()))
  const [newItem, setNewItem] = useState<ItemForm | null>(null) // null = dialog closed
  const [selectedItem, setSelectedItem] = useState<Item | null>(null)

  const items = useWeekItems(monday)
  const createItem = useCreateItem()
  const deleteItem = useDeleteItem()
  const logout = useLogout()

  function openNewItem(form: ItemForm) {
    createItem.reset() // forget the error from the previous attempt
    setNewItem(form)
  }

  function openDetails(item: Item) {
    deleteItem.reset()
    setSelectedItem(item)
  }

  return (
    <div className="calendar-page">
      <main className="calendar-page__main">
        <CalendarHeader
          monday={monday}
          onPrevious={() => setMonday(addDays(monday, -7))}
          onToday={() => setMonday(startOfWeek(now))}
          onNext={() => setMonday(addDays(monday, 7))}
          onLogout={() => logout.mutate()}
        />
        {items.isPending && <div className="skeleton skeleton--week" />}
        {items.isError && <ErrorMessage error={items.error} />}
        {items.isSuccess && (
          <WeekView
            monday={monday}
            items={items.data}
            now={now}
            onSelectItem={openDetails}
            onSelectTime={(moment) => openNewItem(formForTime(moment))}
            onSelectDay={(day) => openNewItem(formForDay(day))}
          />
        )}
        {items.isSuccess && items.data.length === 0 && (
          <p className="status calendar-page__hint">
            Pusty tydzień. Kliknij godzinę, żeby coś dodać.
          </p>
        )}
      </main>
      <UndatedPanel onSelectItem={openDetails} />

      {newItem !== null && (
        <NewItemDialog
          initialForm={newItem}
          onSave={(item) => createItem.mutate(item, { onSuccess: () => setNewItem(null) })}
          onClose={() => setNewItem(null)}
          isSaving={createItem.isPending}
          errorMessage={createItem.error?.message ?? null}
        />
      )}
      {selectedItem !== null && (
        <ItemDetails
          item={selectedItem}
          onDelete={() =>
            deleteItem.mutate(selectedItem.id, { onSuccess: () => setSelectedItem(null) })
          }
          onClose={() => setSelectedItem(null)}
          isDeleting={deleteItem.isPending}
          errorMessage={deleteItem.error?.message ?? null}
        />
      )}
    </div>
  )
}
