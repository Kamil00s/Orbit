import type { Guest, User } from '../../api/client'
import { FormLine } from '../../components/ui/FormLine'
import { Icon } from '../../components/ui/Icon'
import { ToggleButton } from '../../components/ui/ToggleButton'
import { t } from '../../language/language'

type Props = {
  people: User[] // whom I can invite
  guests: Guest[] // who is already invited, with their answers
  value: number[] // ids of the chosen ones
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

  /** "anna", or "anna · accepted" when she was already invited. */
  function nameWithStatus(person: User) {
    const status = guests.find((guest) => guest.user.id === person.id)?.status
    return status === undefined ? person.username : `${person.username} · ${t(status)}`
  }

  return (
    <FormLine sign={<Icon name="people" />}>
      <span>{t('Invite')}</span>
      {everyone.map((person) => (
        <ToggleButton
          key={person.id}
          isOn={value.includes(person.id)}
          onClick={() => toggle(person.id)}
        >
          {nameWithStatus(person)}
        </ToggleButton>
      ))}
    </FormLine>
  )
}
