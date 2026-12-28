import { afterEach, expect, test, vi } from 'vitest'

import { refreshPushDevice, turnOffPush, turnOnPush } from './pushDevice'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const KEY = 'AQID-_8' // bytes 1, 2, 3, 251, 255 in base64 with - and _

/** A browser that already has a subscription made with these bytes as the key. */
function browserWith(keyBytes: number[]) {
  const subscription = {
    options: { applicationServerKey: new Uint8Array(keyBytes).buffer },
    toJSON: () => ({ endpoint: 'https://push.example/1', keys: { p256dh: 'p', auth: 'a' } }),
    unsubscribe: vi.fn(),
  }
  const pushManager = {
    getSubscription: vi.fn().mockResolvedValue(subscription),
    subscribe: vi.fn().mockResolvedValue(subscription),
  }
  const registration = { pushManager }
  vi.stubGlobal('PushManager', class {})
  vi.stubGlobal('navigator', {
    language: 'en',
    serviceWorker: {
      getRegistration: vi.fn().mockResolvedValue(registration),
      register: vi.fn().mockResolvedValue(registration),
      ready: Promise.resolve(registration),
    },
  })
  const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', fetch)
  return { subscription, pushManager, fetch }
}

test('a browser with our key is on, and the server hears about it again', async () => {
  const { fetch } = browserWith([1, 2, 3, 251, 255])

  expect(await refreshPushDevice(KEY)).toBe(true)

  expect(fetch.mock.calls[0][0]).toBe('/api/notifications/device')
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
    endpoint: 'https://push.example/1',
    p256dh: 'p',
    auth: 'a',
    language: 'en',
  })
})

test('a key from an old database means it is off', async () => {
  const { fetch } = browserWith([9, 9])

  expect(await refreshPushDevice(KEY)).toBe(false)
  expect(fetch).not.toHaveBeenCalled()
})

test('turning on drops the old subscription first', async () => {
  const { subscription, pushManager } = browserWith([9, 9])
  vi.stubGlobal('Notification', { requestPermission: vi.fn().mockResolvedValue('granted') })

  expect(await turnOnPush(KEY)).toBe(true)

  expect(subscription.unsubscribe).toHaveBeenCalledOnce()
  expect(pushManager.subscribe.mock.calls[0][0].applicationServerKey).toBe(KEY)
})

test('no permission = nothing changes', async () => {
  const { pushManager } = browserWith([9, 9])
  vi.stubGlobal('Notification', { requestPermission: vi.fn().mockResolvedValue('denied') })

  expect(await turnOnPush(KEY)).toBe(false)
  expect(pushManager.subscribe).not.toHaveBeenCalled()
})

test('a browser without notifications: turning off (at logout) does nothing', async () => {
  await expect(turnOffPush()).resolves.toBeUndefined()
})
