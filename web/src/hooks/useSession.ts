import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { fetchMe, login, logout } from '../api/client'
import { turnOffPush } from '../api/pushDevice'

export const ME_KEY = ['me']

/** Who is logged in. A 401 error here means "nobody" -> show the login screen. */
export function useMe() {
  return useQuery({ queryKey: ME_KEY, queryFn: fetchMe })
}

export function useLogin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: login,
    // the cookie is set now -> ask /me again; the app switches to the calendar by itself
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ME_KEY }),
  })
}

export function useLogout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      // otherwise reminders of this person would still come to this browser
      await turnOffPush()
      await logout()
    },
    // forget all data from the server and fetch again -> /me gives 401 -> login screen
    onSuccess: () => queryClient.resetQueries(),
  })
}
