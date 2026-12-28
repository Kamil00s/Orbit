import type { ReactNode } from 'react'

import { addDays, toDayString } from '../../components/calendar/days'
import { FormLine } from '../../components/ui/FormLine'
import { Icon } from '../../components/ui/Icon'
import { ToggleButton } from '../../components/ui/ToggleButton'
import { t } from '../../language/language'

type Props = {
  day: string // 2026-11-24; empty = no date
  isRequired: boolean
  now: Date
  onChange: (day: string) => void
  children?: ReactNode // more in the same line: the last day of an event
}

/** The day: any date from the browser's calendar, or one click for tomorrow. */
export function DayField({ day, isRequired, now, onChange, children }: Props) {
  const tomorrow = toDayString(addDays(now, 1))
  const isTomorrow = day === tomorrow
  const withoutTomorrow = isRequired ? toDayString(now) : '' // where the second click goes back

  return (
    <FormLine sign={<Icon name="calendar" />}>
      <input
        className="input"
        type="date"
        value={day}
        onChange={(event) => onChange(event.target.value)}
        aria-label={t('Day')}
        required={isRequired}
      />
      <ToggleButton
        isOn={isTomorrow}
        onClick={() => onChange(isTomorrow ? withoutTomorrow : tomorrow)}
      >
        {t('Tomorrow')}
      </ToggleButton>
      {!isRequired && day !== '' && (
        <button className="link-button" type="button" onClick={() => onChange('')}>
          {t('No date')}
        </button>
      )}
      {children}
    </FormLine>
  )
}
