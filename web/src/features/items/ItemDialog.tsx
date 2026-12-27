import { useState, type FormEvent } from 'react'

import type { Category, Guest, ItemCreate, ItemType, SuggestionCreate, User } from '../../api/client'
import { CategorySelect } from '../../components/category/CategorySelect'
import { ITEM_TYPE_NAMES, ITEM_TYPES } from '../../components/item/itemTypes'
import { Dialog } from '../../components/ui/Dialog'
import { GuestFields } from './GuestFields'
import { HoursFields } from './HoursFields'
import { buildItem, buildSuggestion, withDay, type ItemForm } from './itemForm'
import { PersonSelect } from './PersonSelect'
import { RepeatFields } from './RepeatFields'

type Props = {
  title: string
  initialForm: ItemForm
  categories: Category[]
  people?: User[] // whose calendars I can suggest to; missing when editing
  connected?: User[] // whom I can invite
  guests?: Guest[] // already invited; missing for a new item
  onSave: (item: ItemCreate) => void
  onSuggest?: (personId: number, suggestion: SuggestionCreate) => void
  onDelete?: () => void // missing for a new item: there is nothing to delete yet
  onClose: () => void
  isSaving: boolean
  errorMessage: string | null
}

/** One form for every type, for adding and editing. The type decides whether it shows hours. */
export function ItemDialog({
  title,
  initialForm,
  categories,
  people = [],
  connected = [],
  guests = [],
  onSave,
  onSuggest,
  onDelete,
  onClose,
  isSaving,
  errorMessage,
}: Props) {
  const [form, setForm] = useState(initialForm)
  const { hasHours } = ITEM_TYPES[form.type]
  const canChoosePerson = hasHours && people.length > 0 // tasks are always personal
  const isSuggestion = canChoosePerson && form.personId !== ''

  // Partial<ItemForm> = some of the form's fields; the rest stays as it was
  function change(fields: Partial<ItemForm>) {
    setForm({ ...form, ...fields })
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (form.title.trim() === '') return
    if (isSuggestion) {
      onSuggest?.(Number(form.personId), buildSuggestion(form)) // ?. = call it if it was given
    } else {
      onSave(buildItem(form))
    }
  }

  return (
    <Dialog title={title} onClose={onClose}>
      <form className="item-form" onSubmit={handleSubmit}>
        <input
          className="input"
          value={form.title}
          onChange={(event) => change({ title: event.target.value })}
          placeholder="What?"
          aria-label="Title"
          maxLength={500}
          required
        />
        <select
          className="input"
          value={form.type}
          onChange={(event) => change({ type: event.target.value as ItemType })}
          aria-label="Type"
        >
          {ITEM_TYPE_NAMES.map((type) => (
            <option key={type} value={type}>
              {ITEM_TYPES[type].label}
            </option>
          ))}
        </select>
        {canChoosePerson && (
          <PersonSelect
            people={people}
            value={form.personId}
            onChange={(personId) => change({ personId })}
          />
        )}
        {!isSuggestion && (
          <CategorySelect
            categories={categories}
            value={form.categoryId}
            onChange={(categoryId) => change({ categoryId })}
          />
        )}
        <label className="item-form__field">
          Day
          <input
            className="input"
            type="date"
            value={form.day}
            onChange={(event) => setForm(withDay(form, event.target.value))}
            required={hasHours}
          />
        </label>
        {hasHours && <HoursFields form={form} onChange={change} />}
        {hasHours && !isSuggestion && <RepeatFields form={form} onChange={change} />}
        {hasHours && !isSuggestion && (
          <GuestFields
            people={connected}
            guests={guests}
            value={form.guestIds}
            onChange={(guestIds) => change({ guestIds })}
          />
        )}
        {errorMessage && <p className="status status--error">{errorMessage}</p>}
        <div className="dialog__actions">
          <button className="button" type="submit" disabled={isSaving}>
            {isSuggestion ? 'Suggest' : 'Save'}
          </button>
          <button className="button button--quiet" type="button" onClick={onClose}>
            Cancel
          </button>
          {onDelete && (
            <button
              className="button button--quiet dialog__delete"
              type="button"
              onClick={onDelete}
              disabled={isSaving}
            >
              Delete
            </button>
          )}
        </div>
      </form>
    </Dialog>
  )
}
