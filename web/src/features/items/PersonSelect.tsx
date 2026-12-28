import type { User } from '../../api/client'
import { FormRow } from '../../components/ui/FormRow'

type Props = { people: User[]; value: string; onChange: (personId: string) => void }

/** Whose calendar the event goes to. Someone else's calendar means a suggestion. */
export function PersonSelect({ people, value, onChange }: Props) {
  return (
    <FormRow label="Calendar">
      <select className="input" value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">My calendar</option>
        {people.map((person) => (
          <option key={person.id} value={person.id}>
            {person.username} (needs approval)
          </option>
        ))}
      </select>
    </FormRow>
  )
}
