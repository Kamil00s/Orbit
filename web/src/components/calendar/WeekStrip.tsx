import { t } from '../../language/language'
import { LOCALE, startOfDay, startOfWeek, toDayString, weekDays } from './days'

type Props = { day: Date; now: Date; onSelectDay: (day: Date) => void }

/** Seven days in a row above the day view on a phone: one tap to another day. */
export function WeekStrip({ day, now, onSelectDay }: Props) {
  const today = toDayString(startOfDay(now))

  return (
    <nav className="week-strip" aria-label={t('Days of this week')}>
      {weekDays(startOfWeek(day)).map((one) => {
        const name = toDayString(one)
        return (
          <button
            key={name}
            className={name === today ? 'week-strip__day week-strip__day--today' : 'week-strip__day'}
            type="button"
            aria-label={t('Show {day}', { day: name })}
            aria-current={name === toDayString(day) ? 'date' : undefined} // highlighted by CSS
            onClick={() => onSelectDay(one)}
          >
            {one.toLocaleDateString(LOCALE, { weekday: 'short' })}
            <strong>{one.getDate()}</strong>
          </button>
        )
      })}
    </nav>
  )
}
