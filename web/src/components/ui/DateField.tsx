import { useId, useRef } from 'react'

import { t } from '../../language/language'
import { fromDayString, shortDay, shortDayWithYear } from '../calendar/days'
import { MiniCalendar } from '../calendar/MiniCalendar'

type Props = {
  label: string
  value: string // 2026-11-24; empty = no date
  min?: string
  isRequired?: boolean // then the date can be changed, but not removed
  now: Date
  onChange: (day: string) => void
}

/** A button with the date; a click opens a small calendar under it. */
export function DateField({ label, value, min, isRequired = false, now, onChange }: Props) {
  const id = useId() // unique on the page: it connects the button with its own popover
  const popoverRef = useRef<HTMLDivElement>(null)

  function choose(day: string) {
    onChange(day)
    popoverRef.current?.hidePopover()
  }

  const text = value === '' ? t('Choose a date') : dateText(fromDayString(value), now)

  return (
    <div className="picker">
      {/* popoverTarget: the browser itself opens and closes the element with this id */}
      <button
        className="input picker__field"
        type="button"
        popoverTarget={id}
        aria-label={`${label}: ${text}`}
      >
        {text}
      </button>
      <div ref={popoverRef} id={id} className="picker__popover" popover="auto">
        {/* a new key = a new calendar, so it shows the month of the new date */}
        <MiniCalendar key={value} value={value} min={min} now={now} onChoose={choose} />
        {!isRequired && value !== '' && (
          <button className="link-button" type="button" onClick={() => choose('')}>
            {t('No date')}
          </button>
        )}
      </div>
    </div>
  )
}

/** The year only when it isn't this one. */
function dateText(day: Date, now: Date): string {
  return day.getFullYear() === now.getFullYear() ? shortDay(day) : shortDayWithYear(day)
}
