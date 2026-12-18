/* Makes Chalker open without a connection. Files come from the saved copy first,
   and are refreshed in the background, so updates appear the next time you open it. */
const CACHE = 'chalker-1';
const FILES = ['./', 'index.html', 'style.css', 'engine.js', 'rules.js', 'app.js', 'manifest.webmanifest',
  'font-score.woff2', 'font-text.woff2', 'icon-192.png', 'icon-512.png', 'icon-maskable.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('chalker-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  const refresh = fetch(new Request(url.href, { cache: 'no-cache' })).then(async r => {
    if (r.ok && !r.redirected) await (await caches.open(CACHE)).put(key, r.clone());
    return r;
  });
  e.respondWith(caches.open(CACHE).then(c => c.match(key, { ignoreSearch: true })).then(hit => hit || refresh));
  e.waitUntil(refresh.catch(() => {}));
});
