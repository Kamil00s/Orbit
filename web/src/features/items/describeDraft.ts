import type { Category, ItemCreate } from '../../api/client'
import { fromDayString, shortDay, startOfDay, toTimeString } from '../../components/calendar/days'
import { ITEM_TYPES } from '../../components/item/itemTypes'
import { repeatText } from '../../components/item/repeat'
import { t } from '../../language/language'

/** The day on which the calendar will show it. Null = it has no date. */
export function draftDay(draft: ItemCreate): Date | null {
  if ('starts_at' in draft) return startOfDay(new Date(draft.starts_at))
  return draft.due_at ? fromDayString(draft.due_at) : null
}

/** What quick add understood: "Event · gym · Wed 25 Nov, 07:00 · every week on Mon, Wed · Sport" */
export function describeDraft(draft: ItemCreate, categories: Category[]): string {
  const parts = [ITEM_TYPES[draft.type ?? 'task'].label, draft.title]
  if ('starts_at' in draft) {
    const start = new Date(draft.starts_at)
    const end = draft.ends_at ? `–${toTimeString(new Date(draft.ends_at))}` : ''
    parts.push(`${shortDay(start)}, ${toTimeString(start)}${end}`)
    if (draft.repeat) parts.push(repeatText(draft.repeat))
  } else {
    parts.push(draft.due_at ? shortDay(fromDayString(draft.due_at)) : t('no date'))
  }
  const category = categories.find(({ id }) => id === draft.category_id)
  if (category) parts.push(category.name)
  return parts.join(' · ')
}
