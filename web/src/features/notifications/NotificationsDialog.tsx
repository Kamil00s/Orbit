import type { ReminderMinutes } from '../../api/client'
import { Dialog } from '../../components/ui/Dialog'
import { t } from '../../language/language'

type Props = {
  canNotify: boolean
  isOn: boolean // in this browser
  onTurnOn: () => void
  onTurnOff: () => void
  onTest: () => void
  minutes: number | null
  onChangeMinutes: (minutes: ReminderMinutes) => void
  onClose: () => void
  isBusy: boolean
  errorMessage: string | null
}

const CHOICES: { minutes: ReminderMinutes; label: string }[] = [
  { minutes: 10, label: t('10 minutes before') },
  { minutes: 30, label: t('30 minutes before') },
  { minutes: 60, label: t('An hour before') },
  { minutes: 1440, label: t('A day before') },
  { minutes: null, label: t("Don't remind") },
]

/** Turns notifications on in this browser, and says when they come. */
export function NotificationsDialog({
  canNotify,
  isOn,
  onTurnOn,
  onTurnOff,
  onTest,
  minutes,
  onChangeMinutes,
  onClose,
  isBusy,
  errorMessage,
}: Props) {
  function changeMinutes(value: string) {
    const chosen = CHOICES.find((choice) => String(choice.minutes) === value)
    if (chosen) onChangeMinutes(chosen.minutes)
  }

  return (
    <Dialog title={t('Notifications')} onClose={onClose}>
      {!canNotify && (
        <p className="status">
          {t('Notifications don’t work here. They need an address with https, and on an iPhone Orbit must be added to the home screen first (Share → Add to Home Screen).')}
        </p>
      )}
      {canNotify && (
        <p className="status">
          {isOn ? t('This device gets notifications.') : t('Off on this device. Turn them on everywhere you want them.')}
        </p>
      )}
      <label className="notifications__choice">
        {t('Before events')}
        <select
          className="input"
          value={String(minutes)}
          onChange={(event) => changeMinutes(event.target.value)}
        >
          {CHOICES.map((choice) => (
            <option key={choice.label} value={String(choice.minutes)}>
              {choice.label}
            </option>
          ))}
        </select>
      </label>
      <p className="status">
        {t('Tasks with a date and all-day events: at 9:00 the day before and on that day. It’s quiet from 22:00 to 7:00: what would come at night, comes at 22:00.')}
      </p>
      {errorMessage && <p className="status status--error">{errorMessage}</p>}
      <div className="dialog__actions">
        {canNotify && !isOn && (
          <button className="button" type="button" onClick={onTurnOn} disabled={isBusy}>
            {t('Turn on')}
          </button>
        )}
        {isOn && (
          <>
            <button className="button" type="button" onClick={onTest} disabled={isBusy}>
              {t('Send a test')}
            </button>
            <button
              className="button button--quiet"
              type="button"
              onClick={onTurnOff}
              disabled={isBusy}
            >
              {t('Turn off')}
            </button>
          </>
        )}
        <button className="button button--quiet" type="button" onClick={onClose}>
          {t('Close')}
        </button>
      </div>
    </Dialog>
  )
}
