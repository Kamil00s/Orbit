import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { acceptInvitation, declineInvitation, fetchInvitations } from '../api/client'
import { ITEMS_KEY } from './useItems'
import { EVERY_MINUTE } from './useSharing'

const INVITATIONS_KEY = ['invitations']

/** Invitations come from other people, so we ask again every minute. */
export function useInvitations() {
  return useQuery({
    queryKey: INVITATIONS_KEY,
    queryFn: fetchInvitations,
    refetchInterval: EVERY_MINUTE,
  })
}

/** An answer moves the event between the invitations and the calendar. */
function useRefreshInvitations() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all(
      [INVITATIONS_KEY, ITEMS_KEY].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
    )
}

// onSettled, not onSuccess: also after an error the list may be outdated
// (e.g. the event has just been deleted)
export function useAcceptInvitation() {
  return useMutation({ mutationFn: acceptInvitation, onSettled: useRefreshInvitations() })
}

export function useDeclineInvitation() {
  return useMutation({ mutationFn: declineInvitation, onSettled: useRefreshInvitations() })
}
