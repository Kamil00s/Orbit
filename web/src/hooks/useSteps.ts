import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  createItem,
  fetchSteps,
  fetchSuggestedSteps,
  parseQuickAdd,
  type Item,
  type SuggestedStep,
} from '../api/client'
import { LANGUAGE } from '../language/language'
import { ITEMS_KEY } from './useItems'

/** Steps of an item. The key starts with 'items', so ticking a step works as in every list. */
export function useSteps(id: number) {
  return useQuery({ queryKey: [...ITEMS_KEY, 'steps', id], queryFn: () => fetchSteps(id) })
}

export function useSuggestedSteps(id: number) {
  return useQuery({
    queryKey: ['suggested-steps', id],
    queryFn: () => fetchSuggestedSteps(id, LANGUAGE),
  })
}

/** Adds a step from a sentence: "read chapter 1 by Friday" gets its day. */
export function useAddStep(parent: Item) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (text: string) => {
      const draft = await parseQuickAdd(text)
      // With an hour it would be an event, and a step has at most a day -> just the text
      const step = 'starts_at' in draft ? { title: text } : draft
      const category_id = step.category_id ?? parent.category?.id ?? null
      return createItem({ ...step, type: 'task', category_id, parent_id: parent.id })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ITEMS_KEY }),
  })
}

/** Adds the suggested steps, one after another, so they keep their order. */
export function useAddSuggestedSteps(parent: Item) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (steps: SuggestedStep[]) => {
      const common = { type: 'task', category_id: parent.category?.id, parent_id: parent.id } as const
      for (const step of steps) await createItem({ ...common, ...step })
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ITEMS_KEY }),
  })
}
