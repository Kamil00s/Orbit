import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { fetchFeed, renewFeed, turnOffFeed } from '../api/client'

const FEED_KEY = ['calendar-feed']

/** The secret link for calendar apps. */
export function useFeed() {
  return useQuery({ queryKey: FEED_KEY, queryFn: fetchFeed })
}

export function useRenewFeed() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: renewFeed,
    onSuccess: (feed) => queryClient.setQueryData(FEED_KEY, feed), // the answer is the new link
  })
}

export function useTurnOffFeed() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: turnOffFeed,
    onSuccess: () => queryClient.setQueryData(FEED_KEY, { path: null }),
  })
}
