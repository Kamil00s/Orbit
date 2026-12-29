import { t } from '../../language/language'

type Props = {
  value: string // 09:30; empty = nothing chosen
  onChooseHour: (time: string) => void
  onChooseMinute: (time: string) => void
}

const HOURS = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0')) // 00…23
const MINUTES = Array.from({ length: 12 }, (_, index) => String(index * 5).padStart(2, '0')) // 00…55

/** All hours and minutes at once, so there is nothing to scroll. Other minutes can be typed. */
export function TimeOptions({ value, onChooseHour, onChooseMinute }: Props) {
  const [chosenHour, chosenMinute = '00'] = value.split(':')

  // tabIndex -1: the Tab key skips these 36 buttons, because on a keyboard typing is faster
  return (
    <>
      <div className="time-options" role="group" aria-label={t('Hour')}>
        {HOURS.map((hour) => (
          <button
            key={hour}
            className="picker__option"
            type="button"
            tabIndex={-1}
            aria-pressed={hour === chosenHour}
            onClick={() => onChooseHour(`${hour}:${chosenMinute}`)}
          >
            {hour}
          </button>
        ))}
      </div>
      <div className="time-options time-options--minutes" role="group" aria-label={t('Minutes')}>
        {MINUTES.map((minute) => (
          <button
            key={minute}
            className="picker__option"
            type="button"
            tabIndex={-1}
            aria-pressed={value !== '' && minute === chosenMinute}
            disabled={value === ''} // the hour first
            onClick={() => onChooseMinute(`${chosenHour}:${minute}`)}
          >
            :{minute}
          </button>
        ))}
      </div>
    </>
  )
}
