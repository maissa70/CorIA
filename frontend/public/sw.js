// Service worker de CorIA : rend l'application installable et rapide à rouvrir.
// Règle de confidentialité : rien sous /api/ n'est jamais mis en cache (données de santé, session).
const VERSION = 'coria-v1'
const SHELL = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return // toujours le réseau, jamais de cache

  // Pages : réseau d'abord (version à jour), sinon l'interface en cache.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copie = res.clone()
          caches.open(VERSION).then((c) => c.put('/', copie))
          return res
        })
        .catch(() => caches.match('/')),
    )
    return
  }

  // Fichiers compilés (noms uniques par version) : cache d'abord.
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/') || url.pathname.startsWith('/images/')) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) {
          const copie = res.clone()
          caches.open(VERSION).then((c) => c.put(req, copie))
        }
        return res
      })),
    )
  }
})
