import {
  CALENDAR_MODE_NAMES,
  CALENDAR_MODES,
  type CalendarMode,
} from '../../components/calendar/calendarModes'
import { t } from '../../language/language'

type Props = {
  mode: CalendarMode
  day: Date
  isPhone: boolean
  onChangeMode: (mode: CalendarMode) => void
  onPrevious: () => void
  onToday: () => void
  onNext: () => void
}

export function CalendarHeader({
  mode,
  day,
  isPhone,
  onChangeMode,
  onPrevious,
  onToday,
  onNext,
}: Props) {
  const { title, shortTitle } = CALENDAR_MODES[mode]

  return (
    <header className="calendar-header" data-tour="navigation">
      <h2 className="calendar-header__title">{isPhone ? shortTitle(day) : title(day)}</h2>
      <button className="button button--outline" type="button" onClick={onToday}>
        {t('Today')}
      </button>
      <button
        className="button button--outline"
        type="button"
        onClick={onPrevious}
        aria-label={t('Previous {unit}', { unit: t(mode) })}
      >
        ‹
      </button>
      <button
        className="button button--outline"
        type="button"
        onClick={onNext}
        aria-label={t('Next {unit}', { unit: t(mode) })}
      >
        ›
      </button>
      <div className="calendar-header__modes">
        {CALENDAR_MODE_NAMES.map((name) => (
          <button
            key={name}
            className="button button--outline"
            type="button"
            aria-pressed={name === mode} // CSS highlights the chosen one
            onClick={() => onChangeMode(name)}
          >
            {CALENDAR_MODES[name].label}
          </button>
        ))}
      </div>
    </header>
  )
}
