const base = self.registration.scope;
const prefix = 'game-skills:' + base + ':';
const cacheName = prefix + 'e6818e116268eb7b';
const files = ["index.html", "app.js", "local-reader.js", "personal.js", "style.css", "manifest.webmanifest", "catalog.json", "apple-touch-icon.png", "icon-192.png", "icon-512.png"];
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(files.map(file => new Request(new URL(file, base), { cache: 'reload' })));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await self.clients.claim();
    let upgraded = false;
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) {
        upgraded = true;
        await caches.delete(key);
      }
    }
    // A QR scan can open an old cached page that predates support for personal libraries.
    if (!upgraded) return;
    const windows = await self.clients.matchAll({ type: 'window' });
    for (const client of windows) {
      const url = new URL(client.url);
      if (url.searchParams.get('personal') === '1' && url.hash.startsWith('#unlock=')) {
        // Navigation can only finish after this worker has activated.
        client.navigate(client.url).catch(() => {});
      }
    }
  })());
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(base)) return;
  if (event.request.url === new URL('personal.bin', base).href) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const key = event.request.mode === 'navigate' ? new URL('index.html', base).href : event.request;
    return await cache.match(key) || fetch(event.request);
  })());
});
