const V = 'smartattend-v3';
const FILES = ['./', 'index.html', 'app.js', 'logic.js', 'qr.js', 'config.js', 'app.css', 'fonts.css', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'fonts/GT-America-Standard-Regular.woff2', 'fonts/GT-America-Standard-Medium.woff2', 'fonts/GT-America-Standard-Bold.woff2', 'fonts/SeasonMix-Regular.woff2', 'fonts/SeasonMix-Medium.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method === 'POST' && u.pathname.endsWith('/index.html')) {
    e.respondWith((async () => { try { const fd = await e.request.formData(); const f = fd.get('photo'); if (f && f.size) { const c = await caches.open('smartattend-share'); await c.put('shared-photo', new Response(f, { headers: { 'content-type': f.type || 'image/jpeg' } })); } } catch (err) {} return Response.redirect(new URL('./index.html?shared=1', self.registration.scope).href, 303); })());
    return;
  }
  if (e.request.method !== 'GET') return; e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(res => { const copy = res.clone(); caches.open(V).then(c => c.put(e.request, copy)); return res; }).catch(() => caches.match('index.html')))); });
