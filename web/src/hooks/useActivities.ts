import { useQuery } from '@tanstack/react-query'

import { fetchActivities } from '../api/client'

/** Statistics. Asked again every time the Stats tab opens, so they match the calendar. */
export function useActivities() {
  return useQuery({ queryKey: ['activities'], queryFn: fetchActivities })
}
