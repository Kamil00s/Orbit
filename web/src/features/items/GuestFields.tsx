import type { Guest, User } from '../../api/client'

type Props = {
  people: User[] // whom I can invite
  guests: Guest[] // who is already invited, with their answers
  value: number[] // ids of the ticked ones
  onChange: (guestIds: number[]) => void
}

/** Who takes part in the event. Everyone decides for themselves whether they accept. */
export function GuestFields({ people, guests, value, onChange }: Props) {
  // A guest stays on the list even when we don't share calendars anymore
  const invited = guests.map((guest) => guest.user)
  const others = people.filter((person) => invited.every((user) => user.id !== person.id))
  const everyone = [...invited, ...others]
  if (everyone.length === 0) return null

  function toggle(id: number) {
    onChange(value.includes(id) ? value.filter((other) => other !== id) : [...value, id])
  }

  return (
    <fieldset className="guest-fields form-card">
      <legend>Invite</legend>
      {everyone.map((person) => (
        <label key={person.id} className="form-row">
          <span className="form-row__label">{person.username}</span>
          <span className="guest-fields__status">
            {guests.find((guest) => guest.user.id === person.id)?.status}
          </span>
          <input
            className="switch"
            type="checkbox"
            checked={value.includes(person.id)}
            onChange={() => toggle(person.id)}
            aria-label={person.username}
          />
        </label>
      ))}
    </fieldset>
  )
}
