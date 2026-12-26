import {
  FREQUENCIES,
  FREQUENCY_NAMES,
  WEEKDAY_NAMES,
  type Frequency,
} from '../../components/item/repeat'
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
      <select
        className="input"
        value={form.frequency}
        onChange={(event) => onChange({ frequency: event.target.value as Frequency | '' })}
        aria-label="Repeat"
      >
        <option value="">Does not repeat</option>
        {FREQUENCY_NAMES.map((frequency) => (
          <option key={frequency} value={frequency}>
            {FREQUENCIES[frequency].label}
          </option>
        ))}
      </select>
      {form.frequency === 'weekly' && (
        <div className="weekday-picker">
          {WEEKDAY_NAMES.map((name, weekday) => (
            <button
              key={name}
              className="button button--outline weekday-picker__day"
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
        <div className="item-form__repeat">
          <label>
            Every
            <input
              className="input"
              type="number"
              min={1}
              max={99}
              value={form.interval}
              onChange={(event) => onChange({ interval: event.target.value })}
              aria-label="Interval"
              required
            />
            {FREQUENCIES[form.frequency].unit}(s)
          </label>
          <label>
            until
            <input
              className="input"
              type="date"
              min={form.day}
              value={form.until}
              onChange={(event) => onChange({ until: event.target.value })}
              aria-label="Until (optional)"
            />
          </label>
        </div>
      )}
    </>
  )
}
