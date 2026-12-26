import { useState } from 'react'

import { useAcceptSuggestion, useDeleteSuggestion, useSuggestions } from '../../hooks/useSharing'
import { WaitingDialog } from './WaitingDialog'

/** Sidebar button with the number of waiting suggestions. Hidden when there are none. */
export function Suggestions() {
  const [isOpen, setIsOpen] = useState(false)
  const suggestions = useSuggestions()
  const accept = useAcceptSuggestion()
  const decline = useDeleteSuggestion()
  const waiting = suggestions.data ?? []
  const error = accept.error ?? decline.error

  function open() {
    accept.reset() // forget errors from the previous time
    decline.reset()
    setIsOpen(true)
  }

  return (
    <>
      {waiting.length > 0 && (
        <button className="sidebar__item" type="button" onClick={open}>
          Suggestions <span className="badge">{waiting.length}</span>
        </button>
      )}
      {isOpen && (
        <WaitingDialog
          title="Suggestions"
          events={waiting}
          onAccept={(suggestion) => accept.mutate(suggestion.id)}
          onDecline={(suggestion) => decline.mutate(suggestion.id)}
          onClose={() => setIsOpen(false)}
          isSaving={accept.isPending || decline.isPending}
          errorMessage={error?.message ?? null}
        />
      )}
    </>
  )
}
