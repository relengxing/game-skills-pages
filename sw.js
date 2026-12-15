const base = self.registration.scope;
const prefix = 'game-skills:' + base + ':';
const cacheName = prefix + '04bc4cecd4fcae63';
const files = ["index.html", "app.js", "local-reader.js", "style.css", "manifest.webmanifest", "catalog.json", "apple-touch-icon.png", "icon-192.png", "icon-512.png"];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files.map(file => new Request(new URL(file, base), {cache:'reload'})))));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(base)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const key = event.request.mode === 'navigate' ? new URL('index.html', base).href : event.request;
    return await cache.match(key) || fetch(event.request);
  })());
});
