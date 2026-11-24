import { weekTitle } from '../../components/calendar/days'

type Props = {
  monday: Date
  onPrevious: () => void
  onToday: () => void
  onNext: () => void
  onLogout: () => void
}

export function CalendarHeader({ monday, onPrevious, onToday, onNext, onLogout }: Props) {
  return (
    <header className="calendar-header">
      <h1 className="calendar-header__title">{weekTitle(monday)}</h1>
      <button className="button button--outline" type="button" onClick={onToday}>
        Dziś
      </button>
      <button
        className="button button--outline"
        type="button"
        onClick={onPrevious}
        aria-label="Poprzedni tydzień"
      >
        ‹
      </button>
      <button
        className="button button--outline"
        type="button"
        onClick={onNext}
        aria-label="Następny tydzień"
      >
        ›
      </button>
      <button
        className="button button--quiet calendar-header__logout"
        type="button"
        onClick={onLogout}
      >
        Wyloguj
      </button>
    </header>
  )
}
