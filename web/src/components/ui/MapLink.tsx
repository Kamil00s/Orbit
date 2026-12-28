import type { ReactNode } from 'react'

type Props = { location: string; children: ReactNode }

/** Opens the location in Google Maps. Nothing is sent there before the click. */
export function MapLink({ location, children }: Props) {
  // encodeURIComponent: spaces, commas and & can't stand in an address as they are
  const query = encodeURIComponent(location)
  return (
    <a
      className="map-link"
      href={`https://www.google.com/maps/search/?api=1&query=${query}`}
      target="_blank"
      rel="noreferrer" // the map doesn't learn from which page we came
    >
      {children}
    </a>
  )
}
