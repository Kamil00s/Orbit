import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  createItem,
  deleteItem,
  fetchDayItems,
  fetchItemsBetween,
  setCompleted,
  updateItem,
  type DayItem,
  type ItemCreate,
} from '../api/client'
import { toDayString } from '../components/calendar/days'

// The query key is the name of this data in TanStack Query's cache. All item keys start with
// 'items', so invalidating ['items'] refreshes every list at once.
export const ITEMS_KEY = ['items']
const DAY_ITEMS_KEY = [...ITEMS_KEY, 'without-hours']

/** Items on these days. Every range has its own key, so a visited week is remembered. */
export function useItemsBetween(first: Date, last: Date) {
  const firstDay = toDayString(first)
  const lastDay = toDayString(last)
  return useQuery({
    queryKey: [...ITEMS_KEY, 'between', firstDay, lastDay],
    queryFn: () => fetchItemsBetween(firstDay, lastDay),
  })
}

/** Everything without an hour (the Tasks tab). */
export function useDayItems() {
  return useQuery({ queryKey: DAY_ITEMS_KEY, queryFn: fetchDayItems })
}

/** Adding an item. After success the lists are marked stale, so they refetch themselves. */
export function useCreateItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createItem,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ITEMS_KEY }),
  })
}

export function useUpdateItem() {
  const queryClient = useQueryClient()
  return useMutation({
    // mutationFn takes one argument, so id and data come together in one object
    mutationFn: ({ id, data }: { id: number; data: ItemCreate }) => updateItem(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ITEMS_KEY }),
  })
}

export function useDeleteItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: deleteItem,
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
      await queryClient.cancelQueries({ queryKey: DAY_ITEMS_KEY }) // its answer would be outdated
      const previous = queryClient.getQueryData<DayItem[]>(DAY_ITEMS_KEY)
      const completedAt = completed ? new Date().toISOString() : null
      queryClient.setQueryData<DayItem[]>(DAY_ITEMS_KEY, (items) =>
        items?.map((item) => (item.id === id ? { ...item, completed_at: completedAt } : item)),
      )
      return { previous } // onError gets this as `context`
    },
    onError: (_error, _variables, context) => {
      queryClient.setQueryData(DAY_ITEMS_KEY, context?.previous)
    },
    // either way, ask the server for the truth
    onSettled: () => queryClient.invalidateQueries({ queryKey: ITEMS_KEY }),
  })
}
