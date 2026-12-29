import { FormLine } from '../../components/ui/FormLine'
import { Icon } from '../../components/ui/Icon'
import { TimeField } from '../../components/ui/TimeField'
import { ToggleButton } from '../../components/ui/ToggleButton'
import { t } from '../../language/language'
import type { ItemForm } from './itemForm'

type Props = { form: ItemForm; onChange: (fields: Partial<ItemForm>) => void }

/** From – to, or the whole day. The end is required only when it is on another day. */
export function HoursFields({ form, onChange }: Props) {
  const isEndRequired = form.endDay !== ''

  return (
    <FormLine sign={<Icon name="clock" />}>
      {!form.allDay && (
        <>
          <TimeField
            label={t('From')}
            value={form.startTime}
            isRequired
            onChange={(startTime) => onChange({ startTime })}
          />
          –
          <TimeField
            label={isEndRequired ? t('To') : t('To (optional)')}
            value={form.endTime}
            isRequired={isEndRequired}
            onChange={(endTime) => onChange({ endTime })}
          />
        </>
      )}
      <ToggleButton isOn={form.allDay} onClick={() => onChange({ allDay: !form.allDay })}>
        {t('All day')}
      </ToggleButton>
    </FormLine>
  )
}
