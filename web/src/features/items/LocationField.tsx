import { useState } from 'react'

import { FormRow } from '../../components/ui/FormRow'
import { MapLink } from '../../components/ui/MapLink'
import { useDebounced } from '../../hooks/useDebounced'
import { usePlaces } from '../../hooks/usePlaces'

type Props = {
  value: string // empty = no location
  suggestions: string[] // where my events usually are
  onChange: (location: string) => void
}

/** Where: an address, a city or any text. Suggests places used before and real addresses. */
export function LocationField({ value, suggestions, onChange }: Props) {
  // We search only while someone types: opening an event doesn't send its location anywhere
  const [isTyping, setIsTyping] = useState(false)
  const typed = value.trim()
  const places = usePlaces(useDebounced(isTyping ? typed : ''))

  const matching = suggestions.filter((place) => place.toLowerCase().includes(typed.toLowerCase()))
  // a Set has no repetitions: an address can be both used before and found
  const shown = isTyping ? [...new Set([...matching, ...places])] : suggestions

  function change(location: string, byTyping: boolean) {
    setIsTyping(byTyping)
    onChange(location)
  }

  return (
    <>
      <FormRow label="Location">
        <input
          className="input"
          value={value}
          onChange={(event) => change(event.target.value, true)}
          placeholder="Address, city…"
          maxLength={200}
        />
      </FormRow>
      {shown.length > 0 && (
        <div className="form-suggestions" role="group" aria-label="Suggested locations">
          {shown.map((location) => (
            <button
              key={location}
              className="pill"
              type="button"
              aria-pressed={location === value} // highlighted by CSS
              onClick={() => change(location, false)}
            >
              {location}
            </button>
          ))}
        </div>
      )}
      {typed !== '' && (
        <p className="form-note">
          <MapLink location={typed}>Open in maps</MapLink>
          {isTyping && places.length > 0 && <span>Addresses © OpenStreetMap</span>}
        </p>
      )}
    </>
  )
}
