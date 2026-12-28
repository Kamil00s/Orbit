import type { FormEvent, RefObject } from 'react'
import { t } from '../../language/language'

type Props = {
  inputRef: RefObject<HTMLInputElement | null> // lets the parent put the cursor in the field
  placeholder: string
  text: string
  onChangeText: (text: string) => void
  onSubmit: () => void
  hint: string | null // what was understood, or what was just added
  onShow: (() => void) | null // filled when what was added is on a day we don't see
  errorMessage: string | null
  isSaving: boolean
}

/** One field for a whole sentence; below it, what we understood. */
export function QuickAddBar({
  inputRef,
  placeholder,
  text,
  onChangeText,
  onSubmit,
  hint,
  onShow,
  errorMessage,
  isSaving,
}: Props) {
  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (text.trim() !== '' && !isSaving) onSubmit()
  }

  return (
    <form className="quick-add" data-tour="quick-add" onSubmit={handleSubmit}>
      <div className="quick-add__field">
        <input
          ref={inputRef}
          className="input quick-add__input"
          value={text}
          onChange={(event) => onChangeText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') event.currentTarget.blur() // back to the shortcuts
          }}
          placeholder={placeholder}
          aria-label={t('Quick add')}
          maxLength={500}
        />
        {text.trim() !== '' && (
          <button className="button quick-add__send" type="submit" disabled={isSaving}>
            {t('Add')}
          </button>
        )}
      </div>
      {/* role="status": a screen reader says the text when it changes */}
      <p className="status quick-add__hint" role="status">
        {errorMessage ?? hint}
        {onShow !== null && (
          <button className="link-button" type="button" onClick={onShow}>
            {t('Show')}
          </button>
        )}
      </p>
    </form>
  )
}
