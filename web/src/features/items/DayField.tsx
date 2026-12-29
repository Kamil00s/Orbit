import { DateField } from '../../components/ui/DateField'
import { FormLine } from '../../components/ui/FormLine'
import { Icon } from '../../components/ui/Icon'
import { t } from '../../language/language'

type Props = {
  day: string // 2026-11-24; empty = no date
  now: Date
  onChange: (day: string) => void
}

/** The day of a task: one date, not required. */
export function DayField({ day, now, onChange }: Props) {
  return (
    <FormLine sign={<Icon name="calendar" />}>
      <DateField label={t('Day')} value={day} now={now} onChange={onChange} />
    </FormLine>
  )
}
