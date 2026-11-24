type Props = {
  startTime: string
  endTime: string
  onChange: (hours: { startTime?: string; endTime?: string }) => void
}

/** From – to. Only the start is required. */
export function HoursFields({ startTime, endTime, onChange }: Props) {
  return (
    <div className="item-form__hours">
      <input
        className="input"
        type="time"
        value={startTime}
        onChange={(event) => onChange({ startTime: event.target.value })}
        aria-label="From"
        required
      />
      <span className="status">–</span>
      <input
        className="input"
        type="time"
        value={endTime}
        onChange={(event) => onChange({ endTime: event.target.value })}
        aria-label="To (optional)"
      />
    </div>
  )
}
