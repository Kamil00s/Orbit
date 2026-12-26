import type { Activity } from '../../api/client'
import { activityColor } from './activityColor'

type Props = {
  activities: Activity[]
  shown: Activity
  onChoose: (title: string) => void
}

/** Buttons with everything that was counted, the most frequent first. */
export function ActivityPicker({ activities, shown, onChoose }: Props) {
  return (
    <div className="activity-picker">
      {activities.map((activity) => (
        <button
          key={activity.title}
          className="activity-picker__item"
          type="button"
          aria-pressed={activity === shown}
          onClick={() => onChoose(activity.title)}
        >
          <span className="category-dot" style={{ background: activityColor(activity) }} />
          {activity.title}
          <span className="activity-picker__count">{activity.total}</span>
        </button>
      ))}
    </div>
  )
}
