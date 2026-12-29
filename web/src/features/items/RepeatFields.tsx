import {
  FREQUENCIES,
  FREQUENCY_NAMES,
  WEEKDAY_NAMES,
  type Frequency,
} from '../../components/item/repeat'
import { DateField } from '../../components/ui/DateField'
import { FormLine } from '../../components/ui/FormLine'
import { Icon } from '../../components/ui/Icon'
import { t } from '../../language/language'
import { formWeekdays, type ItemForm } from './itemForm'

type Props = { form: ItemForm; now: Date; onChange: (fields: Partial<ItemForm>) => void }

/** Does it repeat, how often, on which weekdays and until when. */
export function RepeatFields({ form, now, onChange }: Props) {
  const weekdays = formWeekdays(form)

  function toggleWeekday(weekday: number) {
    const isChosen = weekdays.includes(weekday)
    onChange({
      weekdays: isChosen ? weekdays.filter((day) => day !== weekday) : [...weekdays, weekday],
    })
  }

  return (
    <FormLine sign={<Icon name="repeat" />}>
      <select
        className="input"
        value={form.frequency}
        onChange={(event) => onChange({ frequency: event.target.value as Frequency | '' })}
        aria-label={t('Repeat')}
      >
        <option value="">{t("Doesn't repeat")}</option>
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
        // reads like a sentence: every [2] weeks until [31 January]
        <div className="form-line__sentence">
          {t('every')}
          <input
            className="input"
            type="number"
            inputMode="numeric" // a phone shows only digits
            min={1}
            max={99}
            value={form.interval}
            onChange={(event) => onChange({ interval: event.target.value })}
            aria-label={t('Interval')}
            required
          />
          {FREQUENCIES[form.frequency][form.interval === '1' ? 'unit' : 'units']} {t('until')}
          <DateField
            label={t('Until (optional)')}
            value={form.until}
            min={form.day}
            now={now}
            onChange={(until) => onChange({ until })}
          />
        </div>
      )}
    </FormLine>
  )
}
