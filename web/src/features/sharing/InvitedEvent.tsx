import type { TimedItem, User } from '../../api/client'
import { useDeclineInvitation } from '../../hooks/useInvitations'
import { t } from '../../language/language'
import { SharedEventDialog } from './SharedEventDialog'

type Props = { event: TimedItem; owner: User; onClose: () => void }

/** An event I was invited to and accepted. Its owner edits it; I can only leave. */
export function InvitedEvent({ event, owner, onClose }: Props) {
  const decline = useDeclineInvitation()

  return (
    <SharedEventDialog
      event={event}
      note={t('{name} invited you', { name: owner.username })}
      action={{
        label: event.repeat === null ? t('Leave') : t('Leave all of them'), // one answer for a series
        onClick: () => decline.mutate(event.id, { onSuccess: onClose }),
      }}
      onClose={onClose}
      isSaving={decline.isPending}
      errorMessage={decline.error?.message ?? null}
    />
  )
}
