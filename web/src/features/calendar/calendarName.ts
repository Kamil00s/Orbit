import type { User } from '../../api/client'
import { t } from '../../language/language'

/** Whose calendar is on the screen: "anna's calendar", or "me + anna" when several are. */
export function calendarName(shown: User[]): string {
  if (shown.length === 0) return t('No calendar selected')
  if (shown.length === 1) return t("{name}'s calendar", { name: shown[0].username })
  return shown.map((user) => user.username).join(' + ')
}
