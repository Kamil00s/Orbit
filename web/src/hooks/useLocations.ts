import { useQuery } from '@tanstack/react-query'

import { fetchLocations } from '../api/client'

/** My most frequent locations. Asked again every time the item window opens. */
export function useLocations() {
  return useQuery({ queryKey: ['locations'], queryFn: fetchLocations })
}
