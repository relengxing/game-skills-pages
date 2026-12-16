const base = self.registration.scope;
const prefix = 'game-skills:' + base + ':';
const cacheName = prefix + '4ce10c45159bce0e';
const files = ["index.html", "app.js", "indexing.js", "rail.js", "local-reader.js", "personal.js", "style.css", "horizon.svg", "emblems.svg", "manifest.webmanifest", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "catalog.json"];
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
    // Only run on an actual cache transition, never on first install or a normal navigation.
    if (!upgraded) return;
    const windows = await self.clients.matchAll({ type: 'window' });
    // Upgrade the foreground app once. Leave other tabs alone, including background readers.
    // QR scans can also open an older page without personal-library support.
    const foreground = windows.filter(client => client.focused && client.visibilityState === 'visible');
    const scan = foreground.find(client => {
      const url = new URL(client.url);
      return url.searchParams.get('personal') === '1' && url.hash.startsWith('#unlock=');
    });
    // Multiple windows can report focus. Avoid discarding an unrelated reader's current view.
    const current = scan || (foreground.length === 1 ? foreground[0] : null);
    if (current) {
      const url = new URL(current.url);
      const appHome = url.href === base || url.href === new URL('index.html', base).href;
      if (appHome || scan) {
        // Navigation must not block activation: loading the new page needs the new worker.
        current.navigate(current.url).catch(() => {});
      }
    }
  })());
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(base)) return;
  if (new URL(event.request.url).pathname === new URL('personal.bin', base).pathname) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const key = event.request.mode === 'navigate' ? new URL('index.html', base).href : event.request;
    return await cache.match(key) || fetch(event.request);
  })());
});
