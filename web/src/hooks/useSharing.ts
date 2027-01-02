import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  createShare,
  deleteShare,
  fetchGivenShares,
  fetchReceivedShares,
  fetchSharedEvents,
  type SharedEvent,
  type TimedItem,
  type User,
} from '../api/client'
import { toDayString } from '../components/calendar/days'
import { ITEMS_KEY } from './useItems'

const SHARES_KEY = ['shares']
export const EVERY_MINUTE = 60_000

export function useGivenShares() {
  return useQuery({ queryKey: [...SHARES_KEY, 'given'], queryFn: fetchGivenShares })
}

export function useReceivedShares() {
  return useQuery({ queryKey: [...SHARES_KEY, 'received'], queryFn: fetchReceivedShares })
}

/** Everyone connected with me by sharing, in either direction. Only they can be invited. */
export function useConnectedPeople(): User[] {
  const given = useGivenShares()
  const received = useReceivedShares()
  const people = [...(given.data ?? []), ...(received.data ?? [])].map((share) => share.user)
  // someone can be on both lists: keep only the first time they appear
  return people.filter((person, index) => people.findIndex(({ id }) => id === person.id) === index)
}

/** Someone else's event in the shape the calendar draws, with a note whose it is. */
function toTimedItem(event: SharedEvent, owner: User): TimedItem {
  return {
    ...event,
    category: null,
    notes: null, steps: [], // private: only guests see them
    in_countdown: false,
    repeat: null,
    guests: [],
    invited_by: null,
    sharedBy: owner,
  }
}

/**
 * Events of several people on these days. useQueries = useQuery for a list:
 * each person's calendar is loaded and remembered separately.
 */
export function useSharedEvents(owners: User[], first: Date, last: Date) {
  const firstDay = toDayString(first)
  const lastDay = toDayString(last)
  const results = useQueries({
    queries: owners.map((owner) => ({
      queryKey: [...ITEMS_KEY, 'shared', owner.id, firstDay, lastDay],
      queryFn: () => fetchSharedEvents(owner.id, firstDay, lastDay),
    })),
  })
  return {
    // results are in the same order as owners
    events: results.flatMap((result, index) =>
      (result.data ?? []).map((event) => toTimedItem(event, owners[index])),
    ),
    isError: results.some((result) => result.isError),
  }
}

/** Refreshes everything that sharing touches: shares and the calendar itself. */
function useRefreshSharing() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all(
      [SHARES_KEY, ITEMS_KEY].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    )
}

export function useCreateShare() {
  return useMutation({ mutationFn: createShare, onSuccess: useRefreshSharing() })
}

export function useDeleteShare() {
  return useMutation({ mutationFn: deleteShare, onSuccess: useRefreshSharing() })
}
