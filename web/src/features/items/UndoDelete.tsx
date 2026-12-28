import { useEffect } from 'react'

import type { Item } from '../../api/client'
import { isDone } from '../../components/item/itemTime'
import { useRestoreItem } from '../../hooks/useItems'
import { t } from '../../language/language'
import { copyOf } from './itemForm'

const VISIBLE_FOR = 8000 // milliseconds

type Props = { item: Item; onClose: () => void }

/** A message after deleting, with a few seconds to change one's mind. */
export function UndoDelete({ item, onClose }: Props) {
  const restore = useRestoreItem()

  // A timer lives outside React -> useEffect. No dependency list: every render (for example
  // an error message) starts the time again, so there is always time to read it.
  useEffect(() => {
    const timer = setTimeout(onClose, VISIBLE_FOR)
    return () => clearTimeout(timer)
  })

  function undo() {
    const stepIds = item.steps.map((step) => step.id)
    restore.mutate({ data: copyOf(item), wasDone: isDone(item), stepIds }, { onSuccess: onClose })
  }

  return (
    <div className="undo" role="status">
      <span className="undo__text">
        {restore.isError ? t('Could not undo: {error}', { error: restore.error.message }) : t('Deleted “{title}”', { title: item.title })}
      </span>
      <button className="link-button" type="button" onClick={undo} disabled={restore.isPending}>
        {t('Undo')}
      </button>
    </div>
  )
}
