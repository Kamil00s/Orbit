import {
  FREQUENCIES,
  FREQUENCY_NAMES,
  WEEKDAY_NAMES,
  type Frequency,
} from '../../components/item/repeat'
import { FormRow } from '../../components/ui/FormRow'
import { formWeekdays, type ItemForm } from './itemForm'

type Props = { form: ItemForm; onChange: (fields: Partial<ItemForm>) => void }

/** Does it repeat, how often, on which weekdays and until when. */
export function RepeatFields({ form, onChange }: Props) {
  const weekdays = formWeekdays(form)

  function toggleWeekday(weekday: number) {
    const isChosen = weekdays.includes(weekday)
    onChange({
      weekdays: isChosen ? weekdays.filter((day) => day !== weekday) : [...weekdays, weekday],
    })
  }

  return (
    <>
      <FormRow label="Repeat">
        <select
          className="input"
          value={form.frequency}
          onChange={(event) => onChange({ frequency: event.target.value as Frequency | '' })}
        >
          <option value="">Never</option>
          {FREQUENCY_NAMES.map((frequency) => (
            <option key={frequency} value={frequency}>
              {FREQUENCIES[frequency].label}
            </option>
          ))}
        </select>
      </FormRow>
      {form.frequency === 'weekly' && (
        <div className="weekday-picker">
          {WEEKDAY_NAMES.map((name, weekday) => (
            <button
              key={name}
              className="pill weekday-picker__day"
              type="button"
              aria-pressed={weekdays.includes(weekday)}
              onClick={() => toggleWeekday(weekday)}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      {form.frequency !== '' && (
        <>
          <FormRow label={`Every how many ${FREQUENCIES[form.frequency].unit}s`}>
            <input
              className="input"
              type="number"
              inputMode="numeric" // a phone shows only digits
              min={1}
              max={99}
              value={form.interval}
              onChange={(event) => onChange({ interval: event.target.value })}
              aria-label="Interval"
              required
            />
          </FormRow>
          <FormRow label="Until (optional)">
            <input
              className="input"
              type="date"
              min={form.day}
              value={form.until}
              onChange={(event) => onChange({ until: event.target.value })}
            />
          </FormRow>
        </>
      )}
    </>
  )
}
