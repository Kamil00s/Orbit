import type { Suggestion } from '../../api/client'
import { shortDay } from '../../components/calendar/days'
import { hoursText } from '../../components/item/itemTime'
import { Dialog } from '../../components/ui/Dialog'

type Props = {
  suggestions: Suggestion[]
  onAccept: (suggestion: Suggestion) => void
  onDecline: (suggestion: Suggestion) => void
  onClose: () => void
  isSaving: boolean
  errorMessage: string | null
}

/** What other people want to put in my calendar. Nothing gets there without "Accept". */
export function SuggestionsDialog({
  suggestions,
  onAccept,
  onDecline,
  onClose,
  isSaving,
  errorMessage,
}: Props) {
  return (
    <Dialog title="Suggestions" onClose={onClose}>
      {suggestions.length === 0 && <p className="status">Nothing is waiting for you.</p>}
      <ul className="item-list">
        {suggestions.map((suggestion) => (
          <li key={suggestion.id} className="suggestion">
            <strong className="suggestion__title">{suggestion.title}</strong>
            <span className="status">
              {shortDay(new Date(suggestion.starts_at))}, {hoursText(suggestion)} · from{' '}
              {suggestion.proposed_by?.username}
            </span>
            <div className="dialog__actions">
              <button
                className="button"
                type="button"
                onClick={() => onAccept(suggestion)}
                disabled={isSaving}
              >
                Accept
              </button>
              <button
                className="button button--quiet"
                type="button"
                onClick={() => onDecline(suggestion)}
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
