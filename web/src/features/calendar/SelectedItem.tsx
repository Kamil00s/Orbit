import type { Item } from '../../api/client'
import { isTimed } from '../../components/item/itemTime'
import { EditItem } from '../items/EditItem'
import { InvitedEvent } from '../sharing/InvitedEvent'
import { SharedEventDialog } from '../sharing/SharedEventDialog'
import { t } from '../../language/language'

type Props = { item: Item; onDeleted: (item: Item) => void; onClose: () => void }

/** The window of a clicked item. Mine can be edited, someone else's is read-only. */
export function SelectedItem({ item, onDeleted, onClose }: Props) {
  if (isTimed(item) && item.sharedBy) {
    return (
      <SharedEventDialog
        event={item}
        note={t("{name}'s calendar", { name: item.sharedBy.username })}
        action={null}
        onClose={onClose}
        isSaving={false}
        errorMessage={null}
      />
    )
  }
  if (isTimed(item) && item.invited_by) {
    return <InvitedEvent event={item} owner={item.invited_by} onClose={onClose} />
  }
  return <EditItem item={item} onDeleted={onDeleted} onClose={onClose} />
}
