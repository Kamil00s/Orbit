import { FormRow } from '../../components/ui/FormRow'
import type { ItemForm } from './itemForm'

type Props = { form: ItemForm; onChange: (fields: Partial<ItemForm>) => void }

/** The whole day, or from – to. Of the hours only the start is required. */
export function HoursFields({ form, onChange }: Props) {
  return (
    <>
      <FormRow label="All day">
        <input
          className="switch"
          type="checkbox"
          checked={form.allDay}
          onChange={(event) => onChange({ allDay: event.target.checked })}
        />
      </FormRow>
      {!form.allDay && (
        <>
          <FormRow label="From">
            <input
              className="input"
              type="time"
              value={form.startTime}
              onChange={(event) => onChange({ startTime: event.target.value })}
              required
            />
          </FormRow>
          <FormRow label="To (optional)">
            <input
              className="input"
              type="time"
              value={form.endTime}
              onChange={(event) => onChange({ endTime: event.target.value })}
            />
          </FormRow>
        </>
      )}
    </>
  )
}
