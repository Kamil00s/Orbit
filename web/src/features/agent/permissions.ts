import type { Permission } from '../../api/client'
import { t } from '../../language/language'

/** What a key can allow, in the order in which it is shown. */
export const PERMISSIONS: { name: Permission; label: string; hint: string }[] = [
  { name: 'read', label: t('Read'), hint: t('see events, tasks and categories') },
  { name: 'add', label: t('Add'), hint: t('new events and tasks') },
  { name: 'change', label: t('Change'), hint: t('edit what is there, tick tasks') },
  { name: 'delete', label: t('Delete'), hint: t('remove for good, without undo') },
]
