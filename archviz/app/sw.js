/* Dom – wizualizacje: service worker (offline + szybkie otwieranie).
   Powłoka (HTML, manifest, ikony, three.js) jest zapisywana od razu. Dane aplikacji: najpierw sieć, kopia na wypadek braku połączenia.
   Obrazy, panoramy i model spaceru: zapisywane przy pierwszym użyciu (najpierw kopia, odświeżane w tle), z limitem liczby wpisów. */
const V = 'dom-2712b';  /* 27.12 (2712b): nowa wersja cache – naprawiony spacer w aplikacji + wyraźne wykończenia Mój styl */
const SHELL = V + '-shell', IMGS = V + '-img', BIG = V + '-big';
const PRE = ['./', 'index.html', 'spacer.html', 'manifest.webmanifest', 'data/manifest.json', 'data/zakupy-app.json', 'data/budowa-app.json', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'vendor/three.module.min.js', 'vendor/three.core.min.js'];
const LIMIT = {[IMGS]: 160, [BIG]: 40};
self.addEventListener('install', e => { e.waitUntil(caches.open(SHELL).then(c => Promise.all(PRE.map(u => c.add(new Request(u, {cache: 'reload'})).catch(() => {})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => !k.startsWith(V)).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
async function trim(name) { const c = await caches.open(name), ks = await c.keys(), max = LIMIT[name]; for (let i = 0; i < ks.length - max; i++) await c.delete(ks[i]); }
async function netFirst(req, name) { const c = await caches.open(name); try { const r = await fetch(req); if (r.ok) c.put(req, r.clone()); return r; } catch (e) { const m = await c.match(req, {ignoreSearch: true}); if (m) return m; throw e; } }
async function cacheFirst(req, name) {
  const c = await caches.open(name), m = await c.match(req);
  const fresh = fetch(req).then(r => { if (r.ok && r.status === 200) { c.put(req, r.clone()).then(() => trim(name)); } return r; }).catch(() => null);
  return m || (await fresh) || Response.error();
}
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const u = new URL(req.url); if (u.origin !== location.origin) return;
  if (req.headers.has('range')) return;
  const p = u.pathname;
  if (req.mode === 'navigate' || p.endsWith('.html') || p.endsWith('/') || p.endsWith('manifest.json') || p.endsWith('.webmanifest')) { e.respondWith(netFirst(req, SHELL)); return; }
  if (/\.(glb|bin)$/.test(p) || /panor|pano|_raw|equirect/i.test(p) || /walk3d\//.test(p)) { e.respondWith(cacheFirst(req, BIG)); return; }
  if (/\.(jpg|jpeg|png|webp|avif|svg)$/i.test(p)) { e.respondWith(cacheFirst(req, IMGS)); return; }
  if (/\.(js|css|json)$/.test(p)) { e.respondWith(netFirst(req, SHELL)); }
});
