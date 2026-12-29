import type { ReactNode } from 'react'

import { DateField } from '../../components/ui/DateField'
import { FormLine } from '../../components/ui/FormLine'
import { Icon } from '../../components/ui/Icon'
import { t } from '../../language/language'

type Props = {
  day: string // 2026-11-24; empty = no date
  isRequired: boolean
  now: Date
  onChange: (day: string) => void
  children?: ReactNode // more in the same line: the last day of an event
}

/** The line of the form with the day. */
export function DayField({ day, isRequired, now, onChange, children }: Props) {
  return (
    <FormLine sign={<Icon name="calendar" />}>
      <DateField
        label={t('Day')}
        value={day}
        isRequired={isRequired}
        now={now}
        onChange={onChange}
      />
      {children}
    </FormLine>
  )
}
