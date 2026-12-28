import { useState, type FormEvent } from 'react'

import type { Category, Guest, ItemCreate, User } from '../../api/client'
import { CategorySelect } from '../../components/category/CategorySelect'
import { ITEM_TYPES } from '../../components/item/itemTypes'
import { Dialog } from '../../components/ui/Dialog'
import { useSuggestedCategories } from '../../hooks/useCategories'
import { useDebounced } from '../../hooks/useDebounced'
import { useNow } from '../../hooks/useNow'
import { NewCategory } from '../categories/NewCategory'
import { DayField } from './DayField'
import { GuestFields } from './GuestFields'
import { HoursFields } from './HoursFields'
import { buildItem, withDay, type ItemForm } from './itemForm'
import { LocationField } from './LocationField'
import { RepeatFields } from './RepeatFields'
import { TypePicker } from './TypePicker'

type Props = {
  title: string
  initialForm: ItemForm
  categories: Category[]
  connected?: User[] // whom I can invite
  locations?: string[] // suggested ones
  guests?: Guest[] // already invited; missing for a new item
  onSave: (item: ItemCreate) => void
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
  connected = [],
  locations = [],
  guests = [],
  onSave,
  onDelete,
  onClose,
  isSaving,
  errorMessage,
}: Props) {
  const now = useNow()
  const [form, setForm] = useState(initialForm)
  const [isAddingCategory, setIsAddingCategory] = useState(false)
  const suggested = useSuggestedCategories(useDebounced(form.title.trim()))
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
    <>
      <Dialog title={title} onClose={onClose}>
        <form className="item-form" onSubmit={handleSubmit}>
          <input
            className="input item-form__title"
            value={form.title}
            onChange={(event) => change({ title: event.target.value })}
            placeholder="What?"
            aria-label="Title"
            maxLength={500}
            required
          />
          <TypePicker value={form.type} onChange={(type) => change({ type })} />
          <div className="form-card">
            <DayField
              day={form.day}
              isRequired={hasHours}
              now={now}
              onChange={(day) => setForm(withDay(form, day))}
            />
            {hasHours && <HoursFields form={form} onChange={change} />}
            {hasHours && <RepeatFields form={form} onChange={change} />}
          </div>
          <div className="form-card">
            {hasHours && (
              <LocationField
                value={form.location}
                suggestions={locations}
                onChange={(location) => change({ location })}
              />
            )}
            <CategorySelect
              categories={categories}
              value={form.categoryId}
              suggestions={suggested.data}
              onChange={(categoryId) => change({ categoryId })}
              onAddNew={() => setIsAddingCategory(true)}
            />
          </div>
          {hasHours && (
            <GuestFields
              people={connected}
              guests={guests}
              value={form.guestIds}
              onChange={(guestIds) => change({ guestIds })}
            />
          )}
          <textarea
            className="input item-form__notes"
            value={form.notes}
            onChange={(event) => change({ notes: event.target.value })}
            placeholder="Notes"
            aria-label="Notes"
            rows={2}
            maxLength={20000}
          />
          {errorMessage && <p className="status status--error">{errorMessage}</p>}
          <div className="dialog__actions">
            <button className="button" type="submit" disabled={isSaving}>
              Save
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
      {/* outside the form above: a form can't be inside another form */}
      {isAddingCategory && (
        <NewCategory
          onCreated={(category) => change({ categoryId: String(category.id) })}
          onClose={() => setIsAddingCategory(false)}
        />
      )}
    </>
  )
}
