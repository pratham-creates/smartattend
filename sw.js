const V = 'smartattend-v110';
const FILES = ['./', 'index.html', 'app.js', 'logic.js', 'ocr.js', 'qr.js', 'config.js', 'app.css', 'fonts.css', 'manifest.webmanifest', 'icons/icon.svg', 'icons/mark-oxblood.svg', 'icons/mark-dark.svg'];;
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method === 'POST' && u.pathname.endsWith('/index.html')) {
    e.respondWith((async () => { try { const fd = await e.request.formData(); const f = fd.get('photo'); if (f && f.size) { const c = await caches.open('smartattend-share'); await c.put('shared-photo', new Response(f, { headers: { 'content-type': f.type || 'image/jpeg' } })); } } catch (err) {} return Response.redirect(new URL('./index.html?shared=1', self.registration.scope).href, 303); })());
    return;
  }
  if (e.request.method !== 'GET') return; e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(res => { const copy = res.clone(); caches.open(V).then(c => c.put(e.request, copy)); return res; }).catch(() => caches.match('index.html')))); });

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const d = e.notification.data || {};
  const url = d.url || './index.html';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) { if (c.url.indexOf(self.registration.scope) === 0) { try { c.postMessage({ subject: d.subject || '' }); } catch (err) {} return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
self.addEventListener('periodicsync', e => {
  if (e.tag !== 'attendance-check') return;
  e.waitUntil((async () => {
    const now = new Date();
    if (now.getHours() < 10) return;
    const day = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (wins.some(x => x.visibilityState === 'visible')) return;
    const c = await caches.open('sa-notify');
    const r = await c.match('pending'); if (!r) return;
    let d = {}; try { d = await r.json(); } catch (err) { return; }
    if (!d.items || !d.items.length) return;
    const s = await c.match('shown'); let seen = {}; try { seen = s ? await s.json() : {}; } catch (err) {}
    const out = d.items.filter(it => seen[it.id] !== day);
    if (!out.length) return;
    out.forEach(it => { seen[it.id] = day; });
    await c.put('shown', new Response(JSON.stringify(seen), { headers: { 'content-type': 'application/json' } }));
    for (const it of out) await self.registration.showNotification(it.title, { body: it.body, tag: 'sa-' + it.id, data: { url: './?subject=' + it.id, subject: it.id } });
  })());
});
