import {
  useCreateShare,
  useDeleteShare,
  useGivenShares,
  useReceivedShares,
} from '../../hooks/useSharing'
import { ShareDialog } from './ShareDialog'

type Props = { onClose: () => void }

/** Connects the sharing window with the server. */
export function Sharing({ onClose }: Props) {
  const given = useGivenShares()
  const received = useReceivedShares()
  const createShare = useCreateShare()
  const deleteShare = useDeleteShare()
  const error = createShare.error ?? deleteShare.error ?? given.error ?? received.error

  return (
    <ShareDialog
      given={given.data ?? []}
      received={received.data ?? []}
      onShare={(username) => {
        deleteShare.reset()
        createShare.mutate(username)
      }}
      onEnd={(share) => {
        createShare.reset()
        deleteShare.mutate(share.id)
      }}
      onClose={onClose}
      isSaving={createShare.isPending || deleteShare.isPending}
      errorMessage={error?.message ?? null}
    />
  )
}
