import type { Item } from '../../api/client'
import { Dialog } from '../ui/Dialog'
import { whenText } from './itemTime'
import { ITEM_TYPES } from './itemTypes'

type Props = {
  item: Item
  onDelete: () => void
  onClose: () => void
  isDeleting: boolean
  errorMessage: string | null
}

/** One item in full. Editing comes next; for now you can look and delete. */
export function ItemDetails({ item, onDelete, onClose, isDeleting, errorMessage }: Props) {
  return (
    <Dialog title={item.title} onClose={onClose}>
      <p className="status">
        {ITEM_TYPES[item.type].label} · {whenText(item)}
      </p>
      {errorMessage && <p className="status status--error">{errorMessage}</p>}
      <div className="dialog__actions">
        <button className="button" type="button" onClick={onClose}>
          Zamknij
        </button>
        <button
          className="button button--quiet"
          type="button"
          onClick={onDelete}
          disabled={isDeleting}
        >
          Usuń
        </button>
      </div>
    </Dialog>
  )
}
