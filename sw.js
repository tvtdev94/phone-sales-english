// Opens instantly from the saved copy, then refreshes that copy in the background:
// new content shows up the next time the app is opened, and the app works offline.
const PREFIX = 'phone-sales-english-';
const CACHE = PREFIX + 'v1';
const FILES = ['./', 'style.css', 'app.js', 'parse-lessons.js', 'version.js', 'content/lessons.md', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE)
    .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'no-cache' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  // The origin is shared with other sites, so only this app's own old caches may be removed.
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  if (request.cache === 'no-store') return; // The update check must reach the network.
  const key = request.mode === 'navigate' ? self.registration.scope : request.url;
  const fresh = fetch(key, { cache: 'no-cache' }).then(async (res) => {
    if (res.ok) await (await caches.open(CACHE)).put(key, res.clone());
    return res;
  });
  event.waitUntil(fresh.catch(() => {}));
  event.respondWith(caches.open(CACHE).then((c) => c.match(key)).then((hit) => hit || fresh));
});
