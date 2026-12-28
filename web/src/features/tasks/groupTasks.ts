import type { DayItem } from '../../api/client'
import { toDayString } from '../../components/calendar/days'
import { isDone } from '../../components/item/itemTime'
import { t } from '../../language/language'

export type TaskGroup = { name: string; items: DayItem[] }

/** Splits items into sections. A task not done in time simply moves to Today (SPEC.md, section 6). */
export function groupTasks(items: DayItem[], now: Date): TaskGroup[] {
  const today = toDayString(now)
  const open = items.filter((item) => !isDone(item))
  // Days like '2026-11-24' can be compared as text: the year goes first, then month, then day
  return [
    { name: t('Today'), items: open.filter((item) => item.due_at !== null && item.due_at <= today) },
    { name: t('Upcoming'), items: open.filter((item) => item.due_at !== null && item.due_at > today) },
    { name: t('No date'), items: open.filter((item) => item.due_at === null) },
  ]
}

/** Finished items, the latest first. */
export function doneTasks(items: DayItem[]): DayItem[] {
  return items
    .filter(isDone)
    .sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? ''))
}
