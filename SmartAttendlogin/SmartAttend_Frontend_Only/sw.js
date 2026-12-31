const prefix = 'smartattend7:' + self.registration.scope + ':v';
const V = prefix + '335';
const FILES = ['./', 'index.html', 'calculator/', 'app.js', 'ai-engine.js', 'ai-ui.js', 'ai.css', 'sample-data.js', 'share/editor.js', 'share/editor.css', 'share/palette.js', 'share/data.js', 'share/art.js', 'share/sync-firebase.js', 'share/sync.js', 'share/markfill.js', 'print-report.html', 'print-report.js', 'compare.js', 'share/art-v191.js', 'share/scales.js', 'share/fonts/dm-sans.woff2', 'share/fonts/fraunces.woff2', 'logic.js', 'ocr.js', 'qr.js', 'config.js', 'deployment-config.js', 'app.css', 'fonts.css', 'manifest.webmanifest', 'icons/icon.svg', 'icons/mark-oxblood.svg', 'icons/mark-dark.svg'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(prefix) && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
 const u = new URL(e.request.url);
 if (e.request.method === 'POST' && u.pathname.endsWith('/index.html')) {
 e.respondWith((async () => { try { const fd = await e.request.formData(); const f = fd.get('photo'); if (f && f.size) { const c = await caches.open('smartattend7-share'); await c.put('shared-photo', new Response(f, { headers: { 'content-type': f.type || 'image/jpeg' } })); } } catch (err) {} return Response.redirect(new URL('./index.html?shared=1', self.registration.scope).href, 303); })());
 return;
 }
 // Never cache analytics, AI proxy calls, Firebase APIs, Google Auth, or dynamic /api/ routes.
 const noCacheHost = /(^|\.)(posthog\.com|workers\.dev|googleapis\.com|firebaseapp\.com|firebaseio\.com)$/.test(u.hostname) || u.hostname === 'accounts.google.com';
 if (e.request.method !== 'GET' || noCacheHost || u.pathname.includes('/api/') || u.origin !== self.location.origin || !e.request.url.startsWith(self.registration.scope)) return;
 e.respondWith(caches.match(e.request, { cacheName: V, ignoreSearch: true }).then(r => r || fetch(e.request).then(res => { if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(V).then(c => c.put(e.request, copy)); } return res; }).catch(() => e.request.mode === 'navigate' ? caches.match('index.html', {cacheName:V}) : Response.error()))); });

self.addEventListener('notificationclick', e => {
 e.notification.close();
 const d = e.notification.data || {};
 const url = d.url || './index.html';
 e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
 for (const c of cs) { if (c.url.indexOf(self.registration.scope) === 0) { try { c.postMessage({ subject: d.subject || '' }); } catch (err) {} return c.focus(); } }
 return self.clients.openWindow(url);
 }));
});
/* reminder-guard v1: the background check only ever fires when the switch in the app is on. */
const todayStr = () => { const t = new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
self.addEventListener('periodicsync', e => {
 if (e.tag !== 'attendance-check') return;
 e.waitUntil((async () => {
 const c = await caches.open('sa7-notify');
 /* 1. the switch, mirrored by the app into this cache. missing means off, so an old queue never fires. */
 const en = await c.match('enabled'); let on = '';
 try { on = en ? (await en.text()).trim() : ''; } catch (err) { on = ''; }
 if (on !== '1') { await c.delete('pending'); return; }
 /* 2. the browser permission, which can be revoked after the switch was turned on */
 if (!self.Notification || self.Notification.permission !== 'granted') return;
 const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
 if (wins.some(x => x.visibilityState === 'visible')) return;
 const pr = await c.match('pending'); if (!pr) return;
 let d = {}; try { d = await pr.json(); } catch (err) { return; }
 /* 3. only today's plan may fire; an older one is a leftover */
 if (d.day !== todayStr()) { await c.delete('pending'); return; }
 const hour = new Date().getHours();
 /* 4. low attendance, from 10am (his call) */
 if (hour >= 10 && d.items && d.items.length) {
  const rr = await c.match('risk'); let risk = {}; try { risk = rr ? await rr.json() : {}; } catch (err) {}
  const out = d.items.filter(it => { const r = risk[it.id]; return r && r.pct === it.pct && r.sent.indexOf(it.off) < 0; }).slice(0, 2);
  if (out.length) {
   for (const it of out) risk[it.id].sent.push(it.off);
   await c.put('risk', new Response(JSON.stringify(risk), { headers: { 'content-type': 'application/json' } }));
   for (const it of out) await self.registration.showNotification(it.title, { body: it.body, tag: 'sa-' + it.id, data: { url: './?subject=' + it.id, subject: it.id } });
  }
 }
 /* 5. the 6pm nudge for today's unmarked lectures, once a day (his ask, 23 Dec) */
 if (hour >= 18 && d.unmarked && d.unmarked.count > 0) {
  const us = await c.match('unmarkedSent'); let sent = {}; try { sent = us ? await us.json() : {}; } catch (err) {}
  if (sent.day !== todayStr()) {
   await c.put('unmarkedSent', new Response(JSON.stringify({ day: todayStr() }), { headers: { 'content-type': 'application/json' } }));
   await self.registration.showNotification(d.unmarked.title, { body: d.unmarked.body, tag: 'sa-unmarked', data: { url: './' } });
  }
 }
 })());
});
