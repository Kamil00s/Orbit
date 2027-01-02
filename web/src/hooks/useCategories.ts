import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  createCategory,
  deleteCategory,
  fetchCategories,
  fetchSuggestedCategories,
  setCategoryCountdown,
  updateCategory,
  type CategoryWrite,
} from '../api/client'
import { ITEMS_KEY } from './useItems'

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

/** Counts down to everything in the category, or stops. */
export function useSetCategoryCountdown() {
  return useMutation({
    mutationFn: ({ id, inCountdown }: { id: number; inCountdown: boolean }) =>
      setCategoryCountdown(id, inCountdown),
    onSuccess: useRefreshCategories(),
  })
}

export function useDeleteCategory() {
  return useMutation({ mutationFn: deleteCategory, onSuccess: useRefreshCategories() })
}
