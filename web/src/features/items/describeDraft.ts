import type { ItemCreate } from '../../api/client'
import { fromDayString, shortDay, toTimeString } from '../../components/calendar/days'
import { ITEM_TYPES } from '../../components/item/itemTypes'
import { repeatText } from '../../components/item/repeat'

/** What quick add understood: "Event · gym · Wed 25 Nov, 07:00 · every week on Mon, Wed" */
export function describeDraft(draft: ItemCreate): string {
  const parts = [ITEM_TYPES[draft.type ?? 'task'].label, draft.title]
  if ('starts_at' in draft) {
    const start = new Date(draft.starts_at)
    const end = draft.ends_at ? `–${toTimeString(new Date(draft.ends_at))}` : ''
    parts.push(`${shortDay(start)}, ${toTimeString(start)}${end}`)
    if (draft.repeat) parts.push(repeatText(draft.repeat))
  } else {
    parts.push(draft.due_at ? shortDay(fromDayString(draft.due_at)) : 'no date')
  }
  return parts.join(' · ')
}
