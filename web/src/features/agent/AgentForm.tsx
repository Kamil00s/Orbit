import { useState, type FormEvent } from 'react'

import type { AgentKeyWrite, Permission } from '../../api/client'
import { Dialog } from '../../components/ui/Dialog'
import { t } from '../../language/language'
import { PERMISSIONS } from './permissions'

type Props = {
  title: string
  initialForm: AgentKeyWrite
  onSave: (data: AgentKeyWrite) => void
  onDelete?: () => void // missing for a new agent
  onClose: () => void
  isSaving: boolean
  errorMessage: string | null
}

/** Name of an agent and what its key allows, for adding and editing. */
export function AgentForm({
  title,
  initialForm,
  onSave,
  onDelete,
  onClose,
  isSaving,
  errorMessage,
}: Props) {
  const [form, setForm] = useState(initialForm)
  const name = form.name.trim()

  function toggle(permission: Permission) {
    const permissions = form.permissions.includes(permission)
      ? form.permissions.filter((one) => one !== permission)
      : [...form.permissions, permission]
    setForm({ ...form, permissions })
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (name !== '') onSave({ ...form, name })
  }

  return (
    <Dialog title={title} onClose={onClose}>
      <form className="item-form" onSubmit={handleSubmit}>
        <input
          className="input"
          value={form.name}
          onChange={(event) => setForm({ ...form, name: event.target.value })}
          placeholder={t('Name, e.g. Muse')}
          aria-label={t('Name')}
          maxLength={100}
          required
        />
        <fieldset className="agent__permissions">
          <legend>{t('What it can do')}</legend>
          {PERMISSIONS.map((permission) => (
            <label key={permission.name} className="agent__permission">
              <input
                type="checkbox"
                checked={form.permissions.includes(permission.name)}
                onChange={() => toggle(permission.name)}
              />
              <span>{permission.label}</span>
              <span className="agent__details">{permission.hint}</span>
            </label>
          ))}
        </fieldset>
        {errorMessage && <p className="status status--error">{errorMessage}</p>}
        <div className="dialog__actions">
          <button
            className="button"
            type="submit"
            disabled={isSaving || form.permissions.length === 0}
          >
            {onDelete ? t('Save') : t('Create key')}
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
              title={t('The agent can’t get in anymore')}
            >
              {t('Delete key')}
            </button>
          )}
        </div>
      </form>
    </Dialog>
  )
}
