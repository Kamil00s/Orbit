import type { FormEvent } from 'react'

type Props = {
  text: string
  onChangeText: (text: string) => void
  onSubmit: () => void
  hint: string | null // what was understood, or what was just added
  errorMessage: string | null
  isSaving: boolean
}

/** One field for a whole sentence; below it, what we understood. */
export function QuickAddBar({
  text,
  onChangeText,
  onSubmit,
  hint,
  errorMessage,
  isSaving,
}: Props) {
  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (text.trim() !== '' && !isSaving) onSubmit()
  }

  return (
    <form className="quick-add" onSubmit={handleSubmit}>
      <input
        className="input quick-add__input"
        value={text}
        onChange={(event) => onChangeText(event.target.value)}
        placeholder="Quick add: lekarz jutro 9:00"
        aria-label="Quick add"
        maxLength={500}
      />
      {/* role="status": a screen reader says the text when it changes */}
      <p className="status quick-add__hint" role="status">
        {errorMessage ?? hint}
      </p>
    </form>
  )
}
