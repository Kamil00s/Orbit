import { useState, type FormEvent } from 'react'

import type { CategoryWrite } from '../../api/client'
import { ColorPicker } from '../../components/category/ColorPicker'
import { Dialog } from '../../components/ui/Dialog'
import { t } from '../../language/language'

type Props = {
  title: string
  initialForm: CategoryWrite
  onSave: (data: CategoryWrite) => void
  onDelete?: () => void // missing for a new category
  onClose: () => void
  isSaving: boolean
  errorMessage: string | null
}

/** Name and color of a category, for adding and editing. */
export function CategoryDialog({
  title,
  initialForm,
  onSave,
  onDelete,
  onClose,
  isSaving,
  errorMessage,
}: Props) {
  const [form, setForm] = useState(initialForm)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const name = form.name.trim()
    if (name === '') return
    onSave({ ...form, name })
  }

  return (
    <Dialog title={title} onClose={onClose}>
      <form className="item-form" onSubmit={handleSubmit}>
        <input
          className="input"
          value={form.name}
          onChange={(event) => setForm({ ...form, name: event.target.value })}
          placeholder={t('Name')}
          aria-label={t('Name')}
          maxLength={100}
          required
        />
        <ColorPicker color={form.color} onChange={(color) => setForm({ ...form, color })} />
        {errorMessage && <p className="status status--error">{errorMessage}</p>}
        <div className="dialog__actions">
          <button className="button" type="submit" disabled={isSaving}>
            {t('Save')}
          </button>
          <button className="button button--quiet" type="button" onClick={onClose}>
            {t('Cancel')}
          </button>
          {onDelete && (
            <button
              className="button button--quiet dialog__delete"
              type="button"
              onClick={onDelete}
              disabled={isSaving}
            >
              {t('Delete')}
            </button>
          )}
        </div>
      </form>
    </Dialog>
  )
}
