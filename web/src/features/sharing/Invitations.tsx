import { useState } from 'react'

import {
  useAcceptInvitation,
  useDeclineInvitation,
  useInvitations,
} from '../../hooks/useInvitations'
import { t } from '../../language/language'
import { WaitingDialog } from './WaitingDialog'

/** Sidebar button with the number of unanswered invitations. Hidden when there are none. */
export function Invitations() {
  const [isOpen, setIsOpen] = useState(false)
  const invitations = useInvitations()
  const accept = useAcceptInvitation()
  const decline = useDeclineInvitation()
  const waiting = invitations.data ?? []
  const error = accept.error ?? decline.error

  function open() {
    accept.reset() // forget errors from the previous time
    decline.reset()
    setIsOpen(true)
  }

  return (
    <>
      {waiting.length > 0 && (
        <button className="sidebar__item" type="button" onClick={open}>
          {t('Invitations')} <span className="badge">{waiting.length}</span>
        </button>
      )}
      {isOpen && (
        <WaitingDialog
          title={t('Invitations')}
          events={waiting}
          onAccept={(event) => accept.mutate(event.id)}
          onDecline={(event) => decline.mutate(event.id)}
          onClose={() => setIsOpen(false)}
          isSaving={accept.isPending || decline.isPending}
          errorMessage={error?.message ?? null}
        />
      )}
    </>
  )
}
