import { useState, type FormEvent } from 'react'

import type { ItemCreate, ItemType } from '../../api/client'
import { ITEM_TYPE_NAMES, ITEM_TYPES } from '../../components/item/itemTypes'
import { Dialog } from '../../components/ui/Dialog'
import { buildItem, type ItemForm } from './itemForm'

type Props = {
  initialForm: ItemForm
  onSave: (item: ItemCreate) => void
  onClose: () => void
  isSaving: boolean
  errorMessage: string | null
}

/** One form for every type. The type configuration decides whether it shows hours. */
export function NewItemDialog({ initialForm, onSave, onClose, isSaving, errorMessage }: Props) {
  const [form, setForm] = useState(initialForm)
  const { hasHours } = ITEM_TYPES[form.type]

  // Partial<ItemForm> = some of the form's fields; the rest stays as it was
  function change(fields: Partial<ItemForm>) {
    setForm({ ...form, ...fields })
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (form.title.trim() === '') return
    onSave(buildItem(form))
  }

  return (
    <Dialog title="Nowa rzecz" onClose={onClose}>
      <form className="item-form" onSubmit={handleSubmit}>
        <input
          className="input"
          value={form.title}
          onChange={(event) => change({ title: event.target.value })}
          placeholder="Co?"
          aria-label="Tytuł"
          maxLength={500}
          required
        />
        <select
          className="input"
          value={form.type}
          onChange={(event) => change({ type: event.target.value as ItemType })}
          aria-label="Rodzaj"
        >
          {ITEM_TYPE_NAMES.map((type) => (
            <option key={type} value={type}>
              {ITEM_TYPES[type].label}
            </option>
          ))}
        </select>
        <input
          className="input"
          type="date"
          value={form.day}
          onChange={(event) => change({ day: event.target.value })}
          aria-label="Dzień"
          required={hasHours}
        />
        {hasHours && (
          <div className="item-form__hours">
            <input
              className="input"
              type="time"
              value={form.startTime}
              onChange={(event) => change({ startTime: event.target.value })}
              aria-label="Od"
              required
            />
            <span className="status">–</span>
            <input
              className="input"
              type="time"
              value={form.endTime}
              onChange={(event) => change({ endTime: event.target.value })}
              aria-label="Do (opcjonalnie)"
            />
          </div>
        )}
        {errorMessage && <p className="status status--error">{errorMessage}</p>}
        <div className="dialog__actions">
          <button className="button" type="submit" disabled={isSaving}>
            Dodaj
          </button>
          <button className="button button--quiet" type="button" onClick={onClose}>
            Anuluj
          </button>
        </div>
      </form>
    </Dialog>
  )
}
