// Notifications in this browser. The browser does the hard part (Push API); here we only turn it
// on and off and tell our server the address that the browser got.
import { LANGUAGE } from '../language/language'
import { savePushDevice } from './client'

/** Not possible without HTTPS, and on an iPhone only when Orbit is on the home screen. */
export function canNotify(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window
}

async function currentSubscription(): Promise<PushSubscription | null> {
  if (!canNotify()) return null
  const registration = await navigator.serviceWorker.getRegistration()
  return (await registration?.pushManager.getSubscription()) ?? null
}

/** The browser returns the key as bytes, the server as text (base64, with - and _). */
function keyAsText(key: ArrayBuffer | null): string {
  const letters = String.fromCharCode(...new Uint8Array(key ?? new ArrayBuffer(0)))
  return btoa(letters).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

function sendToServer(subscription: PushSubscription): Promise<void> {
  const { endpoint = '', keys = {} } = subscription.toJSON()
  return savePushDevice({ endpoint, p256dh: keys.p256dh, auth: keys.auth, language: LANGUAGE })
}

/** Is it on here? If so, reminds the server about this browser: its address or language could
 * have changed. After a new, empty database the server has another key, and that means "off". */
export async function refreshPushDevice(publicKey: string): Promise<boolean> {
  const subscription = await currentSubscription()
  if (subscription === null) return false
  if (keyAsText(subscription.options.applicationServerKey) !== publicKey) return false
  await sendToServer(subscription)
  return true
}

/** Asks the person for permission and turns notifications on. False = they didn't agree. */
export async function turnOnPush(publicKey: string): Promise<boolean> {
  if ((await Notification.requestPermission()) !== 'granted') return false
  await turnOffPush() // an old one, made with another key, would be an error below
  await navigator.serviceWorker.register('/sw.js')
  const registration = await navigator.serviceWorker.ready // registered and already working
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true, // a promise required by browsers: every message shows something
    applicationServerKey: publicKey,
  })
  await sendToServer(subscription)
  return true
}

/** Only the browser is told. The server learns about it with the next notification. */
export async function turnOffPush(): Promise<void> {
  const subscription = await currentSubscription()
  await subscription?.unsubscribe()
}
