const CACHE_NAME = 'kore-shell-v1'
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
