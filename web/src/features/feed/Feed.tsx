import { useFeed, useRenewFeed, useTurnOffFeed } from '../../hooks/useFeed'
import { FeedDialog } from './FeedDialog'

/** Connects the window with the calendar link with the server. */
export function Feed({ onClose }: { onClose: () => void }) {
  const feed = useFeed()
  const renew = useRenewFeed()
  const turnOff = useTurnOffFeed()
  const error = feed.error ?? renew.error ?? turnOff.error

  return (
    <FeedDialog
      // the server gives only the path, because it doesn't know under what address we see it
      link={feed.data?.path ? new URL(feed.data.path, window.location.origin) : null}
      onRenew={() => renew.mutate()}
      onTurnOff={() => turnOff.mutate()}
      onClose={onClose}
      isBusy={feed.isPending || renew.isPending || turnOff.isPending}
      errorMessage={error?.message ?? null}
    />
  )
}
