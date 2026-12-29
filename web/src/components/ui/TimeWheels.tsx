import { t } from '../../language/language'
import { Wheel } from './Wheel'

type Props = {
  value: string // 09:30; empty = nothing chosen
  startAt: string // where the wheels stand when nothing is chosen
  onChange: (time: string) => void
}

const HOURS = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0')) // 00…23
const MINUTES = Array.from({ length: 12 }, (_, index) => String(index * 5).padStart(2, '0')) // 00…55

/** Two wheels: hours and minutes (every 5; any other minute can be typed in the field). */
export function TimeWheels({ value, startAt, onChange }: Props) {
  const isChosen = value !== ''
  const [hour, minute] = (isChosen ? value : startAt).split(':')

  return (
    <div className="time-wheels">
      <Wheel
        label={t('Hour')}
        options={HOURS}
        start={hour}
        isChosen={isChosen}
        onChoose={(chosen) => onChange(`${chosen}:${minute}`)}
      />
      :
      <Wheel
        label={t('Minutes')}
        options={MINUTES}
        start={minute}
        isChosen={isChosen}
        onChoose={(chosen) => onChange(`${hour}:${chosen}`)}
      />
    </div>
  )
}
