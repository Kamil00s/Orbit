import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { fetchAgentKey, renewAgentKey, turnOffAgentKey } from '../api/client'

const AGENT_KEY = ['agent-key']

/** Whether an AI agent has a key to my calendar. */
export function useAgentKey() {
  return useQuery({ queryKey: AGENT_KEY, queryFn: fetchAgentKey })
}

/** The new key is only in this mutation's `data`: it disappears when the window is closed. */
export function useRenewAgentKey() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: renewAgentKey,
    onSuccess: () => queryClient.setQueryData(AGENT_KEY, { is_on: true }),
  })
}

export function useTurnOffAgentKey() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: turnOffAgentKey,
    onSuccess: () => queryClient.setQueryData(AGENT_KEY, { is_on: false }),
  })
}
