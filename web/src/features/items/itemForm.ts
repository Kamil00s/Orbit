import type { Item, ItemCreate, ItemType, SuggestionCreate } from '../../api/client'
import { addDays, toDayString, toTimeString } from '../../components/calendar/days'
import { isTimed } from '../../components/item/itemTime'

/** What the form holds. Everything is text, like in HTML inputs; empty text = not filled in. */
export type ItemForm = {
  type: ItemType
  title: string
  categoryId: string // id as text, because <select> holds text
  personId: string // whose calendar to put it in; empty = mine
  day: string // 2026-11-24
  startTime: string // 10:00
  endTime: string
}

export const EMPTY_FORM: ItemForm = {
  type: 'task',
  title: '',
  categoryId: '',
  personId: '',
  day: '',
  startTime: '',
  endTime: '',
}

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

/** Clicked an existing item -> the form filled with what it has now. */
export function formForItem(item: Item): ItemForm {
  const form = {
    ...EMPTY_FORM,
    type: item.type,
    title: item.title,
    categoryId: item.category === null ? '' : String(item.category.id),
  }
  if (!isTimed(item)) return { ...form, day: item.due_at ?? '' }

  const start = new Date(item.starts_at)
  return {
    ...form,
    day: toDayString(start),
    startTime: toTimeString(start),
    endTime: item.ends_at === null ? '' : toTimeString(new Date(item.ends_at)),
  }
}

/** Form -> data for the API. */
export function buildItem(form: ItemForm): ItemCreate {
  const common = {
    title: form.title.trim(),
    category_id: form.categoryId === '' ? null : Number(form.categoryId),
  }
  if (form.type !== 'event') {
    return { ...common, type: form.type, due_at: form.day === '' ? null : form.day }
  }
  return { ...common, type: form.type, ...buildTimes(form) }
}

/** Form -> a suggestion for someone else's calendar. */
export function buildSuggestion(form: ItemForm): SuggestionCreate {
  return { title: form.title.trim(), ...buildTimes(form) }
}

/** Local hours become UTC here (toISOString). */
function buildTimes(form: ItemForm) {
  const start = new Date(`${form.day}T${form.startTime}`) // no "Z" at the end = local time
  return {
    starts_at: start.toISOString(),
    ends_at: form.endTime === '' ? null : endAfter(start, form).toISOString(),
  }
}

/** 22:00–01:00 means the end is on the next day. */
function endAfter(start: Date, form: ItemForm): Date {
  const end = new Date(`${form.day}T${form.endTime}`)
  return end > start ? end : addDays(end, 1)
}
