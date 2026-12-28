import { useState } from 'react'

import type { DayItem, Item } from '../../api/client'
import { isDone } from '../../components/item/itemTime'
import { AddButton } from '../../components/ui/AddButton'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { useDayItems, useSetCompleted } from '../../hooks/useItems'
import { useNow } from '../../hooks/useNow'
import { EditItem } from '../items/EditItem'
import { EMPTY_FORM } from '../items/itemForm'
import { NewItem } from '../items/NewItem'
import { QuickAdd } from '../items/QuickAdd'
import { TaskList } from './TaskList'

/** The Tasks tab: everything without an hour. */
export function TasksPage({ onDeleted }: { onDeleted: (item: Item) => void }) {
  const now = useNow()
  const [selectedItem, setSelectedItem] = useState<DayItem | null>(null)
  const [isAdding, setIsAdding] = useState(false)
  const items = useDayItems()
  const setCompleted = useSetCompleted()

  return (
    <main className="tasks-page">
      <div className="tasks-page__content">
        <h1 className="page__title">Tasks</h1>
        <div className="add-bar">
          <QuickAdd placeholder="Add a task: zakupy jutro" />
          <AddButton label="New task" onClick={() => setIsAdding(true)} />
        </div>
        {setCompleted.isError && (
          <p className="status status--error">Could not save the change. Try again.</p>
        )}
        {items.isPending && <div className="skeleton" />}
        {items.isError && <ErrorMessage error={items.error} />}
        {items.isSuccess && (
          <TaskList
            items={items.data}
            now={now}
            onSelect={setSelectedItem}
            onToggle={(item) => setCompleted.mutate({ id: item.id, completed: !isDone(item) })}
          />
        )}
      </div>

      {isAdding && <NewItem form={EMPTY_FORM} onClose={() => setIsAdding(false)} />}
      {selectedItem !== null && (
        <EditItem
          item={selectedItem}
          onDeleted={onDeleted}
          onClose={() => setSelectedItem(null)}
        />
      )}
    </main>
  )
}
