import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  createItem,
  deleteItem,
  deleteOccurrence,
  fetchCountdown,
  fetchDayItems,
  fetchItemsBetween,
  restoreOccurrence,
  searchItems,
  setCompleted,
  setItemCountdown,
  setParent,
  updateItem,
  updateOccurrence,
  type DayItem,
  type Item,
  type ItemCreate,
  type Scope,
  type TimedItem,
} from '../api/client'
import { toDayString } from '../components/calendar/days'
import { isTimed, itemKey, occurrenceDay } from '../components/item/itemTime'

// The query key is the name of this data in TanStack Query's cache. All item keys start with
// 'items', so invalidating ['items'] refreshes every list at once.
export const ITEMS_KEY = ['items']
const DAY_ITEMS_KEY = [...ITEMS_KEY, 'without-hours']
const BETWEEN_KEY = [...ITEMS_KEY, 'between'] // beginning of the key of every calendar range

/** Items on these days. Every range has its own key, so a visited week is remembered. */
export function useItemsBetween(first: Date, last: Date) {
  const firstDay = toDayString(first)
  const lastDay = toDayString(last)
  return useQuery({
    queryKey: [...BETWEEN_KEY, firstDay, lastDay],
    queryFn: () => fetchItemsBetween(firstDay, lastDay),
  })
}

/** Everything without an hour (the Tasks tab). */
export function useDayItems() {
  return useQuery({ queryKey: DAY_ITEMS_KEY, queryFn: fetchDayItems })
}

/** What was chosen for the countdown, the nearest first. Asked every minute, so an event that
 * has just started goes away by itself. */
export function useCountdown() {
  return useQuery({
    queryKey: [...ITEMS_KEY, 'countdown'],
    queryFn: fetchCountdown,
    refetchInterval: 60_000,
  })
}

// All clicks on countdown tiles, items and categories, have this name
export const COUNTDOWN_CHANGE = ['countdown-change']

/** Pins one item to the countdown, or unpins it. Optimistic, like ticking a task below. */
export function useSetItemCountdown() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationKey: COUNTDOWN_CHANGE,
    scope: { id: 'countdown' }, // requests go one after another, so the last click wins
    mutationFn: ({ id, inCountdown }: { id: number; inCountdown: boolean }) =>
      setItemCountdown(id, inCountdown),
    onMutate: async ({ id, inCountdown }) => {
      await queryClient.cancelQueries({ queryKey: ITEMS_KEY }) // its answer would be outdated
      queryClient.setQueriesData<Item[]>({ queryKey: ITEMS_KEY }, (items) =>
        items?.map((item) => (item.id === id ? { ...item, in_countdown: inCountdown } : item)),
      )
    },
    onSettled: () => {
      // More clicks are waiting: the server doesn't know them yet, so its answer would undo them
      // for a moment. Only the last one asks for the truth, also after an error.
      if (queryClient.isMutating({ mutationKey: COUNTDOWN_CHANGE }) > 1) return
      return Promise.all(
        [ITEMS_KEY, ['categories']].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      )
    },
  })
}

/** Finds items by a text. The key starts with 'items', so an edited result refreshes itself. */
export function useSearchItems(text: string) {
  return useQuery({
    queryKey: [...ITEMS_KEY, 'search', text],
    queryFn: () => searchItems(text),
    enabled: text !== '', // nothing typed -> don't ask
    placeholderData: keepPreviousData, // the old results stay until the new ones come: no flicker
  })
}

/** Adding an item. After success the lists are marked stale, so they refetch themselves. */
export function useCreateItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createItem,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ITEMS_KEY }),
  })
}

type Update = { item: Item; data: ItemCreate; scope: Scope }

/** A repeating event has its own address, because we must say which occurrence we mean. */
function sendUpdate({ item, data, scope }: Update): Promise<Item> {
  const day = occurrenceDay(item)
  return day === null ? updateItem(item.id, data) : updateOccurrence(item.id, day, scope, data)
}

