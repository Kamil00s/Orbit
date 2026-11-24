import type { User } from '../../api/client'

type Props = { people: User[]; value: string; onChange: (personId: string) => void }

/** Whose calendar the event goes to. Someone else's calendar means a suggestion. */
export function PersonSelect({ people, value, onChange }: Props) {
  return (
    <select
      className="input"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      aria-label="Calendar"
    >
      <option value="">My calendar</option>
      {people.map((person) => (
        <option key={person.id} value={person.id}>
          {person.username} (needs approval)
        </option>
      ))}
    </select>
  )
}
