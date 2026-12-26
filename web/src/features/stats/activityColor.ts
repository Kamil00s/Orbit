import type { Activity } from '../../api/client'
import { cssColor } from '../../components/category/categoryColor'

/** The color of its category; without one, the accent (gray charts would look switched off). */
export function activityColor(activity: Activity): string {
  return activity.color === null ? 'var(--color-accent)' : cssColor(activity.color)
}
