import { useState } from 'react'

import { t } from '../../language/language'
import { addMonths, dayTitle, fromDayString, LOCALE, monthDays, monthTitle, toDayString } from './days'

type Props = {
  value: string // 2026-11-24; empty = nothing chosen
  min?: string // earlier days can't be chosen
  now: Date
  onChoose: (day: string) => void
}

/** A small month for choosing one day. The arrows only turn the pages, they choose nothing. */
export function MiniCalendar({ value, min = '', now, onChoose }: Props) {
  const [month, setMonth] = useState(value === '' ? now : fromDayString(value))
  const days = monthDays(month)
  const today = toDayString(now)

  return (
    <div className="mini-calendar">
      <div className="mini-calendar__header">
        <span className="mini-calendar__title">{monthTitle(month)}</span>
        <button
          className="mini-calendar__arrow"
          type="button"
          onClick={() => setMonth(addMonths(month, -1))}
          aria-label={t('Previous {unit}', { unit: t('month') })}
        >
          ‹
        </button>
        <button
          className="mini-calendar__arrow"
          type="button"
          onClick={() => setMonth(addMonths(month, 1))}
          aria-label={t('Next {unit}', { unit: t('month') })}
        >
          ›
        </button>
      </div>
      <div className="mini-calendar__grid">
        {days.slice(0, 7).map((day) => (
          <span key={day.getDay()} className="mini-calendar__name">
            {day.toLocaleDateString(LOCALE, { weekday: 'short' })}
          </span>
        ))}
        {days.map((day) => {
          const text = toDayString(day)
          let className = 'picker__option'
          if (day.getMonth() !== month.getMonth()) className += ' mini-calendar__day--outside'
          if (text === today) className += ' mini-calendar__day--today'
          return (
            <button
              key={text}
              className={className}
              type="button"
              aria-label={dayTitle(day)}
              aria-pressed={text === value}
              disabled={text < min} // 2026-11-24 sorts like a date, so comparing texts is enough
              onClick={() => onChoose(text)}
            >
              {day.getDate()}
            </button>
          )
        })}
      </div>
    </div>
  )
}
