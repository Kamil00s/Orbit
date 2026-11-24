import { useState } from 'react'

import type { DayItem } from '../../api/client'
import { isDone } from '../../components/item/itemTime'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { useCreateItem, useDayItems, useSetCompleted } from '../../hooks/useItems'
import { useNow } from '../../hooks/useNow'
import { EditItem } from '../items/EditItem'
import { AddTaskForm } from './AddTaskForm'
import { TaskList } from './TaskList'

/** The Tasks tab: everything without an hour. */
export function TasksPage() {
  const now = useNow()
  const [selectedItem, setSelectedItem] = useState<DayItem | null>(null)
  const items = useDayItems()
  const createItem = useCreateItem()
  const setCompleted = useSetCompleted()

  return (
    <main className="tasks-page">
      <div className="tasks-page__content">
        <h1 className="page__title">Tasks</h1>
        <AddTaskForm
          onAdd={(title) => createItem.mutate({ type: 'task', title })}
          isSaving={createItem.isPending}
        />
        {createItem.isError && (
          <p className="status status--error">Could not add the task. Try again.</p>
        )}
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

      {selectedItem !== null && (
        <EditItem item={selectedItem} onClose={() => setSelectedItem(null)} />
      )}
    </main>
  )
}
