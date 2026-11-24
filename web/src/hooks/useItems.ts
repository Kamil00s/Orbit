import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { createItem, deleteItem, fetchItemsBetween, fetchUndatedItems } from '../api/client'
import { addDays, toDayString } from '../components/calendar/days'

// The query key is the name of this data in TanStack Query's cache. All item keys start with
// 'items', so invalidating ['items'] refreshes every list at once.
const ITEMS_KEY = ['items']

/** Items of one week. Every week has its own key, so a visited week is remembered. */
export function useWeekItems(monday: Date) {
  const firstDay = toDayString(monday)
  const lastDay = toDayString(addDays(monday, 6))
  return useQuery({
    queryKey: [...ITEMS_KEY, 'week', firstDay],
    queryFn: () => fetchItemsBetween(firstDay, lastDay),
  })
}

/** Things without any date. */
export function useUndatedItems() {
  return useQuery({ queryKey: [...ITEMS_KEY, 'undated'], queryFn: fetchUndatedItems })
}

/** Adding an item. After success the lists are marked stale, so they refetch themselves. */
export function useCreateItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createItem,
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
