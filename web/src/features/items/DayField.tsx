import { FormRow } from '../../components/ui/FormRow'
import { suggestDays } from './suggestDays'

type Props = {
  day: string // 2026-11-24; empty = no date
  isRequired: boolean
  now: Date
  onChange: (day: string) => void
}

/** The day: one tap on a suggestion, or any date from the browser's calendar. */
export function DayField({ day, isRequired, now, onChange }: Props) {
  const suggestions = suggestDays(now)
  if (!isRequired) suggestions.push({ label: 'No date', day: '' })

  return (
    <>
      <FormRow label="Day">
        <input
          className="input"
          type="date"
          value={day}
          onChange={(event) => onChange(event.target.value)}
          required={isRequired}
        />
      </FormRow>
      <div className="form-suggestions" role="group" aria-label="Suggested days">
        {suggestions.map((suggestion) => (
          <button
            key={suggestion.label}
            className="pill"
            type="button"
            aria-pressed={suggestion.day === day} // highlighted by CSS
            onClick={() => onChange(suggestion.day)}
          >
            {suggestion.label}
          </button>
        ))}
      </div>
    </>
  )
}
