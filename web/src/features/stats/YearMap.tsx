import { useState, type CSSProperties } from 'react'

import type { Activity } from '../../api/client'
import { toDayString } from '../../components/calendar/days'
import { t } from '../../language/language'
import { describeDay, monthLabel, yearDays, type YearDay } from './chartData'

type Props = { weeks: Activity['weeks']; now: Date }

/** A square for every day, a column for every week, like the map of commits on GitHub. */
export function YearMap({ weeks, now }: Props) {
  const [pointed, setPointed] = useState<YearDay | null>(null) // the day under the mouse

  return (
    <section className="stat-card">
      <h2>{t('Day by day')}</h2>
      <div className="year-map__months" aria-hidden="true">
        {weeks.map((week, index) => (
          <span key={week.first_day}>{monthLabel(weeks, index)}</span>
        ))}
      </div>
      <div className="year-map" onMouseLeave={() => setPointed(null)}>
        {yearDays(weeks, now).map((yearDay, index) => (
          <span
            key={toDayString(yearDay.day)}
            className="year-map__day"
            // more than 3 times a day looks the same as 3
            data-level={Math.min(yearDay.count, 3)}
            style={{ '--index': Math.floor(index / 7) } as CSSProperties}
            onMouseEnter={() => setPointed(yearDay)}
          />
        ))}
      </div>
      <p className="year-map__caption">
        {pointed === null ? t('Point at a square or tap it to see the day.') : describeDay(pointed)}
      </p>
    </section>
  )
}
