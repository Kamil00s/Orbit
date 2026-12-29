import { useRef, useState } from 'react'

import { useIsPhone } from '../../hooks/useIsPhone'
import { readTime } from './timeText'
import { TimeWheels } from './TimeWheels'

type Props = {
  label: string
  value: string // 09:30; empty = not filled in
  startAt?: string // where the wheels stand when the field is empty
  isRequired: boolean
  onChange: (time: string) => void
}

/** An hour: scrolled on the wheels that open under the field, or typed (9, 930, 9:30). */
export function TimeField({ label, value, startAt = '', isRequired, onChange }: Props) {
  const isPhone = useIsPhone()
  const popoverRef = useRef<HTMLDivElement>(null)
  const [isOpen, setIsOpen] = useState(false)
  // What is being typed, exactly as typed. null = nobody is typing, show the value.
  const [typed, setTyped] = useState<string | null>(null)

  return (
    <div className="picker">
      <input
        className="input picker__field picker__field--time"
        inputMode={isPhone ? 'none' : 'numeric'} // none = no keyboard, it would cover the wheels
        autoComplete="off"
        placeholder="--:--"
        value={typed ?? value}
        onChange={(event) => {
          popoverRef.current?.hidePopover() // typing instead of scrolling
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
      <div
        ref={popoverRef}
        className="picker__popover picker__popover--time"
        popover="auto"
        onToggle={(event) => setIsOpen(event.newState === 'open')} // the browser opened or closed it
      >
        {/* drawn only when open, so every time they start from the current hour */}
        {isOpen && (
          <TimeWheels
            value={value}
            startAt={startAt === '' ? '12:00' : startAt}
            onChange={(time) => {
              setTyped(null)
              onChange(time)
            }}
          />
        )}
      </div>
    </div>
  )
}
