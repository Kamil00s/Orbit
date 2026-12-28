// Service worker: a small program that the browser keeps even when Orbit is closed.
// It does one thing: shows notifications. Registered by src/api/pushDevice.ts.

// A message came from the server (backend/app/push.py)
self.addEventListener('push', (event) => {
  const { title, body } = event.data.json()
  // waitUntil: the browser must not stop this program before the notification is shown
  event.waitUntil(self.registration.showNotification(title, { body, icon: '/icon-192.png' }))
})

// A click shows Orbit: the open tab, or a new one
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window' })
      .then(([tab]) => (tab ? tab.focus() : self.clients.openWindow('/'))),
  )
})
