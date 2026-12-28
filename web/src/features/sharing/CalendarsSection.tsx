import { useState } from 'react'

import type { User } from '../../api/client'
import { personCssColor } from '../../components/sharing/personColor'
import type { VisibleCalendars } from '../../hooks/useVisibleCalendars'
import { t } from '../../language/language'
import { Sharing } from './Sharing'

type Props = {
  people: User[]
  visible: VisibleCalendars
  onToggleMine: () => void
  onShowPerson: (personId: number) => void
  onHidePerson: (personId: number) => void
}

/** Checkboxes: which calendars are laid on top of each other. */
export function CalendarsSection({
  people,
  visible,
  onToggleMine,
  onShowPerson,
  onHidePerson,
}: Props) {
  const [isSharing, setIsSharing] = useState(false)

  return (
    <section data-tour="calendars">
      <div className="sidebar__heading">
        <h2>{t('Calendars')}</h2>
        <button
          className="sidebar__add"
          type="button"
          onClick={() => setIsSharing(true)}
          aria-label={t('Share my calendar')}
        >
          +
        </button>
      </div>
      <label className="sidebar__item">
        <input type="checkbox" checked={visible.mine} onChange={onToggleMine} />
        <span className="sidebar__name">{t('My calendar')}</span>
      </label>
      {people.map((person) => {
        const isVisible = visible.ownerIds.includes(person.id)
        return (
          <label key={person.id} className="sidebar__item">
            <input
              type="checkbox"
              checked={isVisible}
              onChange={() => (isVisible ? onHidePerson(person.id) : onShowPerson(person.id))}
              style={{ accentColor: personCssColor(person) }}
            />
            <span className="sidebar__name">{person.username}</span>
          </label>
        )
      })}

      {isSharing && <Sharing onClose={() => setIsSharing(false)} />}
    </section>
  )
}
