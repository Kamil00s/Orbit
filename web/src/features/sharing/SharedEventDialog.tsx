import type { TimedItem } from '../../api/client'
import { shortDay } from '../../components/calendar/days'
import { hoursText, isWaiting } from '../../components/item/itemTime'
import { Dialog } from '../../components/ui/Dialog'

type Props = {
  event: TimedItem
  ownerName: string
  onTakeBack: () => void
  onClose: () => void
  isSaving: boolean
  errorMessage: string | null
}

/** An event in someone else's calendar: look only, unless it's my waiting suggestion. */
export function SharedEventDialog({
  event,
  ownerName,
  onTakeBack,
  onClose,
  isSaving,
  errorMessage,
}: Props) {
  return (
    <Dialog title={event.title} onClose={onClose}>
      <p className="status">
        {shortDay(new Date(event.starts_at))}, {hoursText(event)}
      </p>
      <p className="status">
        {isWaiting(event) ? `Waiting for ${ownerName} to approve` : `${ownerName}'s calendar`}
      </p>
      {errorMessage && <p className="status status--error">{errorMessage}</p>}
      <div className="dialog__actions">
        <button className="button" type="button" onClick={onClose}>
          Close
        </button>
        {isWaiting(event) && (
          <button
            className="button button--quiet dialog__delete"
            type="button"
            onClick={onTakeBack}
            disabled={isSaving}
          >
            Take back
          </button>
        )}
      </div>
    </Dialog>
  )
}
