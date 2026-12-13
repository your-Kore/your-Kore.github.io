const CACHE_NAME = 'kore-shell-v2'
const APP_SHELL = ['./', './manifest.webmanifest', './icons/kore.svg', './icons/kore-192.png', './icons/kore-512.png']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  // Never cache authenticated or user-specific API responses.
  if (/\/auth\/v1\/|\/rest\/v1\/|\/storage\/v1\/|\/functions\/v1\//.test(url.pathname)) return
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then((response) => {
      if (response.ok) caches.open(CACHE_NAME).then((cache) => cache.put('./', response.clone()))
      return response
    }).catch(async () => (await caches.match('./')) || Response.error()))
    return
  }
  event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then((response) => {
    if (response.ok && response.type === 'basic') caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()))
    return response
  })))
})


// Push subscriptions are created only from the installed PWA settings screen.
self.addEventListener('push', (event) => {
  let payload = {}
  try { payload = event.data ? event.data.json() : {} } catch { payload = { body: event.data?.text() || '' } }
  const title = payload.title || 'Kore'
  const options = {
    body: payload.body || 'У тебя новое событие в Kore.',
    icon: new URL('./icons/kore-192.png', self.registration.scope).href,
    badge: new URL('./icons/kore-192.png', self.registration.scope).href,
    tag: payload.tag || 'kore-account-event',
    renotify: true,
    data: { url: payload.url || './' },
  }
  // Safari Home Screen apps require a visible notification for each push.
  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const targetUrl = new URL(event.notification.data?.url || './', self.registration.scope).href
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const appWindow = windows.find((client) => new URL(client.url).origin === self.location.origin)
    if (appWindow) {
      await appWindow.navigate(targetUrl)
      await appWindow.focus()
      return
    }
    await self.clients.openWindow(targetUrl)
  })())
})
