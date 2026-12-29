import { DateField } from '../../components/ui/DateField'
import { FormLine } from '../../components/ui/FormLine'
import { Icon } from '../../components/ui/Icon'
import { TimeField } from '../../components/ui/TimeField'
import { t } from '../../language/language'
import { withDay, type ItemForm } from './itemForm'

type Props = { form: ItemForm; now: Date; onChange: (fields: Partial<ItemForm>) => void }

/** When an event is: a line for its start and a line for its end, each with a date and an hour.
 * The same date in both = one day. The end hour is required only when it is on another day. */
export function WhenFields({ form, now, onChange }: Props) {
  const isEndRequired = form.endDay !== ''

  return (
    <FormLine sign={<Icon name="calendar" />}>
      <div className="when-fields">
        <span>{t('From')}</span>
        <DateField
          label={t('Day')}
          value={form.day}
          isRequired
          now={now}
          onChange={(day) => onChange(withDay(form, day))}
        />
        {!form.allDay && (
          <TimeField
            label={t('From')}
            value={form.startTime}
            isRequired
            onChange={(startTime) => onChange({ startTime })}
          />
        )}
        {/* inside a <label>, so a click on the words ticks it too */}
        <label className="when-fields__all-day">
          <input
            className="round-check"
            type="checkbox"
            checked={form.allDay}
            onChange={(event) => onChange({ allDay: event.target.checked })}
          />
          {t('All day')}
        </label>

        <span>{t('To')}</span>
        <DateField
          label={t('Last day')}
          value={form.endDay === '' ? form.day : form.endDay}
          min={form.day}
          isRequired
          now={now}
          onChange={(day) => onChange({ endDay: day === form.day ? '' : day })}
        />
        {!form.allDay && (
          <TimeField
            label={isEndRequired ? t('To') : t('To (optional)')}
            value={form.endTime}
            startAt={form.startTime} // an event ends some time after it starts
            isRequired={isEndRequired}
            onChange={(endTime) => onChange({ endTime })}
          />
        )}
      </div>
    </FormLine>
  )
}
