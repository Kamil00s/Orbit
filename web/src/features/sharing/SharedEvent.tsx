import type { TimedItem, User } from '../../api/client'
import { useDeleteSuggestion } from '../../hooks/useSharing'
import { SharedEventDialog } from './SharedEventDialog'

type Props = { event: TimedItem; owner: User; onClose: () => void }

/** Connects the window of someone else's event with "take back" on the server. */
export function SharedEvent({ event, owner, onClose }: Props) {
  const deleteSuggestion = useDeleteSuggestion()

  return (
    <SharedEventDialog
      event={event}
      ownerName={owner.username}
      onTakeBack={() => deleteSuggestion.mutate(event.id, { onSuccess: onClose })}
      onClose={onClose}
      isSaving={deleteSuggestion.isPending}
      errorMessage={deleteSuggestion.error?.message ?? null}
    />
  )
}
