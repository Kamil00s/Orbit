import type { CSSProperties } from 'react'

import type { Activity } from '../../api/client'
import { fromDayString, LOCALE } from '../../components/calendar/days'
import { t } from '../../language/language'
import { weekBars } from './chartData'

const WEEKS_SHOWN = 12

/** How many times in each of the last weeks. Plain divs: a bar is a box with a height. */
export function WeekBars({ weeks }: { weeks: Activity['weeks'] }) {
  return (
    <section className="stat-card">
      <h2>{t('Last {count} weeks', { count: WEEKS_SHOWN })}</h2>
      <ol className="week-bars">
        {weekBars(weeks, WEEKS_SHOWN).map(({ firstDay, count, height }, index) => (
          <li key={firstDay} style={{ '--index': index } as CSSProperties}>
            <div className="week-bars__space">
              <span className="week-bars__count">{count}</span>
              <div className="week-bars__bar" style={{ height: `${height}%` }} />
            </div>
            <span className="week-bars__day">
              {fromDayString(firstDay).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' })}
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
