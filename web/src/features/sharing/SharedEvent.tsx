import type { TimedItem, User } from '../../api/client'
import { isWaiting } from '../../components/item/itemTime'
import { useDeleteSuggestion } from '../../hooks/useSharing'
import { SharedEventDialog } from './SharedEventDialog'

type Props = { event: TimedItem; owner: User; onClose: () => void }

/** Connects the window of someone else's event with "take back" on the server. */
export function SharedEvent({ event, owner, onClose }: Props) {
  const deleteSuggestion = useDeleteSuggestion()
  const { username } = owner
  const takeBack = {
    label: 'Take back',
    onClick: () => deleteSuggestion.mutate(event.id, { onSuccess: onClose }),
  }

  return (
    <SharedEventDialog
      event={event}
      note={isWaiting(event) ? `Waiting for ${username} to approve` : `${username}'s calendar`}
      action={isWaiting(event) ? takeBack : null}
      onClose={onClose}
      isSaving={deleteSuggestion.isPending}
      errorMessage={deleteSuggestion.error?.message ?? null}
    />
  )
}
