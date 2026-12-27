import type { ItemForm } from './itemForm'

type Props = { form: ItemForm; onChange: (fields: Partial<ItemForm>) => void }

/** The whole day, or from – to. Of the hours only the start is required. */
export function HoursFields({ form, onChange }: Props) {
  return (
    <>
      <label className="item-form__switch">
        All day
        <input
          type="checkbox"
          checked={form.allDay}
          onChange={(event) => onChange({ allDay: event.target.checked })}
        />
      </label>
      {!form.allDay && (
        <div className="item-form__hours">
          <label className="item-form__field">
            From
            <input
              className="input"
              type="time"
              value={form.startTime}
              onChange={(event) => onChange({ startTime: event.target.value })}
              required
            />
          </label>
          <label className="item-form__field">
            To
            <input
              className="input"
              type="time"
              value={form.endTime}
              onChange={(event) => onChange({ endTime: event.target.value })}
              aria-label="To (optional)"
            />
          </label>
        </div>
      )}
    </>
  )
}
