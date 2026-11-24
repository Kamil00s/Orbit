import type { Share } from '../../api/client'

type Props = {
  title: string
  emptyText: string
  removeLabel: string
  shares: Share[]
  onRemove: (share: Share) => void
  isSaving: boolean
}

/** People on one side of sharing, each with a button that ends it. */
export function ShareList({ title, emptyText, removeLabel, shares, onRemove, isSaving }: Props) {
  return (
    <section>
      <h3 className="share-list__title">{title}</h3>
      {shares.length === 0 && <p className="status share-list__empty">{emptyText}</p>}
      <ul className="item-list">
        {shares.map((share) => (
          <li key={share.id} className="share-list__row">
            <span className="sidebar__name">{share.user.username}</span>
            <button
              className="button button--quiet"
              type="button"
              onClick={() => onRemove(share)}
              disabled={isSaving}
              aria-label={`${removeLabel}: ${share.user.username}`}
            >
              {removeLabel}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
