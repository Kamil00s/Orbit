import { addDays, fromDayString, toDayString } from '../../components/calendar/days'
import { DateField } from '../../components/ui/DateField'
import { ToggleButton } from '../../components/ui/ToggleButton'
import { t } from '../../language/language'

type Props = {
  day: string // the first day; empty = not chosen yet
  endDay: string // the last one; empty = the event takes one day
  now: Date
  onChange: (endDay: string) => void
}

/** "Several days": a button that shows one more date. Most events take one day, so it's hidden. */
export function LastDayField({ day, endDay, now, onChange }: Props) {
  const nextDay = toDayString(addDays(day === '' ? now : fromDayString(day), 1))
  const isOn = endDay !== ''

  return (
    <>
      <ToggleButton isOn={isOn} onClick={() => onChange(isOn ? '' : nextDay)}>
        {t('Several days')}
      </ToggleButton>
      {isOn && (
        <div className="form-line__sentence">
          {t('until')}
          <DateField
            label={t('Last day')}
            value={endDay}
            min={nextDay}
            isRequired // the button above removes it
            now={now}
            onChange={onChange}
          />
        </div>
      )}
    </>
  )
}
