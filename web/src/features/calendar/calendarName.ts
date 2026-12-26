import type { User } from '../../api/client'

/** Whose calendar is on the screen: "anna's calendar", or "me + anna" when several are. */
export function calendarName(shown: User[]): string {
  if (shown.length === 0) return 'No calendar selected'
  if (shown.length === 1) return `${shown[0].username}'s calendar`
  return shown.map((user) => user.username).join(' + ')
}
