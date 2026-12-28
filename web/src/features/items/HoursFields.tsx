import { FormLine } from '../../components/ui/FormLine'
import { Icon } from '../../components/ui/Icon'
import { ToggleButton } from '../../components/ui/ToggleButton'
import type { ItemForm } from './itemForm'

type Props = { form: ItemForm; onChange: (fields: Partial<ItemForm>) => void }

/** From – to, or the whole day. Of the hours only the start is required. */
export function HoursFields({ form, onChange }: Props) {
  return (
    <FormLine sign={<Icon name="clock" />}>
      {!form.allDay && (
        <>
          <input
            className="input"
            type="time"
            value={form.startTime}
            onChange={(event) => onChange({ startTime: event.target.value })}
            aria-label="From"
            required
          />
          –
          <input
            className="input"
            type="time"
            value={form.endTime}
            onChange={(event) => onChange({ endTime: event.target.value })}
            aria-label="To (optional)"
          />
        </>
      )}
      <ToggleButton isOn={form.allDay} onClick={() => onChange({ allDay: !form.allDay })}>
        All day
      </ToggleButton>
    </FormLine>
  )
}