/** A task that is becoming an event: what they have in common, and nothing more yet. */
function newEvent(task: DayItem): Omit<TimedItem, 'starts_at'> {
  const { id, title, category, notes, in_countdown, steps, created_at } = task
  return {
    id,
    title,
    category,
    notes,
    in_countdown,
    steps,
    created_at,
    type: 'event',
    ends_at: null,
    all_day: false,
    location: null,
    repeat: null,
    occurrence_day: null,
    guests: [],
    invited_by: null,
  }
}

/** How the item will look after the change. An event changed into a task waits for the server. */
export function applyChange(item: Item, data: ItemCreate): Item {
  if ('starts_at' in data) {
    const { title, starts_at, ends_at = null, all_day = false } = data
    const { location = null, notes = null } = data
    const event = isTimed(item) ? item : newEvent(item)
    return { ...event, title, starts_at, ends_at, all_day, location, notes }
  }
  if (!isTimed(item)) {
    return { ...item, title: data.title, notes: data.notes ?? null, due_at: data.due_at ?? null }
  }
  return item
}

/** Optimistic, like ticking a task below: a dragged item must not jump back for a moment. */
export function useUpdateItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: sendUpdate,
    onMutate: async ({ item, data }) => {
      await queryClient.cancelQueries({ queryKey: BETWEEN_KEY })
      // "Queries", not "Query": the item can be in a remembered week and in a remembered month
      const previous = queryClient.getQueriesData<Item[]>({ queryKey: BETWEEN_KEY })
      queryClient.setQueriesData<Item[]>({ queryKey: BETWEEN_KEY }, (items) =>
        items?.map((old) => (itemKey(old) === itemKey(item) ? applyChange(old, data) : old)),
      )
      return { previous }
    },
    onError: (_error, _variables, context) => {
      for (const [queryKey, items] of context?.previous ?? []) {
        queryClient.setQueryData(queryKey, items)
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ITEMS_KEY }),
  })
}

export function useDeleteItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ item, scope }: { item: Item; scope: Scope }) => {
      const day = occurrenceDay(item)
      return day === null ? deleteItem(item.id) : deleteOccurrence(item.id, day, scope)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ITEMS_KEY }),
  })
}

/** Undo after deleting one occurrence: its day simply stops being skipped. */
export function useRestoreOccurrence() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, day }: { id: number; day: string }) => restoreOccurrence(id, day),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ITEMS_KEY }),
  })
}

type Restore = { data: ItemCreate; wasDone: boolean; inCountdown: boolean | null; stepIds: number[] }

/** Undo after deleting: the server adds the same thing again, so it gets a new id. Its steps
 * were not deleted, only left alone, so they are put back under it. */
export function useRestoreItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ data, wasDone, inCountdown, stepIds }: Restore) => {
      const item = await createItem(data)
      if (wasDone) await setCompleted(item.id, true)
      if (inCountdown !== null) await setItemCountdown(item.id, true)
      for (const stepId of stepIds) await setParent(stepId, item.id)
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ITEMS_KEY }),
  })
}

/**
 * Ticking a task. Optimistic update: we change the list in memory at once, before the server
 * answers. If the server refuses, we put the remembered old list back.
 */
export function useSetCompleted() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, completed }: { id: number; completed: boolean }) =>
      setCompleted(id, completed),
    onMutate: async ({ id, completed }) => {
      await queryClient.cancelQueries({ queryKey: ITEMS_KEY }) // its answer would be outdated
      // the task can be in the Tasks tab and in several remembered weeks and months
      const previous = queryClient.getQueriesData<Item[]>({ queryKey: ITEMS_KEY })
      const completedAt = completed ? new Date().toISOString() : null
      queryClient.setQueriesData<Item[]>({ queryKey: ITEMS_KEY }, (items) =>
        items?.map((item) =>
          item.id === id && !isTimed(item) ? { ...item, completed_at: completedAt } : item,
        ),
      )
      return { previous } // onError gets this as `context`
    },
    onError: (_error, _variables, context) => {
      for (const [queryKey, items] of context?.previous ?? []) {
        queryClient.setQueryData(queryKey, items)
      }
    },
    // either way, ask the server for the truth
    onSettled: () => queryClient.invalidateQueries({ queryKey: ITEMS_KEY }),
  })
}
