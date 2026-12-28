import { useState } from 'react'

import type { DayItem, Item } from '../../api/client'
import { addDays, toDayString } from '../../components/calendar/days'
import { isDone } from '../../components/item/itemTime'
import { AddButton } from '../../components/ui/AddButton'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { useDayItems, useDeleteItem, useSetCompleted, useUpdateItem } from '../../hooks/useItems'
import { useNow } from '../../hooks/useNow'
import { EditItem } from '../items/EditItem'
import { buildItem, EMPTY_FORM, formForItem, formForPlanning, type ItemForm } from '../items/itemForm'
import { NewItem } from '../items/NewItem'
import { QuickAdd } from '../items/QuickAdd'
import { t } from '../../language/language'
import { Suggestion } from './Suggestion'
import { TaskList } from './TaskList'

/** The Tasks tab: everything without an hour. */
export function TasksPage({ onDeleted }: { onDeleted: (item: Item) => void }) {
  const now = useNow()
  // the opened task, and what its form shows at the beginning
  const [opened, setOpened] = useState<{ item: DayItem; form: ItemForm } | null>(null)
  const [isAdding, setIsAdding] = useState(false)
  const items = useDayItems()
  const setCompleted = useSetCompleted()
  const deleteItem = useDeleteItem()
  const updateItem = useUpdateItem()

  function moveToTomorrow(item: DayItem) {
    const form = { ...formForItem(item), day: toDayString(addDays(now, 1)) }
    updateItem.mutate({ item, data: buildItem(form), scope: 'this' })
  }

  /** Without asking first: a message with "Undo" shows up right after. */
  function remove(item: DayItem) {
    // scope matters only for repeating events, and a task never repeats
    deleteItem.mutate({ item, scope: 'this' }, { onSuccess: () => onDeleted(item) })
  }

  return (
    <main className="tasks-page">
      <div className="tasks-page__content">
        <h1 className="page__title">{t('Tasks')}</h1>
        <div className="add-bar">
          <QuickAdd placeholder={t('Add a task: shopping tomorrow')} />
          <AddButton label={t('New task')} onClick={() => setIsAdding(true)} />
        </div>
        {(setCompleted.isError || deleteItem.isError || updateItem.isError) && (
          <p className="status status--error">{t('Could not save the change. Try again.')}</p>
        )}
        {items.isPending && <div className="skeleton" />}
        {items.isError && <ErrorMessage error={items.error} />}
        {items.isSuccess && <Suggestion items={items.data} onDeleted={onDeleted} />}
        {items.isSuccess && (
          <TaskList
            items={items.data}
            now={now}
            onSelect={(item) => setOpened({ item, form: formForItem(item) })}
            onPlan={(item) => setOpened({ item, form: formForPlanning(item, now) })}
            onToggle={(item) => setCompleted.mutate({ id: item.id, completed: !isDone(item) })}
            onDelete={remove}
            onPostpone={moveToTomorrow}
          />
        )}
      </div>

      {isAdding && <NewItem form={EMPTY_FORM} onClose={() => setIsAdding(false)} />}
      {opened !== null && (
        <EditItem
          item={opened.item}
          initialForm={opened.form}
          onDeleted={onDeleted}
          onClose={() => setOpened(null)}
        />
      )}
    </main>
  )
}
