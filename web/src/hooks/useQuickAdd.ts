import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { createItem, parseQuickAdd } from '../api/client'
import { ITEMS_KEY } from './useItems'

/** What would be added from this sentence. Nothing is saved yet. */
export function useQuickAddPreview(text: string) {
  return useQuery({
    queryKey: ['quick-add', text],
    queryFn: () => parseQuickAdd(text),
    enabled: text !== '', // nothing typed -> don't ask
    placeholderData: keepPreviousData, // show the old answer until the new one comes: no flicker
  })
}

/** Reads the sentence once more and saves it: the preview may still be a few letters behind. */
export function useQuickAdd() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (text: string) => {
      const draft = await parseQuickAdd(text)
      await createItem(draft)
      return draft
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ITEMS_KEY }),
  })
}
