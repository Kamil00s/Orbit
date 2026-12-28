import { addDays, fromDayString, toDayString } from '../../components/calendar/days'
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
          <input
            className="input"
            type="date"
            min={nextDay} // the browser won't let the form be saved with an earlier one
            value={endDay}
            onChange={(event) => onChange(event.target.value)}
            aria-label={t('Last day')}
          />
        </div>
      )}
    </>
  )
}
