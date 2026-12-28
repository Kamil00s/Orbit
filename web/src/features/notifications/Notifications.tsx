import { canNotify } from '../../api/pushDevice'
import {
  useNotificationSettings,
  usePushDevice,
  useSendTestNotification,
  useSetReminderMinutes,
  useTurnOffPush,
  useTurnOnPush,
} from '../../hooks/useNotifications'
import { t } from '../../language/language'
import { NotificationsDialog } from './NotificationsDialog'

/** Connects the notifications window with the server and the browser. */
export function Notifications({ onClose }: { onClose: () => void }) {
  const settings = useNotificationSettings()
  const publicKey = settings.data?.public_key
  const device = usePushDevice(publicKey)
  const turnOn = useTurnOnPush()
  const turnOff = useTurnOffPush()
  const setMinutes = useSetReminderMinutes()
  const sendTest = useSendTestNotification()

  const error =
    settings.error ?? device.error ?? turnOn.error ?? turnOff.error ?? setMinutes.error ?? sendTest.error
  const isRefused = turnOn.data === false // the question was answered with "no"

  return (
    <NotificationsDialog
      canNotify={canNotify()}
      isOn={device.data ?? false}
      onTurnOn={() => publicKey !== undefined && turnOn.mutate(publicKey)}
      onTurnOff={() => turnOff.mutate()}
      onTest={() => sendTest.mutate()}
      // while saving, already the new choice
      minutes={setMinutes.isPending ? setMinutes.variables : (settings.data?.reminder_minutes ?? null)}
      onChangeMinutes={(minutes) => setMinutes.mutate(minutes)}
      onClose={onClose}
      isBusy={settings.isPending || turnOn.isPending || turnOff.isPending || sendTest.isPending}
      errorMessage={
        isRefused
          ? t('The browser blocks notifications from Orbit. Allow them in its settings.')
          : (error?.message ?? null)
      }
    />
  )
}
