import { Dialog } from '../../components/ui/Dialog'
import { t } from '../../language/language'

type Props = { newKey: string; guideAddress: string; onClose: () => void }

/** The key right after it was made: the only time when it can be seen. */
export function NewKey({ newKey, guideAddress, onClose }: Props) {
  return (
    <Dialog title={t('Key for the agent')} onClose={onClose}>
      <p className="status">
        {t('Give the agent these two. Copy the key now: you won’t see it again.')}
      </p>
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
        {t('Anyone with this key can do the same as the agent, so keep it secret.')}
      </p>
      <div className="dialog__actions">
        <button className="button" type="button" onClick={onClose}>
          {t('I copied it')}
        </button>
      </div>
    </Dialog>
  )
}
