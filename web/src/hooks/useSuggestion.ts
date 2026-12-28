import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { answerSuggestion, fetchSuggestion, type SuggestionAnswer } from '../api/client'
import { ITEMS_KEY } from './useItems'

// Not under 'items': there every answer is a list, and this is one task or null
const SUGGESTION_KEY = ['suggestion']

/** One task without a day that the server picked for today. */
export function useSuggestion() {
  return useQuery({ queryKey: SUGGESTION_KEY, queryFn: fetchSuggestion })
}

export function useAnswerSuggestion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, answer }: { id: number; answer: SuggestionAnswer }) =>
      answerSuggestion(id, answer),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: SUGGESTION_KEY })
      await queryClient.invalidateQueries({ queryKey: ITEMS_KEY })
    },
  })
}
