import type { TimedItem } from '../../api/client'
import { shortDay } from '../../components/calendar/days'
import { hoursText } from '../../components/item/itemTime'
import { repeatText } from '../../components/item/repeat'
import { Dialog } from '../../components/ui/Dialog'
import { MapLink } from '../../components/ui/MapLink'

type Props = {
  title: string
  events: TimedItem[]
  onAccept: (event: TimedItem) => void
  onDecline: (event: TimedItem) => void
  onClose: () => void
  isSaving: boolean
  errorMessage: string | null
}

/** Events from other people, suggested or with an invitation, that wait for my answer. Nothing
 * gets to my calendar without "Accept". */
export function WaitingDialog({
  title,
  events,
  onAccept,
  onDecline,
  onClose,
  isSaving,
  errorMessage,
}: Props) {
  return (
    <Dialog title={title} onClose={onClose}>
      {events.length === 0 && <p className="status">Nothing is waiting for you.</p>}
      <ul className="item-list">
        {events.map((event) => (
          <li key={event.id} className="suggestion">
            <strong className="suggestion__title">{event.title}</strong>
            <span className="status">
              {shortDay(new Date(event.starts_at))}, {hoursText(event)}
              {event.location !== null && (
                <>
                  {' · '}
                  <MapLink location={event.location}>{event.location}</MapLink>
                </>
              )}
              {event.repeat !== null && ` · ${repeatText(event.repeat)}`} · from{' '}
              {(event.proposed_by ?? event.invited_by)?.username}
            </span>
            <div className="dialog__actions">
              <button
                className="button"
                type="button"
                onClick={() => onAccept(event)}
                disabled={isSaving}
              >
                Accept
              </button>
              <button
                className="button button--quiet"
                type="button"
                onClick={() => onDecline(event)}
                disabled={isSaving}
              >
                Decline
              </button>
            </div>
          </li>
        ))}
      </ul>
      {errorMessage && <p className="status status--error">{errorMessage}</p>}
      <div className="dialog__actions">
        <button className="button button--quiet" type="button" onClick={onClose}>
          Close
        </button>
      </div>
    </Dialog>
  )
}
