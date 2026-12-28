import { useQuery } from '@tanstack/react-query'

import { searchPlaces } from '../api/client'

const MIN_LENGTH = 3 // shorter text matches half of the world

/** Real addresses and cities for the typed text. Only a help, so an error means "none". */
export function usePlaces(text: string): string[] {
  const places = useQuery({
    queryKey: ['places', text],
    queryFn: () => searchPlaces(text),
    enabled: text.length >= MIN_LENGTH,
    staleTime: Infinity, // addresses don't change: never ask twice about the same text
    retry: false,
  })
  return places.data ?? []
}
