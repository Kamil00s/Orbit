import { useRef, useState } from 'react'

import { useIsPhone } from '../../hooks/useIsPhone'
import { TimeOptions } from './TimeOptions'
import { readTime } from './timeText'

type Props = {
  label: string
  value: string // 09:30; empty = not filled in
  isRequired: boolean
  onChange: (time: string) => void
}

/** An hour: typed (9, 930, 9:30) or clicked in the grid that opens under the field. */
export function TimeField({ label, value, isRequired, onChange }: Props) {
  const isPhone = useIsPhone()
  const popoverRef = useRef<HTMLDivElement>(null)
  // What is being typed, exactly as typed. null = nobody is typing, show the value.
  const [typed, setTyped] = useState<string | null>(null)

  function choose(time: string) {
    setTyped(null)
    onChange(time)
  }

  return (
    <div className="picker">
      <input
        className="input picker__field picker__field--time"
        inputMode={isPhone ? 'none' : 'numeric'} // none = no keyboard, it would cover the grid
        autoComplete="off"
        placeholder="--:--"
        value={typed ?? value}
        onChange={(event) => {
          setTyped(event.target.value)
          onChange(readTime(event.target.value))
        }}
        onClick={() => popoverRef.current?.showPopover()}
        onKeyDown={(event) => {
          if (event.key === 'Tab') popoverRef.current?.hidePopover()
        }}
        onBlur={() => setTyped(null)} // 930 becomes 09:30
        aria-label={label}
        required={isRequired}
      />
      <div ref={popoverRef} className="picker__popover" popover="auto">
        <TimeOptions
          value={value}
          onChooseHour={choose} // stays open: the minutes are next
          onChooseMinute={(time) => {
            choose(time)
            popoverRef.current?.hidePopover()
          }}
        />
      </div>
    </div>
  )
}
