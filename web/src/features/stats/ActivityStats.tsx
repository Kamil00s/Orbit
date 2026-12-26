import type { CSSProperties } from 'react'

import type { Activity } from '../../api/client'
import { activityColor } from './activityColor'
import { WeekBars } from './WeekBars'
import { YearMap } from './YearMap'

type Props = { activity: Activity; now: Date }

/** Numbers and charts of one activity. */
export function ActivityStats({ activity, now }: Props) {
  const numbers = [
    { label: 'This week', value: activity.this_week },
    { label: 'This month', value: activity.this_month },
    { label: `Last ${activity.weeks.length} weeks`, value: activity.total },
    { label: 'Weeks in a row', value: activity.weeks_in_a_row },
  ]
  // a CSS variable set here and read by both charts in stats.css
  const style = { '--chart-color': activityColor(activity) } as CSSProperties

  return (
    <div style={style}>
      <dl className="stat-tiles">
        {numbers.map(({ label, value }) => (
          <div key={label} className="stat-tile">
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <WeekBars weeks={activity.weeks} />
      <YearMap weeks={activity.weeks} now={now} />
    </div>
  )
}
