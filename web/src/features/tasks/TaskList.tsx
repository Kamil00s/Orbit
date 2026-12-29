import { useState } from 'react'

import type { DayItem } from '../../api/client'
import { ItemRow } from '../../components/item/ItemRow'
import { isDone } from '../../components/item/itemTime'
import { t } from '../../language/language'
import { doneTasks, groupTasks } from './groupTasks'

type Props = {
  items: DayItem[]
  now: Date
  onSelect: (item: DayItem) => void
  onToggle: (item: DayItem) => void
  onPlan: (item: DayItem) => void
  onDelete: (item: DayItem) => void
  onPostpone: (item: DayItem) => void
}

const LEAVING_TIME = 650 // ms; as long as the animations of .item-row--leaving in layout.css

/** All tasks in sections. Empty sections don't show. */
export function TaskList({ items, now, onSelect, onToggle, onPlan, onDelete, onPostpone }: Props) {
  const [leavingIds, setLeavingIds] = useState<number[]>([])

  /** Saves at once; only the row waits a moment, so that the animation can be seen. */
  function toggle(item: DayItem) {
    onToggle(item)
    if (isDone(item)) return
    setLeavingIds((ids) => [...ids, item.id])
    // a timer, not "animation ended": with animations turned off in the system that never comes
    setTimeout(() => setLeavingIds((ids) => ids.filter((id) => id !== item.id)), LEAVING_TIME)
  }

  if (items.length === 0) {
    return <p className="status">{t('No tasks yet. Add the first one above.')}</p>
  }

  const groups = groupTasks(items, now, leavingIds).filter((group) => group.items.length > 0)
  const done = doneTasks(items).filter((item) => !leavingIds.includes(item.id))

  function rows(rowItems: DayItem[]) {
    return (
      <ul className="item-list">
        {rowItems.map((item) => (
          <ItemRow
            key={item.id}
            item={item}
            onSelect={onSelect}
            isLeaving={isDone(item) && leavingIds.includes(item.id)}
            onToggle={toggle}
            onPlan={onPlan}
            onDelete={onDelete}
            onPostpone={onPostpone}
          />
        ))}
      </ul>
    )
  }

  return (
    <>
      {groups.length === 0 && <p className="status">{t('All done.')}</p>}
      {groups.map((group) => (
        <section key={group.name}>
          <h2 className="tasks-page__group">{group.name}</h2>
          {rows(group.items)}
        </section>
      ))}
      {done.length > 0 && (
        // <details> is the browser's own "click to unfold"
        <details className="tasks-page__done">
          <summary>{t('Done ({count})', { count: done.length })}</summary>
          {rows(done)}
        </details>
      )}
    </>
  )
}
