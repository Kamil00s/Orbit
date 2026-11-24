import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  createCategory,
  deleteCategory,
  fetchCategories,
  updateCategory,
  type CategoryWrite,
} from '../api/client'
import { ITEMS_KEY } from './useItems'

const CATEGORIES_KEY = ['categories']

export function useCategories() {
  return useQuery({ queryKey: CATEGORIES_KEY, queryFn: fetchCategories })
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

export function useDeleteCategory() {
  return useMutation({ mutationFn: deleteCategory, onSuccess: useRefreshCategories() })
}
