import type { Scope } from '../../api/client'
import { Dialog } from '../../components/ui/Dialog'
import { t } from '../../language/language'

type Props = {
  title: string
  note?: string
  onChoose: (scope: Scope) => void
  onClose: () => void
  isSaving: boolean
  errorMessage: string | null
}

/** Asked when someone deletes, edits or moves one occurrence of a repeating event. */
export function ScopeDialog({ title, note, onChoose, onClose, isSaving, errorMessage }: Props) {
  return (
    <Dialog title={title} onClose={onClose}>
      {note && <p className="status">{note}</p>}
      {errorMessage && <p className="status status--error">{errorMessage}</p>}
      <div className="scope-dialog">
        <button
          className="button button--outline"
          type="button"
          onClick={() => onChoose('this')}
          disabled={isSaving}
        >
          {t('Only this event')}
        </button>
        <button
          className="button button--outline"
          type="button"
          onClick={() => onChoose('following')}
          disabled={isSaving}
        >
          {t('This and all future events')}
        </button>
        <button className="button button--quiet" type="button" onClick={onClose}>
          {t('Cancel')}
        </button>
      </div>
    </Dialog>
  )
}
