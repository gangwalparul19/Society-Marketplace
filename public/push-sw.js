// Part of the service worker (see vite.config.ts). Shows what the server pushes, with the app closed.
self.addEventListener('push', (event) => {
  let news = {}
  try {
    news = event.data?.json() ?? {}
  } catch {
    // A push must still show something, or the browser may stop delivering them.
  }
  event.waitUntil(
    self.registration.showNotification(news.title || 'Something new', {
      body: news.body,
      icon: '/icons/icon-192.png',
      // The small mark in Android's status bar.
      badge: '/icons/badge-96.png',
      // The same one sent twice replaces itself.
      tag: news.id ? `news-${news.id}` : undefined,
      vibrate: [200, 100, 200],
      data: { link: news.link || '/notifications' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL(event.notification.data?.link || '/', self.location.origin)
  // Only ever this app.
  const address = target.origin === self.location.origin ? target.href : self.location.origin
  event.waitUntil(
    (async () => {
      const [open] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      if (open) {
        try {
          await open.focus()
          await open.navigate(address)
          return
        } catch {
          // A window this worker does not control cannot be moved; open another.
        }
      }
      await self.clients.openWindow(address)
    })(),
  )
})
