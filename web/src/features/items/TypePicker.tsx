import type { ItemType } from '../../api/client'
import { ITEM_TYPE_NAMES, ITEM_TYPES } from '../../components/item/itemTypes'

type Props = { value: ItemType; onChange: (type: ItemType) => void }

const COMMON = ITEM_TYPE_NAMES.filter((type) => ITEM_TYPES[type].isCommon)
const OTHER = ITEM_TYPE_NAMES.filter((type) => !ITEM_TYPES[type].isCommon)

/** What kind of thing it is: buttons for the common types, a list for the rest. */
export function TypePicker({ value, onChange }: Props) {
  const isOther = OTHER.includes(value)

  return (
    <div className="type-picker" role="group" aria-label="Kind">
      {COMMON.map((type) => (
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
      <select
        className="type-picker__item"
        data-chosen={isOther} // aria-pressed is only for buttons
        value={isOther ? value : ''}
        onChange={(event) => onChange(event.target.value as ItemType)}
        aria-label="Other type"
      >
        <option value="" disabled>
          Other…
        </option>
        {OTHER.map((type) => (
          <option key={type} value={type}>
            {ITEM_TYPES[type].label}
          </option>
        ))}
      </select>
    </div>
  )
}
