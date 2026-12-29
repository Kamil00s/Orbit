import { useState, type FormEvent, type ReactNode } from 'react'

import type { Category, Guest, ItemCreate, User } from '../../api/client'
import { CategorySelect } from '../../components/category/CategorySelect'
import { ITEM_TYPES } from '../../components/item/itemTypes'
import { Dialog } from '../../components/ui/Dialog'
import { FormLine } from '../../components/ui/FormLine'
import { Icon } from '../../components/ui/Icon'
import { useSuggestedCategories } from '../../hooks/useCategories'
import { useDebounced } from '../../hooks/useDebounced'
import { useNow } from '../../hooks/useNow'
import { NewCategory } from '../categories/NewCategory'
import { t } from '../../language/language'
import { DayField } from './DayField'
import { GuestFields } from './GuestFields'
import { HoursFields } from './HoursFields'
import { buildItem, withDay, withType, type ItemForm } from './itemForm'
import { LastDayField } from './LastDayField'
import { LocationField } from './LocationField'
import { RepeatFields } from './RepeatFields'
import { TypePicker } from './TypePicker'

type Props = {
  title: string
  initialForm: ItemForm
  categories: Category[]
  connected?: User[] // whom I can invite
  locations?: string[] // suggested ones
  steps?: ReactNode // missing for a new item: a step needs something to belong to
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
  steps,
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
      <Dialog title={title} isTitleHidden onClose={onClose}>
        <form className="item-form" onSubmit={handleSubmit}>
          <input
            className="input item-form__title"
            value={form.title}
            onChange={(event) => change({ title: event.target.value })}
            placeholder={t('What?')}
            aria-label={t('Title')}
            maxLength={500}
            required
          />
          <TypePicker value={form.type} onChange={(type) => setForm(withType(form, type, now))} />
          <DayField
            day={form.day}
            isRequired={hasHours}
            now={now}
            onChange={(day) => setForm(withDay(form, day))}
          >
            {hasHours && (
              <LastDayField
                day={form.day}
                endDay={form.endDay}
                now={now}
                onChange={(endDay) => change({ endDay })}
              />
            )}
          </DayField>
          {hasHours && (
            <>
              <HoursFields form={form} onChange={change} />
              <RepeatFields form={form} now={now} onChange={change} />
              <LocationField
                value={form.location}
                suggestions={locations}
                onChange={(location) => change({ location })}
              />
            </>
          )}
          <CategorySelect
            categories={categories}
            value={form.categoryId}
            suggestions={suggested.data}
            onChange={(categoryId) => change({ categoryId })}
            onAddNew={() => setIsAddingCategory(true)}
          />
          {hasHours && (
            <GuestFields
              people={connected}
              guests={guests}
              value={form.guestIds}
              onChange={(guestIds) => change({ guestIds })}
            />
          )}
          <FormLine sign={<Icon name="notes" />}>
            <textarea
              className="input form-line__wide item-form__notes"
              value={form.notes}
              onChange={(event) => change({ notes: event.target.value })}
              placeholder={t('Notes')}
              aria-label={t('Notes')}
              rows={1}
              maxLength={20000}
            />
          </FormLine>
          {steps}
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
