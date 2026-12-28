import { useState } from 'react'

import { FormLine } from '../../components/ui/FormLine'
import { Icon } from '../../components/ui/Icon'
import { MapLink } from '../../components/ui/MapLink'
import { useDebounced } from '../../hooks/useDebounced'
import { usePlaces } from '../../hooks/usePlaces'
import { t } from '../../language/language'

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
  let shown: string[] = [] // a place is already chosen -> nothing to suggest
  if (isTyping) shown = [...new Set([...matching, ...places])]
  else if (typed === '') shown = suggestions

  function change(location: string, byTyping: boolean) {
    setIsTyping(byTyping)
    onChange(location)
  }

  return (
    <FormLine sign={<Icon name="place" />}>
      <input
        className="input form-line__wide"
        value={value}
        onChange={(event) => change(event.target.value, true)}
        placeholder={t('Address, city…')}
        aria-label={t('Location')}
        maxLength={200}
      />
      {shown.length > 0 && (
        <div className="form-suggestions" role="group" aria-label={t('Suggested locations')}>
          {shown.map((location) => (
            <button
              key={location}
              className="pill"
              type="button"
              onClick={() => change(location, false)}
            >
              {location}
            </button>
          ))}
        </div>
      )}
      {typed !== '' && (
        <p className="form-note">
          <MapLink location={typed}>{t('Open in maps')}</MapLink>
          {isTyping && places.length > 0 && <span>{t('Addresses © OpenStreetMap')}</span>}
        </p>
      )}
    </FormLine>
  )
}
