import type { DayItem } from '../../api/client'
import { ItemRow } from '../../components/item/ItemRow'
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

/** All tasks in sections. Empty sections don't show. */
export function TaskList({ items, now, onSelect, onToggle, onPlan, onDelete, onPostpone }: Props) {
  if (items.length === 0) {
    return <p className="status">{t('No tasks yet. Add the first one above.')}</p>
  }

  const groups = groupTasks(items, now).filter((group) => group.items.length > 0)
  const done = doneTasks(items)

  function rows(rowItems: DayItem[]) {
    return (
      <ul className="item-list">
        {rowItems.map((item) => (
          <ItemRow
            key={item.id}
            item={item}
            onSelect={onSelect}
            onToggle={onToggle}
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
