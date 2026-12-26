import type { TimedItem, User } from '../../api/client'
import { useDeclineInvitation } from '../../hooks/useInvitations'
import { SharedEventDialog } from './SharedEventDialog'

type Props = { event: TimedItem; owner: User; onClose: () => void }

/** An event I was invited to and accepted. Its owner edits it; I can only leave. */
export function InvitedEvent({ event, owner, onClose }: Props) {
  const decline = useDeclineInvitation()

  return (
    <SharedEventDialog
      event={event}
      note={`${owner.username} invited you`}
      action={{
        label: event.repeat === null ? 'Leave' : 'Leave all of them', // one answer for a series
        onClick: () => decline.mutate(event.id, { onSuccess: onClose }),
      }}
      onClose={onClose}
      isSaving={decline.isPending}
      errorMessage={decline.error?.message ?? null}
    />
  )
}
