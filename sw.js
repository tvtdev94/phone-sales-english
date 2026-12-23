// Each release is saved as one complete set of files and served only from that set.
// A new set is accepted only when every file matches its hash below, so files from two
// releases can never mix, even while the CDN is still serving some old ones.
// VERSION and HASHES are written by release.mjs.
const VERSION = '1.1.2';
const HASHES = {
  "./": "2894a37d29370932377b9291e8ab11c3e358c8e0db2123c197549e3816c5f482",
  "style.css": "2409fc9ff322806da04906a3e26667e63eb6368420868bd2ae8be1737e0ca9df",
  "app.js": "a4ca7893a0735fadedd24c2dbb9b7c7725e9bcc4ff004994a6f13164a8b238b9",
  "parse-lessons.js": "cedb477cf96ced1fb54327ee3d6ca73410a160cbb03b1a24b1f956d8a68ef0be",
  "version.js": "4bd26b849a2b6c4d212e8a5df701f1c91fe5cfd82a9066e0d57789407cdfc8df",
  "content/lessons.md": "a9010655750f2f8600400e2c88175c7c2780474d2dd262b22513b52015fcc737",
  "manifest.webmanifest": "5b3013f5b73d0da05d6c8036f8a484d0a3694f1bc3d01f10e7b2c18c9c299f5b",
  "icons/icon-192.png": "56c57b2346f19520e61f3c2aa6d9dc68b72888fcebb8bca013986791b64bb012",
  "icons/icon-512.png": "119c151ffe4b62b9ca887f80b065b030c6cab5169713a7f1d1442dcb998042f8",
  "icons/apple-touch-icon.png": "becb6f1dfdb940de317ab2cf23a72b63b856ab7a5f3e594589076695abb55106"
};
const PREFIX = 'phone-sales-english-';
const CACHE = PREFIX + VERSION;
const UNVERSIONED_CACHE = PREFIX + 'v1'; // Used by releases before 1.1.2, which could mix files.

async function saveRelease() {
  const files = await Promise.all(Object.entries(HASHES).map(async ([file, expected]) => {
    const res = await fetch(`${file}?v=${VERSION}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
    const digest = await crypto.subtle.digest('SHA-256', await res.clone().arrayBuffer());
    const actual = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
    if (actual !== expected) throw new Error(`${file}: not the ${VERSION} copy yet`);
    return [file, res];
  }));
  const cache = await caches.open(CACHE);
  await Promise.all(files.map(([file, res]) => cache.put(file, res)));
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    await saveRelease();
    // Those older releases have no way to ask for this one, so replace them right away.
    if (await caches.has(UNVERSIONED_CACHE)) await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const fromUnversioned = await caches.has(UNVERSIONED_CACHE);
    // The origin is shared with other sites, so only this app's own old caches may be removed.
    const old = (await caches.keys()).filter((k) => k.startsWith(PREFIX) && k !== CACHE);
    await Promise.all(old.map((k) => caches.delete(k)));
    await self.clients.claim();
    if (fromUnversioned) {
      // Not awaited: the reloaded page waits for this activation to finish.
      self.clients.matchAll({ type: 'window' }).then((pages) => pages.forEach((p) => p.navigate(p.url)));
    }
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'version') event.ports[0].postMessage(VERSION);
  if (event.data === 'activate') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  const key = request.mode === 'navigate' ? self.registration.scope : request.url;
  event.respondWith((async () => {
    const hit = await caches.match(key, { cacheName: CACHE, ignoreSearch: true });
    if (hit) return hit;
    // Another site on this origin may have cleared the saved set: save it again.
    if (request.mode === 'navigate') event.waitUntil(saveRelease().catch(() => {}));
    return fetch(request);
  })());
});
