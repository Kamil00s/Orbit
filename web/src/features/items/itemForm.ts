import type { ItemCreate, ItemType } from '../../api/client'
import { addDays, toDayString, toTimeString } from '../../components/calendar/days'

/** What the form holds. Everything is text, like in HTML inputs; empty text = not filled in. */
export type ItemForm = {
  type: ItemType
  title: string
  day: string // 2026-11-24
  startTime: string // 10:00
  endTime: string
}

export const EMPTY_FORM: ItemForm = { type: 'task', title: '', day: '', startTime: '', endTime: '' }

/** Clicked an hour in the calendar -> an event at that hour. */
export function formForTime(moment: Date): ItemForm {
  return {
    ...EMPTY_FORM,
    type: 'event',
    day: toDayString(moment),
    startTime: toTimeString(moment),
  }
}

/** Clicked the strip above the hours -> a task for that day. */
export function formForDay(day: Date): ItemForm {
  return { ...EMPTY_FORM, day: toDayString(day) }
}

/** Form -> data for the API. Local hours become UTC here (toISOString). */
export function buildItem(form: ItemForm): ItemCreate {
  const title = form.title.trim()
  if (form.type !== 'event') {
    return { type: form.type, title, due_at: form.day === '' ? null : form.day }
  }

  const start = new Date(`${form.day}T${form.startTime}`) // no "Z" at the end = local time
  return {
    type: form.type,
    title,
    starts_at: start.toISOString(),
    ends_at: form.endTime === '' ? null : endAfter(start, form).toISOString(),
  }
}

/** 22:00–01:00 means the end is on the next day. */
function endAfter(start: Date, form: ItemForm): Date {
  const end = new Date(`${form.day}T${form.endTime}`)
  return end > start ? end : addDays(end, 1)
}
