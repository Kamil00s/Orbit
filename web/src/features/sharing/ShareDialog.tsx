import { useState, type FormEvent } from 'react'

import type { Share } from '../../api/client'
import { Dialog } from '../../components/ui/Dialog'
import { t } from '../../language/language'
import { ShareList } from './ShareList'

type Props = {
  given: Share[]
  received: Share[]
  onShare: (username: string) => void
  onEnd: (share: Share) => void
  onClose: () => void
  isSaving: boolean
  errorMessage: string | null
}

/** Who sees my calendar and whose calendars I see. */
export function ShareDialog({
  given,
  received,
  onShare,
  onEnd,
  onClose,
  isSaving,
  errorMessage,
}: Props) {
  const [username, setUsername] = useState('')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const trimmed = username.trim()
    if (trimmed === '') return
    onShare(trimmed)
    setUsername('')
  }

  return (
    <Dialog title={t('Share my calendar')} onClose={onClose}>
      <form className="add-form" onSubmit={handleSubmit}>
        <input
          className="input"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          placeholder={t('Username')}
          aria-label={t('Share with')}
        />
        <button className="button" type="submit" disabled={isSaving}>
          {t('Share')}
        </button>
      </form>
      {errorMessage && <p className="status status--error">{errorMessage}</p>}
      <p className="status share-list__empty">
        {t('They will see your events, and you can invite each other. Tasks stay private.')}
      </p>
      <ShareList
        title={t('They see my calendar')}
        emptyText={t('Nobody yet.')}
        removeLabel={t('Remove')}
        shares={given}
        onRemove={onEnd}
        isSaving={isSaving}
      />
      <ShareList
        title={t('I see their calendars')}
        emptyText={t('Nobody shared with you yet.')}
        removeLabel={t('Leave')}
        shares={received}
        onRemove={onEnd}
        isSaving={isSaving}
      />
      <div className="dialog__actions">
        <button className="button button--quiet" type="button" onClick={onClose}>
          {t('Close')}
        </button>
      </div>
    </Dialog>
  )
}
