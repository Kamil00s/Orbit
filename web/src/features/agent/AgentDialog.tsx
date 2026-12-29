import { Dialog } from '../../components/ui/Dialog'
import { t } from '../../language/language'

type Props = {
  isOn: boolean // some key works, but it can't be shown again
  newKey: string | null // made a moment ago: the only time when it can be seen
  guideAddress: string
  onRenew: () => void
  onTurnOff: () => void
  onClose: () => void
  isBusy: boolean
  errorMessage: string | null
}

/** A key that lets an AI agent add things to my calendar. */
export function AgentDialog({
  isOn,
  newKey,
  guideAddress,
  onRenew,
  onTurnOff,
  onClose,
  isBusy,
  errorMessage,
}: Props) {
  return (
    <Dialog title={t('AI agent')} onClose={onClose}>
      <p className="status">
        {t('Let an AI agent add things to your calendar. It can read and add, but never change or delete.')}
      </p>
      {isOn && newKey === null && (
        <p className="status">{t('A key is on. It can’t be shown again; if you lost it, make a new one.')}</p>
      )}
      {newKey !== null && (
        <>
          <p className="status">{t('Give the agent these two. Copy the key now: you won’t see it again.')}</p>
          <label className="agent__field">
            {t('Key')}
            <input
              className="input"
              value={newKey}
              readOnly
              onFocus={(event) => event.target.select()} // a click selects all, ready to copy
            />
          </label>
          <label className="agent__field">
            {t('Instructions for the agent')}
            <input
              className="input"
              value={guideAddress}
              readOnly
              onFocus={(event) => event.target.select()}
            />
          </label>
          <p className="status">
            {t('Anyone with this key can read your calendar and add to it, so keep it secret.')}
          </p>
        </>
      )}
      {errorMessage && <p className="status status--error">{errorMessage}</p>}
      <div className="dialog__actions">
        {isOn ? (
          <>
            <button
              className="button button--quiet"
              type="button"
              onClick={onRenew}
              disabled={isBusy}
              title={t('The old key stops working')}
            >
              {t('New key')}
            </button>
            <button className="button button--quiet" type="button" onClick={onTurnOff} disabled={isBusy}>
              {t('Turn off')}
            </button>
          </>
        ) : (
          <button className="button" type="button" onClick={onRenew} disabled={isBusy}>
            {t('Create key')}
          </button>
        )}
        <button className="button button--quiet dialog__delete" type="button" onClick={onClose}>
          {t('Close')}
        </button>
      </div>
    </Dialog>
  )
}
