import type { TimedItem } from '../../api/client'
import { shortDay } from '../../components/calendar/days'
import { hoursText } from '../../components/item/itemTime'
import { repeatText } from '../../components/item/repeat'
import { Dialog } from '../../components/ui/Dialog'
import { MapLink } from '../../components/ui/MapLink'
import { t } from '../../language/language'

type Props = {
  event: TimedItem
  note: string // whose it is and what's going on with it
  action: { label: string; onClick: () => void } | null // the only thing I can do with it
  onClose: () => void
  isSaving: boolean
  errorMessage: string | null
}

/** Someone else's event: look only, plus at most one action. */
export function SharedEventDialog({
  event,
  note,
  action,
  onClose,
  isSaving,
  errorMessage,
}: Props) {
  return (
    <Dialog title={event.title} onClose={onClose}>
      <p className="status">
        {shortDay(new Date(event.starts_at))}, {hoursText(event)}
        {event.location !== null && (
          <>
            {' · '}
            <MapLink location={event.location}>{event.location}</MapLink>
          </>
        )}
        {event.repeat !== null && ` · ${repeatText(event.repeat)}`}
      </p>
      <p className="status">{note}</p>
      {event.notes !== null && <p className="event-notes">{event.notes}</p>}
      {event.guests.length > 0 && (
        <ul className="item-list">
          {event.guests.map((guest) => (
            <li key={guest.user.id} className="status">
              {guest.user.username}: {t(guest.status)}
            </li>
          ))}
        </ul>
      )}
      {errorMessage && <p className="status status--error">{errorMessage}</p>}
      <div className="dialog__actions">
        <button className="button" type="button" onClick={onClose}>
          {t('Close')}
        </button>
        {action !== null && (
          <button
            className="button button--quiet dialog__delete"
            type="button"
            onClick={action.onClick}
            disabled={isSaving}
          >
            {action.label}
          </button>
        )}
      </div>
    </Dialog>
  )
}
