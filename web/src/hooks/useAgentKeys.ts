import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  createAgentKey,
  deleteAgentKey,
  fetchAgentKeys,
  updateAgentKey,
  type AgentKeyWrite,
} from '../api/client'

const AGENT_KEYS = ['agent-keys']

/** Keys of my AI agents. */
export function useAgentKeys() {
  return useQuery({ queryKey: AGENT_KEYS, queryFn: fetchAgentKeys })
}

/** The new key is only in this mutation's `data`: it disappears when the window is closed. */
export function useCreateAgentKey() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createAgentKey,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: AGENT_KEYS }),
  })
}

export function useUpdateAgentKey() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: AgentKeyWrite }) => updateAgentKey(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: AGENT_KEYS }),
  })
}

export function useDeleteAgentKey() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: deleteAgentKey,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: AGENT_KEYS }),
  })
}
