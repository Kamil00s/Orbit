import { useState } from 'react'

import type { Item } from '../../api/client'
import { addDays, startOfDay } from '../../components/calendar/days'
import { CategoryDot } from '../../components/category/CategoryDot'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { useItemsBetween } from '../../hooks/useItems'
import { useNow } from '../../hooks/useNow'
import { t } from '../../language/language'
import { SelectedItem } from '../calendar/SelectedItem'
import { nextEvents, whenText } from './nextEvents'

const DAYS_AHEAD = 90
const SHOWN = 3

/** The nearest events in the sidebar. A click opens one, like in the calendar. */
export function NextEvents({ onDeleted }: { onDeleted: (item: Item) => void }) {
  const now = useNow()
  const today = startOfDay(now)
  const items = useItemsBetween(today, addDays(today, DAYS_AHEAD))
  const [selected, setSelected] = useState<Item | null>(null)
  const events = nextEvents(items.data ?? [], now, SHOWN)

  return (
    <section data-tour="next-events">
      <div className="sidebar__heading">
        <h2>{t('Next events')}</h2>
      </div>
      {items.isPending && <div className="skeleton" />}
      {items.isError && <ErrorMessage error={items.error} />}
      {items.isSuccess && events.length === 0 && (
        <p className="status sidebar__empty">{t('Nothing planned.')}</p>
      )}
      {events.map((event) => (
        <button
          key={event.id}
          className="sidebar__item next-event"
          type="button"
          onClick={() => setSelected(event)}
        >
          <CategoryDot category={event.category} />
          <span className="sidebar__name">{event.title}</span>
          <span className="next-event__when">{whenText(event, now)}</span>
        </button>
      ))}

      {selected !== null && (
        <SelectedItem item={selected} onDeleted={onDeleted} onClose={() => setSelected(null)} />
      )}
    </section>
  )
}
