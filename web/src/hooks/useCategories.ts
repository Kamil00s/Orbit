import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  createCategory,
  deleteCategory,
  fetchCategories,
  fetchSuggestedCategories,
  setCategoryCountdown,
  updateCategory,
  type Category,
  type CategoryWrite,
} from '../api/client'
import { COUNTDOWN_CHANGE, ITEMS_KEY } from './useItems'

export const CATEGORIES_KEY = ['categories']

export function useCategories() {
  return useQuery({ queryKey: CATEGORIES_KEY, queryFn: fetchCategories })
}

/** Asked again when the title stops changing for a moment. */
export function useSuggestedCategories(title: string) {
  return useQuery({
    queryKey: [...CATEGORIES_KEY, 'suggested', title],
    queryFn: () => fetchSuggestedCategories(title),
    placeholderData: keepPreviousData, // the old ones stay until the new ones come: no flicker
  })
}

/** Refreshes categories, and items too: every item carries its category's name and color. */
function useRefreshCategories() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY }),
      queryClient.invalidateQueries({ queryKey: ITEMS_KEY }),
    ])
}

export function useCreateCategory() {
  return useMutation({ mutationFn: createCategory, onSuccess: useRefreshCategories() })
}

export function useUpdateCategory() {
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: CategoryWrite }) => updateCategory(id, data),
    onSuccess: useRefreshCategories(),
  })
}

/** Counts down to everything in the category, or stops. Works like useSetItemCountdown. */
export function useSetCategoryCountdown() {
  const queryClient = useQueryClient()
  const refresh = useRefreshCategories()
  return useMutation({
    mutationKey: COUNTDOWN_CHANGE,
    scope: { id: 'countdown' },
    mutationFn: ({ id, inCountdown }: { id: number; inCountdown: boolean }) =>
      setCategoryCountdown(id, inCountdown),
    onMutate: async ({ id, inCountdown }) => {
      await queryClient.cancelQueries({ queryKey: CATEGORIES_KEY })
      queryClient.setQueryData<Category[]>(CATEGORIES_KEY, (categories) =>
        categories?.map((one) => (one.id === id ? { ...one, in_countdown: inCountdown } : one)),
      )
    },
    onSettled: () => {
      if (queryClient.isMutating({ mutationKey: COUNTDOWN_CHANGE }) > 1) return
      return refresh()
    },
  })
}

export function useDeleteCategory() {
  return useMutation({ mutationFn: deleteCategory, onSuccess: useRefreshCategories() })
}
