import { useEffect } from 'react'

import type { Item } from '../../api/client'
import { isDone, occurrenceDay } from '../../components/item/itemTime'
import { useRestoreItem, useRestoreOccurrence } from '../../hooks/useItems'
import { t } from '../../language/language'
import { copyOf } from './itemForm'

const VISIBLE_FOR = 8000 // milliseconds

type Props = { item: Item; onClose: () => void }

/** A message after deleting, with a few seconds to change one's mind. */
export function UndoDelete({ item, onClose }: Props) {
  const restoreItem = useRestoreItem()
  const restoreOccurrence = useRestoreOccurrence()
  const day = occurrenceDay(item) // filled = one occurrence of a repeating event
  const restore = day === null ? restoreItem : restoreOccurrence

  // A timer lives outside React -> useEffect. No dependency list: every render (for example
  // an error message) starts the time again, so there is always time to read it.
  useEffect(() => {
    const timer = setTimeout(onClose, VISIBLE_FOR)
    return () => clearTimeout(timer)
  })

  function undo() {
    if (day !== null) {
      restoreOccurrence.mutate({ id: item.id, day }, { onSuccess: onClose })
      return
    }
    const stepIds = item.steps.map((step) => step.id)
    const inCountdown = item.in_countdown
    restoreItem.mutate(
      { data: copyOf(item), wasDone: isDone(item), inCountdown, stepIds },
      { onSuccess: onClose },
    )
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
