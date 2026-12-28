import type { ItemType } from '../../api/client'
import { ITEM_TYPE_NAMES, ITEM_TYPES } from '../../components/item/itemTypes'
import { t } from '../../language/language'

type Props = { value: ItemType; onChange: (type: ItemType) => void }

/** An event or a task. What it is about, the category tells. */
export function TypePicker({ value, onChange }: Props) {
  return (
    <div className="type-picker" role="group" aria-label={t('Kind')}>
      {ITEM_TYPE_NAMES.map((type) => (
        <button
          key={type}
          className="type-picker__item"
          type="button"
          aria-pressed={type === value}
          onClick={() => onChange(type)}
        >
          {ITEM_TYPES[type].label}
        </button>
      ))}
    </div>
  )
}
