import { SAMPLE_KEY, makeSample } from './sample-data.js';
import * as L from './logic.js';
import { qrcode } from './qr.js';
import * as CMP from './compare.js';
import { normCode, readPhoto, readText, readSheet, classCodeFor } from './ocr.js';
import { SITE_URL } from './config.js';
import { createSync, COPY as SYNC_COPY } from './share/sync.js';
import { firebaseAdapter, SYNC_BUILD } from './share/sync-firebase.js';

// The share studio is a big module and almost nobody opens it, so it is fetched the first time the
// share sheet is asked for. The sheet itself is unchanged: same call, same arguments, same module.
let journeyMod = null;
const openJourneyLazy = (opts) => (journeyMod ? Promise.resolve(journeyMod) : import('./share/editor.js'))
  .then((m) => { journeyMod = m; return m.openJourney(opts); })
  .catch(() => {});
// The assistant is its own module and only loads when the spark is tapped.
let aiMod = null;
const openAILazy = (opts) => (aiMod ? Promise.resolve(aiMod) : import('./ai-ui.js'))
  .then((m) => { aiMod = m; return m.openAssistant(opts); })
  .catch(() => {});
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAYS_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICON = {
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  today: '<path d="M4 5h16v14H4zM4 9h16M8 3v4M16 3v4M8 14l2.5 2.5L16 12"/>', calendar: '<path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5M8 14h2M12 14h2M16 14h.01M8 17h2"/>',
  book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M12 12h2M16 12h.01M8 16h2M12 16h2M16 16h.01"/>', gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', cog: '<path d="M19.4 12c0-.4 0-.8-.1-1.2l2-1.5-2-3.4-2.3.9a7.4 7.4 0 0 0-2-1.2L14.6 3H9.4L9 5.6a7.4 7.4 0 0 0-2 1.2l-2.3-.9-2 3.4 2 1.5a7.4 7.4 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-.9a7.4 7.4 0 0 0 2 1.2l.4 2.6h5.2l.4-2.6a7.4 7.4 0 0 0 2-1.2l2.3.9 2-3.4-2-1.5c.06-.4.1-.8.1-1.2z"/><circle cx="12" cy="12" r="2.6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>', moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  note: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5h6M9 12.5l2 2 4-4"/>', plus: '<path d="M12 5v14M5 12h14"/>', chevL: '<path d="M15 5l-7 7 7 7"/>', chevR: '<path d="M9 5l7 7-7 7"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  image: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
  download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', share: '<path d="M12 15V4M8 8l4-4 4 4M6 12v7h12v-7"/>',
  qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2M18 14h2M14 18h2M18 18h2M14 20h.01"/>',
  spark: '<path d="M12 3l1.7 4.8L18.5 9.5l-4.8 1.7L12 16l-1.7-4.8L5.5 9.5l4.8-1.7z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  logo: '<path d="M4 13l5 5L20 6"/>',
  trash: '<path d="M4 7h16"/><path d="M9.5 7V5.2A1.2 1.2 0 0 1 10.7 4h2.6a1.2 1.2 0 0 1 1.2 1.2V7"/><path d="M6.6 7l.7 12.1A1.9 1.9 0 0 0 9.2 21h5.6a1.9 1.9 0 0 0 1.9-1.9L17.4 7"/><path d="M10.4 11v6M13.6 11v6"/>'
};
const ic = (n, w = 22) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;
/* logo preview variant F: oxblood in light, peach in dark. Swap these two files to change the marks. */
const MARK_SRC = { paper: 'icons/mark-oxblood.svg', night: 'icons/mark-dark.svg' };
const mkImg = (src, sz, cls) => '<img class="sa-mark-img ' + cls + '" src="' + src + '" width="' + sz + '" height="' + sz + '" alt="" decoding="sync" style="width:' + sz + 'px;height:' + sz + 'px">';
const mkMark = (sz, th) => mkImg(MARK_SRC[th] || MARK_SRC.paper, sz, 'sa-mark-on');
const MARK_HDR = mkImg(MARK_SRC.paper, 32, 'sa-mark-light') + mkImg(MARK_SRC.night, 32, 'sa-mark-dark');
const MARK_SPLASH = th => '<img class="sa-mark-img sa-mark-on sa-mark-splash" src="' + (MARK_SRC[th] || MARK_SRC.paper) + '" alt="" decoding="sync">';
const tick = '<span class="tick"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>';
const mTick = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const mCross = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const cross = '<span class="cross"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></span>';
const n1 = L.fmtPct;
const fmtInf = v => (v === Infinity ? 'Not reachable' : String(v));
const t12 = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${L.pad(m)} ${h < 12 ? 'am' : 'pm'}`; };
const dmy = d => !d ? '' : d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4);
// Dates read as "Thu 31 Dec 2026"; a date he types into a field stays dd/mm/yyyy (dmy).
const MONTHS3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dNice = d => !d ? '' : `${+d.slice(8)} ${MONTHS3[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
const longDate = d => !d ? '' : `${DAYS[L.dow(d)]} ${dNice(d)}`;
const shortDate = d => dNice(d);

// Shrink a picked or shared photo so it stays small enough to keep on the device.
// His call, 26 Dec: 15 MB is the ceiling for a photo. Checked on the file itself, before anything is
// decoded, so a huge photo is refused instead of being loaded into memory first. The message is one
// line and goes through the app's own toast.
export const PHOTO_MAX_BYTES = 15 * 1024 * 1024;
export const PHOTO_TOO_BIG = 'Over 15 MB. Use a smaller photo.';
export const FILE_TOO_BIG = 'Over 15 MB. Use a smaller file.';
export function photoTooBig(file) { return !!(file && file.size > PHOTO_MAX_BYTES); }
export function processPhoto(file, max = 1400) {
  return new Promise((resolve, reject) => {
    if (photoTooBig(file)) { reject(Object.assign(new Error('too big'), { code: 'photo-too-big' })); return; }
    const url = URL.createObjectURL(file); const img = new Image();
    img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); resolve(c.toDataURL('image/jpeg', 0.8)); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')); };
    img.src = url;
  });
}
const memPhotos = () => { const m = new Map(); return { get: async d => m.get(d) || null, put: async (d, u) => { m.set(d, u); }, del: async d => { m.delete(d); } }; };

export function mount(root, storage, opts = {}) {
  // Read before anything else in the boot can write: a fresh install saves its state during the
  // first render, so asking later would always answer "there is a save". The session flag covers
  // the reload the service worker can cause on a cold first visit, which would otherwise write that
  // save and hide the start screen the student had just been shown.
  const firstRun = (() => {
    try {
      // The session flag is checked first: a reload inside the same first visit has already written
      // a save, and that must not count as "this phone has records".
      if (sessionStorage.getItem('sa.firstopen') === '1') return true;
      if (storage.load()) return false;
      sessionStorage.setItem('sa.firstopen', '1');
      return true;
    } catch (e) { return false; }
  })();
  root.style.setProperty('--sa-wave-img', `url("data:image/svg+xml;base64,${btoa("<svg xmlns='http://www.w3.org/2000/svg' width='20' height='10' viewBox='0 0 20 10'><path d='M-10 5 Q-5 0 0 5 T10 5 T20 5 T30 5' fill='none' stroke='black' stroke-width='4' stroke-linecap='butt'/></svg>")}")`);
  const todayFn = opts.today ? () => opts.today : () => L.ymd(new Date());
  let unreadable = false;
  function readRealState() {
    let raw = null;
    try { raw = storage.load(); return raw ? L.migrate(JSON.parse(raw)) : L.newUserState(); }
    catch (e) {
      // keep the exact bytes: the next save would otherwise destroy them for good
      if (raw) { unreadable = true; try { localStorage.setItem('smartattend.v1.unreadable.' + Date.now(), raw); } catch (e2) {} }
      return L.newUserState();
    }
  }
  const sampleModeKey = `${SAMPLE_KEY}.active`;
  function readSampleState() { try { const raw = JSON.parse(localStorage.getItem(SAMPLE_KEY) || 'null'); return raw?.sampleData === true ? L.migrate(raw) : null; } catch (e) { return null; } }
  let state = readRealState(), sampleMode = false;
  try { const sample = localStorage.getItem(sampleModeKey) === '1' && readSampleState(); if (sample) { state = sample; sampleMode = true; } } catch (e) { /* real records remain available */ }
  const switchSample = (on, clear = false) => {
    try {
      if (on) {
        let sample = readSampleState();
        if (!sample) { sample = makeSample(todayFn(), state.theme); localStorage.setItem(SAMPLE_KEY, JSON.stringify(sample)); }
        localStorage.setItem(sampleModeKey, '1'); state = sample;
      } else { localStorage.removeItem(sampleModeKey); if (clear) localStorage.removeItem(SAMPLE_KEY); state = readRealState(); }
    } catch (e) { toast('Could not switch data in this browser'); return; }
    sampleMode = on;
    cancelAutoSync();
    Object.keys(pcache).forEach(key => delete pcache[key]);
    ui.sheet = null; ui.pick = null; ui.subj = null; ui.confirm = null; ui.fab = false; ui.more = null; ui.marksSubj = 'all'; ui.calc.subj = 'all';
    ui.backupText = false; toast(on ? 'Showing sample data' : clear ? 'Sample data cleared' : 'Showing your real data'); render();
  };
  const ui = { setup: null, setupText: '', setupMsg: '', cmpText: '', cmpMsg: '', cmpPending: null, cmpQr: false, cmpName: '', repCard: 'teacher', repState: 'stack', tab: ['today', 'timetable', 'subjects', 'calendar', 'tools', 'settings', 'report'].includes(opts.tab) ? opts.tab : 'today', day: todayFn(), calMonth: todayFn().slice(0, 7), calSel: todayFn(), calView: 'grid', calFilter: 'all', addMany: false, ttDay: L.dow(todayFn()), tools: 'attendance', gpaMode: 1, subj: null, sheet: null, fab: false, more: null, confirm: null, calc: { subj: 'all', manual: false, a: 30, c: 40, p: 3, q: 1, remain: '' }, calcFromUrl: false, marksSubj: 'all', toast: '', backupText: false, sec: { grades: false, rule: false, backup: false, data: false }, skipOpen: false, streak: false, streakDay: null, infoStore: false, splash: !opts.noSplash };
  if (opts.calc && Number.isFinite(opts.calc.c) && opts.calc.c > 0 && Number.isFinite(opts.calc.a) && opts.calc.a >= 0 && opts.calc.a <= opts.calc.c) {
    ui.tab = 'tools';
    ui.tools = 'attendance';
    ui.calc.manual = true;
    ui.calc.c = Math.round(opts.calc.c);
    ui.calc.a = Math.round(opts.calc.a);
    if (Number.isFinite(opts.calc.l) && opts.calc.l >= 0) ui.calc.remain = String(Math.round(opts.calc.l));
    if (Number.isFinite(opts.calc.t) && opts.calc.t >= 40 && opts.calc.t <= 90) {
      state.target = Math.max(40, Math.min(90, Math.round(opts.calc.t)));
    }
    ui.calcFromUrl = true;
    ui.splash = false;
  }
  const realPhotos = opts.photos || memPhotos();
  const photos = Object.fromEntries(['get','put','del'].map(key => [key,(...args)=>sampleMode ? Promise.resolve(null) : realPhotos[key](...args)]));
  const pcache = {}; const loadPhoto = d => { if (d in pcache || sampleMode) return; pcache[d] = null; const activeState = state; photos.get(d).then(u => { if (u && state === activeState) { pcache[d] = u; render(); } }).catch(() => {}); };
  const tomorrow = () => L.addDays(todayFn(), 1);
  const entMark = (d, e) => { if (e.mark !== undefined) return e.mark; const l = L.lecturesOn(state, d).find(x => x.subjectId === e.subjectId && x.start === e.start && x.end === e.end); return l && (l.status === 'present' || l.status === 'absent') ? l.status : null; };
  const dayEntries = d => { const x = state.days[d]; return x && x.slots ? x.slots.map(e => ({ ...e })) : []; };
  let deferred = null;
  const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; render(); });
  window.addEventListener('appinstalled', () => { deferred = null; toast('Installed. Open it from your home screen.'); render(); });
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const siteLink = () => (state.siteUrl || SITE_URL || (!opts.hosted && /^https?:/.test(location.protocol) && !/localhost|127\.0\.0\.1/.test(location.hostname) ? location.href.split(/[?#]/)[0].replace(/index\.html$/, '') : '')).trim();
  const qrSvg = text => { try { const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); let d = ''; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`; return `<svg class="sa-qr" viewBox="0 0 ${n + 8} ${n + 8}" role="img" aria-label="QR code that opens SmartAttend" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#2B1D14"/></svg>`; } catch (e) { return ''; } };
  const installCard = () => {
    const link = siteLink(); const done = standalone();
    const how = isIOS ? 'On iPhone, open the link in Safari, tap Share, then Add to Home Screen.' : 'On Android, open the link in Chrome, tap the three dots, then Install app (or Add to Home screen).';
    return `<section class="sa-card sa-install" id="install"><div class="micro">Install</div><h2 style="font-size:24px;margin:var(--s1) 0 var(--s2)">${done ? 'Installed' : 'Put it on your phone'}</h2>
      <p class="muted">${done ? 'SmartAttend is installed on this phone. Share the QR below with classmates.' : 'Scan, open, tap Install. It then works offline like any app.'}</p>
      <div class="sa-qr-wrap">${link ? qrSvg(link) : '<div class="sa-qr-empty">Open the live site to see the QR code.</div>'}</div>
      ${link ? `<div class="sa-linkrow" data-hold="copyLink" aria-label="Press and hold to copy link"><span class="sa-linkval">${esc(link).replace(/([/.-])(?=\w)/g, '$1<wbr>')}</span></div>` : ''}
      ${link || !done ? `<div class="sa-actrow">${link ? `<button type="button" class="sa-btn" data-act="qrDownload">${ic('qr', 18)}Save QR image</button>` : ''}${done ? '' : `<button type="button" class="sa-btn primary" data-act="install">${ic('download', 18)}Install app</button>`}</div>` : ''}
      ${done || deferred ? '' : `<p class="small muted" id="install-how">${how}</p>`}</section>`;
  };
  const prevPill = {};
  let lastTab = null; let lastSig = null;
  // Update the page in place: only the parts that changed are touched, so nothing flashes or replays its entrance animation on a tap.
  function morphKids(from, to) {
    const a = Array.from(from.childNodes), b = Array.from(to.childNodes);
    for (let i = 0; i < b.length; i++) { if (i >= a.length) from.appendChild(b[i].cloneNode(true)); else morphNode(a[i], b[i]); }
    for (let i = a.length - 1; i >= b.length; i--) a[i].remove();
  }
  function morphNode(f, t) {
    if (f.nodeType !== t.nodeType || f.nodeName !== t.nodeName) { f.replaceWith(t.cloneNode(true)); return; }
    if (f.nodeType !== 1) { if (f.nodeValue !== t.nodeValue) f.nodeValue = t.nodeValue; return; }
    const keep = f.nodeName === 'DIALOG' ? new Set(['open', 'style']) : f.classList.contains('pill') ? new Set(['style']) : null;
    for (const at of Array.from(f.attributes)) if (!t.hasAttribute(at.name) && !(keep && keep.has(at.name))) f.removeAttribute(at.name);
    for (const at of Array.from(t.attributes)) if (!(keep && keep.has(at.name)) && f.getAttribute(at.name) !== at.value) f.setAttribute(at.name, at.value);
    const n = f.nodeName;
    if (n === 'INPUT') { if (f.type === 'checkbox' || f.type === 'radio') f.checked = t.checked; else if (f.type !== 'file' && f.value !== t.getAttribute('value') && document.activeElement !== f) f.value = t.getAttribute('value') || ''; return; }
    if (n === 'TEXTAREA') { if (document.activeElement !== f && f.value !== t.value) f.value = t.value; return; }
    if (n === 'SELECT') { morphKids(f, t); const o = t.options[t.selectedIndex]; if (o) f.value = o.value; return; }
    morphKids(f, t);
  }

  // Every local change schedules a debounced push while signed in. Declared here and guarded by
  // autoReady because save() can run before the sync factory exists.
  let autoReady = false;
  // Storage protection: ask the browser once, at the first save this device makes, whether it will
  // keep the records instead of clearing them when space runs low. Nothing is shown when it agrees.
  const STORE_KEY = 'smartattend.storage.v1';
  let persistAsked = false;
  const storageState = () => { try { return localStorage.getItem(STORE_KEY) || ''; } catch (e) { return ''; } };
  const setStorageState = v => { try { localStorage.setItem(STORE_KEY, v); } catch (e) {} };
  const askPersist = () => {
    if (persistAsked) return; persistAsked = true;
    try {
      const st = navigator.storage;
      if (!st || !st.persist) { setStorageState('unsupported'); return; }
      st.persisted().then(has => has ? true : st.persist()).then(granted => {
        setStorageState(granted ? 'granted' : 'refused');
        if (!granted && ui.tab === 'settings') render();
      }).catch(() => {});
    } catch (e) {}
  };
  const save = () => { if (!storageState()) askPersist(); try { if (sampleMode) localStorage.setItem(SAMPLE_KEY, JSON.stringify(state)); else storage.save(JSON.stringify(state)); } catch (e) { toast('Could not save in this browser'); } autoSync(); };
  // ---- analytics: one random id per install ------------------------------------------
  // His ask, 21 Dec: retention has to be countable per person, and posthog.identify was never
  // called, so every visitor looked new. The id is made here on the device, random, and kept
  // with his own data: it survives a reload and travels in the backup file. It carries no email,
  // no name and nothing that points at a person, and clearing site data just means a new one.
  (function identifyInstall() {
    try {
      let id = state.installId;
      if (!id) {
        id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : ('i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
        state.installId = id;
        save();
      }
      if (window.posthog && typeof window.posthog.identify === 'function') window.posthog.identify(id);
    } catch (e) { /* analytics never breaks the app */ }
  })();
  // ---- sync across devices -------------------------------------------------------------
  // Off until a Firebase project is configured. Nothing here touches the network on a build with
  // no config: the adapter reports "not configured" and the card stays hidden. Free tier only.
  const syncAdapter = firebaseAdapter();
  let lastSyncKey = '';
  const sync = createSync({
    adapter: syncAdapter,
    getState: () => state,
    applyState: (st) => { const keep = { installId: state.installId, syncRev: state.syncRev, syncBase: state.syncBase }; state = L.migrate({ ...st, ...keep }); save(); render(); },
    getUpdatedAt: () => Number(state.syncUpdatedAt) || 0,
    setUpdatedAt: (v) => { state.syncUpdatedAt = v; save(); },
    getRev: () => Number(state.syncRev) || 0,
    setRev: (v) => { state.syncRev = v; save(); },
    getBase: () => state.syncBase || null,
    setBase: (b) => { state.syncBase = b; save(); },
    // The strip on Today and the card in Settings read the same state, so a change in who is
    // signed in has to redraw whichever screen is on show. Only an identity change redraws; the
    // status chatter during a sync does not.
    onChange: () => {
      const g = sync.get();
      const key = (g.user ? 'in:' + (g.user.uid || '') : 'out') + (g.provisional ? ':p' : '');
      if (key === lastSyncKey) return;
      lastSyncKey = key;
      render();
    },
    storage: localStorage,
  });
  // Automatic sync. A local change used to sit on the phone until somebody pressed Sync now, so a
  // student who never pressed it never had a copy in their account. The push is debounced four
  // seconds: marking a run of lectures is one state, not ten writes, and one transaction per tap
  // would be slow and would spend the free tier on noise. A failed push backs off for a minute
  // instead of hammering a service that just said no. Sample data never reaches the account copy.
  let autoTimer = 0, autoFailedAt = 0, autoBusy = false;
  function cancelAutoSync() { clearTimeout(autoTimer); autoTimer = 0; }
  function autoSync(delay) {
    if (!autoReady || autoBusy) return;
    if (!syncAdapter.isConfigured || !syncAdapter.isConfigured()) return;
    if (sampleMode) return;
    const g = sync.get();
    if (!g.user || g.signingIn) return;
    const base = delay || 4000;
    const wait = autoFailedAt && Date.now() - autoFailedAt < 60000 ? Math.max(base, 60000 - (Date.now() - autoFailedAt)) : base;
    clearTimeout(autoTimer);
    autoTimer = setTimeout(() => {
      autoTimer = 0;
      // Sample data may have been switched on while this was waiting. It must never be pushed.
      if (sampleMode || !sync.get().user) return;
      // A push writes the revision back through save(), which would otherwise schedule another
      // push from its own bookkeeping. The flag keeps one change to one transaction.
      autoBusy = true;
      sync.syncNow().then((r) => { autoFailedAt = r && r.ok ? 0 : Date.now(); }).catch(() => { autoFailedAt = Date.now(); }).then(() => { autoBusy = false; });
    }, wait);
  }
  autoReady = true;
  // The build label in Settings used to be a hand-kept constant and had drifted three versions
  // behind. The offline cache carries the real version, so read it from there; the constant stays
  // as the fallback for a browser with no service worker yet.
  let buildLabel = SYNC_BUILD;
  try {
    if (window.caches && caches.keys) caches.keys().then((ks) => {
      const hit = (ks || []).find((k) => /^smartattend-v\d+$/.test(k));
      if (!hit) return;
      const v = hit.replace('smartattend-', '');
      if (v === buildLabel) return;
      buildLabel = v;
      if (ui.tab === 'settings') render();
    }).catch(() => {});
  } catch (e) {}
  // One sync on start when an account is already there, one when the app comes back to the front,
  // and one when the connection returns. Nothing here runs on a build with no config.
  if (syncAdapter.isConfigured()) {
    // The Firebase SDK is big and most phones never sign in, so it is fetched only when it is about
    // to be needed: when this page is the leg back from a Google redirect, or when the device
    // already holds a session (read locally, no network). Everything the probe decides is
    // provisional, and the SDK's own auth state replaces it as soon as the SDK loads.
    const watchAuth = () => syncAdapter.observe(() => { sync.refreshUser().then(() => { if (sync.get().user && !sampleMode) sync.syncNow().catch(() => {}); }).catch(() => {}); });
    if (syncAdapter.isReturnLeg && syncAdapter.isReturnLeg()) { gateOnSession(); watchAuth(); }
    else sync.probeSession().then((had) => {
      // The device has answered. No session here means this open counts and the gate comes up; a
      // session means the gate never opens and this open is not counted.
      if (!had) { gateOnSignedOut(); return; }
      gateOnSession();
      watchAuth(); sync.pullOnOpen().catch(() => {});
    }).catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) autoSync(800); });
    window.addEventListener('online', () => autoSync(800));
  }
  const hideToast = () => { clearTimeout(toast.t); const d = root.querySelector('.sa-toast'); if (!d || d.classList.contains('is-out')) { ui.toast = ''; return; } d.classList.add('is-out'); clearTimeout(toast.o); toast.o = setTimeout(() => { ui.toast = ''; paintToast(); }, 200); };
  const toast = (msg, undo = false, centred = false) => { toast.undo = undo; toast.centred = centred; if (!undo) ui.undo = null; const hold = undo ? 6000 : 2600; clearTimeout(toast.t); clearTimeout(toast.o); const live = root.querySelector('.sa-toast'); if (msg === ui.toast && live && !live.classList.contains('is-out')) { toast.t = setTimeout(hideToast, hold); return; } if (live) live.remove(); ui.toast = msg; paintToast(); toast.t = setTimeout(hideToast, hold); };
  const paintToast = () => { const old = root.querySelector('.sa-toast'); const host = root.querySelector('.sa'); if (!ui.toast || !host) { if (old) old.remove(); return; } if (old && old.dataset.msg === ui.toast && !old.classList.contains('is-out')) return; if (old) old.remove(); const d = document.createElement('div'); d.className = 'sa-toast ph-no-capture ph-mask'; d.setAttribute('role', 'status'); d.dataset.msg = ui.toast; d.textContent = ui.toast; d.style.textAlign = toast.centred ? 'center' : ''; if (toast.undo && ui.undo) { const b = document.createElement('button'); b.type = 'button'; b.className = 'sa-toast-undo'; b.dataset.act = 'undo'; b.textContent = 'Undo'; d.appendChild(b); } host.appendChild(d); };
  const subjects = () => state.subjects.filter(s => s.sem === state.sem);
  // Subjects feed the Plan tab: one plan row per subject name, matched loosely so a rename does not duplicate.
  const normName = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const gpaRowFor = name => (state.gpa.courses || []).find(c => normName(c.name) === normName(name));
  // A plan row starts from what the subject already knows, so marks read from a sheet are already
  // in the GPA tab the first time it opens instead of showing blank boxes.
  const planRowFor = (name, s) => ({ id: L.uid(), name, credits: (s && s.credits) || '', maxInternal: (s && s.maxInternal) || '', maxExternal: (s && s.maxExternal) || '', fullMarks: (s && !+s.maxInternal && !+s.maxExternal && s.maxMarks) || '', expInternal: (s && s.expInternal) || 0, expExternal: (s && s.expExternal) || 0, expMarks: (s && s.expMarks) || 0 });
  // One-time marks fill, run once per version of this table so a phone that already ran an older
  // fill still gets the figures the syllabus sheet adds. It only ever writes into a blank box, so a
  // number the student typed is never replaced.
  const MARKS_FILL = 2;
  const fillMarks = () => {
    if (+state.marksFill >= MARKS_FILL) return false;
    state.marksFill = MARKS_FILL;
    // 1. the syllabus sheet's own subjects: the split and the total, into blank boxes only
    state.subjects.forEach(s => {
      const row = L.SEM4_SUBJECTS.find(x => normCode(x[2]) === normCode(s.code)) || L.SEM4_SUBJECTS.find(x => normName(x[0]) === normName(s.name));
      if (!row) return;
      if (!+s.maxInternal && +row[4]) s.maxInternal = row[4];
      if (!+s.maxExternal && +row[5]) s.maxExternal = row[5];
      if (!+s.maxMarks && +row[6]) s.maxMarks = row[6];
    });
    // 2. any subject that has a split but no total: its total is the two halves added
    state.subjects.forEach(s => { if (!+s.maxMarks && (+s.maxInternal || +s.maxExternal)) s.maxMarks = (+s.maxInternal || 0) + (+s.maxExternal || 0); });
    // 3. the GPA rows: whatever maximum the subject now carries, into blank boxes only
    (state.gpa.courses || []).forEach(c => {
      const s2 = state.subjects.find(x => normName(x.name) === normName(c.name)); if (!s2) return;
      if (!+c.maxInternal && +s2.maxInternal) c.maxInternal = +s2.maxInternal;
      if (!+c.maxExternal && +s2.maxExternal) c.maxExternal = +s2.maxExternal;
      if (!+c.maxInternal && !+c.maxExternal && !+c.fullMarks && +s2.maxMarks) c.fullMarks = +s2.maxMarks;
    });
    return true;
  };
  const seedPlanFromSubjects = () => { if (!state.gpa || state.gpa.seedSubjects) return false; state.gpa.seedSubjects = 1; subjects().forEach(s => { const n = String((s && s.name) || '').trim(); if (!n || gpaRowFor(n)) return; state.gpa.courses.push(planRowFor(n, s)); }); return true; };
  function filterName(s) {
    const name = s.name || '';
    const tag = (name.match(/\(\s*sec[^)]*\)/i) || [''])[0];
    const base = name.replace(/\(\s*sec[^)]*\)/ig, '').trim().toLowerCase().replace(/\s+/g, ' ');
    const defaults = { 'it business communication - ii': 'ITBC-II', 'fundamentals of embedded systems and iot': 'ES & IoT', 'web development using javascript': 'JavaScript', 'rdbms and nosql databases': 'Rdbms', 'rdbms + nosql': 'Rdbms' };
    const short = s.shortName === undefined ? (defaults[base] || '') : s.shortName.trim();
    return short ? short + (tag && !short.toLowerCase().includes(tag.toLowerCase()) ? ' ' + tag : '') : name;
  }

  // Short labels for the Plan a day picker: the filter-chip names plus Practical-N and VAC-N.
  function pickName(s) { const n = (s.name || '').trim(); let m = n.match(/^practical\s*-?\s*(\d+)$/i); if (m && s.shortName === undefined) return 'Practical-' + m[1]; m = n.match(/^value added course\s*-?\s*(\d+)$/i); if (m && s.shortName === undefined) return 'VAC-' + m[1]; return filterName(s); }

  const subj = id => state.subjects.find(s => s.id === id);
  const subjName = id => (subj(id) || { name: 'Deleted subject' }).name;
  const statsOf = s => L.tally(L.subjectRecords(state, s.id));
  const overall = () => L.tally(L.allRecords(state, subjects()));
  const T = () => state.target / 100;
  const ruleOf = s => (s && s.rule) || state.rule;
  const dayStart = () => state.dayStart || '13:30';
  const semName = () => (state.semesters.find(s => s.id === state.sem) || {}).name || 'Semester';

  /* ---------- small view pieces ---------- */
  const wave = (p, cls = '', target) => `<div class="sa-wave ${cls} ${p === null ? '' : p >= state.target ? 'ok' : 'low'}${p !== null && p >= 100 ? ' full' : ''}" style="--p:${p === null ? 0 : Math.min(100, p).toFixed(1)};--t:${state.target}" role="img" aria-label="${p === null ? 'No classes yet' : n1(p) + ' percent attendance, target ' + state.target + ' percent'}"><i></i><b></b>${target ? '<em></em>' : ''}</div>`;
  const standing = (a, c) => {
    if (c === 0) return { chip: '<span class="sa-chip dash">No classes yet</span>', text: 'Mark a lecture to start.' };
    const p = a / c * 100;
    if (p >= state.target - 1e-9) { const k = L.safeToSkip(a, c, T()); return k > 0 ? { chip: `<span class="sa-chip ok">Safe to skip ${k}</span>`, text: `You can miss ${k} more and stay at ${state.target}%.` } : { chip: '<span class="sa-chip warn">Can\'t skip any</span>', text: `Right on the line. Miss one and you drop under ${state.target}%.` }; }
    const m = L.mustAttend(a, c, T()); return { chip: `<span class="sa-chip bad">Attend next ${fmtInf(m)}</span>`, text: `Attend the next ${fmtInf(m)} in a row to reach ${state.target}%.` };
  };
  const statusChip = st => ({ present: '<span class="sa-chip pres">Present</span>', absent: '<span class="sa-chip bad">Absent</span>', cancelled: '<span class="sa-chip">Cancelled</span>', holiday: '<span class="sa-chip">Holiday</span>' }[st] || '<span class="sa-chip dash">Not marked</span>');
  const seg = (name, items, cur, key = 'pressed', cls = '') => `<div class="sa-seg ${cls}" data-pill="${name}" role="group">${items.map(([v, l]) => `<button type="button" data-act="${name}" data-v="${v}" ${key === 'pressed' ? `aria-pressed="${cur == v}"` : `aria-current="${cur == v}"`}>${l}</button>`).join('')}<span class="pill"></span></div>`;
  const field = (label, html) => `<div class="sa-field"><label>${label}</label>${html}</div>`;
  const input = (name, val, extra = '') => `<input class="sa-input" name="${name}" value="${esc(val ?? '')}" ${extra}>`;
  const subjectOptions = (sel, allLabel, short) => `${allLabel ? `<option value="all" ${sel === 'all' ? 'selected' : ''}>${allLabel}</option>` : ''}${subjects().map(s => `<option value="${s.id}" ${s.id === sel ? 'selected' : ''}>${esc(short ? pickName(s) : s.name)}</option>`).join('')}`;
  const empty = (title, body, btn) => `<div class="sa-empty"><h2>${title}</h2><p class="muted">${body}</p>${btn || ''}</div>`;
  const timeBlock = l => `<div class="sa-time num">${t12(l.start)}<small>${l.end ? 'to ' + t12(l.end) : ''}</small></div>`;

  function lecRow(l) {
    const s = subj(l.subjectId); const open = ui.more === l.key;
    const meta = [s && s.code ? esc(s.code) : '', l.room ? esc(l.room) : '', l.extra ? 'Extra' : '' ].filter(Boolean).join(' \u00b7 ');
    return `<div class="sa-lec" data-key="${esc(l.key)}">
      <div class="sa-lec-head">
        <button type="button" class="sa-timechip" data-act="timeOpen" data-k="${esc(l.key)}" aria-label="Change the time of ${esc(s ? s.name : 'this lecture')}">${l.start.slice(0, 2).replace(/^0/, '')}:${l.start.slice(3, 5)}</button>
        <div class="sa-lec-main"><b>${esc(s ? s.name : '')}</b><span>${meta || 'Scheduled'}</span></div>
      </div>
      <div class="sa-pa sa-pa-mark">
        <button type="button" class="sa-btn sa-mark ${l.status === 'present' ? 'is-present' : 'is-quiet'}" data-act="mark" data-s="present" data-k="${esc(l.key)}" aria-pressed="${l.status === 'present'}">${l.status === 'present' ? mTick : ''}Present</button>
        <button type="button" class="sa-btn sa-mark ${l.status === 'absent' ? 'is-absent' : 'is-quiet'}" data-act="mark" data-s="absent" data-k="${esc(l.key)}" aria-pressed="${l.status === 'absent'}">${l.status === 'absent' ? mCross : ''}Absent</button>
      </div>
      ${l.status === 'present' || l.status === 'absent' ? `<div class="sa-state-note is-marked"><button type="button" class="sa-link sa-link-sm" data-act="more" data-k="${esc(l.key)}" aria-expanded="${open}">${open ? 'Fewer options' : 'More options'}</button></div>` : `<div class="sa-state-note">${statusChip(l.status)}<button type="button" class="sa-link" data-act="more" data-k="${esc(l.key)}" aria-expanded="${open}">${open ? 'Fewer options' : 'Cancelled, holiday or clear'}</button></div>`}
      ${open ? `<div class="sa-more"><button type="button" class="sa-btn sm" data-act="mark" data-s="cancelled" data-k="${esc(l.key)}">Cancelled</button><button type="button" class="sa-btn sm" data-act="mark" data-s="holiday" data-k="${esc(l.key)}">Holiday</button><button type="button" class="sa-btn sm" data-act="chgOpen" data-k="${esc(l.key)}">Change class</button><button type="button" class="sa-btn sm" data-act="timeOpen" data-k="${esc(l.key)}">Change time</button><button type="button" class="sa-btn sm ghost" data-act="mark" data-s="clear" data-k="${esc(l.key)}">Clear mark</button></div>` : ''}
    </div>`;
  }
  function subjectRow(s) {
    const t = statsOf(s); const p = L.pct(t.attended, t.conducted); const st = standing(t.attended, t.conducted);
    return `<div class="sa-row" style="view-transition-name:subj-${s.id}"><button type="button" class="sa-tap" data-act="openSubj" data-id="${s.id}">
      <div class="sa-row-top subj"><div class="sa-row-title">${esc(s.name)}<div class="sa-row-sub">${esc(s.code || '')}${s.code && +s.credits ? ' \u00b7 ' : ''}${+s.credits ? +s.credits + ' credits' : ''}${s.faculty ? ' \u00b7 ' + esc(s.faculty) : ''}</div></div><div class="sa-time num">${n1(p)}<span class="sa-pc">%</span><small>${t.attended} of ${t.conducted}</small></div><span class="sa-cue">${ic('chevR', 20)}</span></div>
      ${wave(p, 'sm', true)}<div>${st.chip}</div></button></div>`;
  }
  const recControls = k => ['present', 'absent', 'cancelled', 'holiday'].map(x => `<button class="sa-btn sm" data-act="mark" data-s="${x}" data-k="${esc(k)}" aria-pressed="${state.records[k] && state.records[k].status === x}" ${state.records[k] && state.records[k].status === x ? 'style="background:var(--accent);color:var(--on-accent);border-color:transparent"' : ''}>${x[0].toUpperCase() + x.slice(1)}</button>`).join('') + `<button class="sa-btn sm ghost" data-act="mark" data-s="clear" data-k="${esc(k)}">Clear</button>`;

  /* ---------- subject reminders ---------- */
  const subjectRisk = () => subjects().map(s => { const t = statsOf(s); return { s, t, p: L.pct(t.attended, t.conducted) }; }).filter(x => x.p !== null);
  const atRisk = () => subjectRisk().filter(x => x.p < state.target - 1e-9).sort((a, b) => a.p - b.p);
  /* ---------- reminders as a notification ---------- */
  const NOTIF_KEY = 'smartattend.notify';
  const notifOn = () => { try { return localStorage.getItem(NOTIF_KEY) === 'on' && 'Notification' in window && Notification.permission === 'granted'; } catch (e) { return false; } };
  /* reminder-guard v1: the service worker cannot read localStorage, so the switch is mirrored
     into the cache it can read. Turning the switch off also empties the queue and stops the check. */
  async function setNotifFlag(on) { try { const c = await caches.open('sa-notify'); await c.put('enabled', new Response(on ? '1' : '0', { headers: { 'content-type': 'text/plain' } })); } catch (e) {} }
  async function clearPending() { try { const c = await caches.open('sa-notify'); await c.delete('pending'); } catch (e) {} }
  async function stopChecks() { try { const reg = await navigator.serviceWorker.ready; if (reg && 'periodicSync' in reg) await reg.periodicSync.unregister('attendance-check'); } catch (e) {} }
  async function askNotify() {
    if (!('Notification' in window)) { toast('This browser cannot show notifications'); return; }
    let p = 'denied';
    try { p = await Notification.requestPermission(); } catch (e) {}
    if (p === 'granted') { localStorage.setItem(NOTIF_KEY, 'on'); await setNotifFlag(true); toast('Reminders on'); registerChecks(); checkReminders(); }
    else { localStorage.setItem(NOTIF_KEY, 'off'); await setNotifFlag(false); await clearPending(); stopChecks(); toast('Reminders off. You can turn them on here any time.'); }
    render();
  }
  async function registerChecks() {
    try { const reg = await navigator.serviceWorker.ready; if (reg && 'periodicSync' in reg) { let st = { state: 'granted' }; try { st = await navigator.permissions.query({ name: 'periodic-background-sync' }); } catch (e) {} if (st.state === 'granted') await reg.periodicSync.register('attendance-check', { minInterval: 12 * 60 * 60 * 1000 }); } } catch (e) {}
  }
  const dayNum = (d) => { const q = String(d).split('-').map(Number); return Math.floor(Date.UTC(q[0], q[1] - 1, q[2]) / 86400000); };
  const RISK_OFFSETS = [0, 2, 6];
  async function riskStore() { try { const c = await caches.open('sa-notify'); const r = await c.match('risk'); return r ? await r.json() : {}; } catch (e) { return {}; } }
  async function saveRisk(st) { try { const c = await caches.open('sa-notify'); await c.put('risk', new Response(JSON.stringify(st), { headers: { 'content-type': 'application/json' } })); } catch (e) {} }
  /* the 6pm nudge fires once a day at most, and the same marker is read by the service worker */
  async function unmarkedSentToday() { try { const c = await caches.open('sa-notify'); const r = await c.match('unmarkedSent'); const o = r ? await r.json() : {}; return o.day === todayFn(); } catch (e) { return false; } }
  async function markUnmarkedSent() { try { const c = await caches.open('sa-notify'); await c.put('unmarkedSent', new Response(JSON.stringify({ day: todayFn() }), { headers: { 'content-type': 'application/json' } })); } catch (e) {} }
  async function planReminders() {
    const day = todayFn();
    const risk = await riskStore();
    const live = new Set(); const due = [];
    for (const x of atRisk()) {
      const id = x.s.id; live.add(id);
      const pct = Math.round(x.p * 10) / 10;
      let r = risk[id];
      if (!r || r.pct !== pct) { r = { start: day, pct, sent: [] }; risk[id] = r; }
      const off = dayNum(day) - dayNum(r.start);
      if (RISK_OFFSETS.indexOf(off) >= 0 && r.sent.indexOf(off) < 0) {
        const m = L.mustAttend(x.t.attended, x.t.conducted, T());
        due.push({ id, title: x.s.shortName || x.s.name, off, pct, body: 'Attendance is ' + n1(x.p) + '%. ' + (m <= 1 ? 'Attend the next class' : 'Attend the next ' + fmtInf(m) + ' classes in a row') + ' to get back to ' + state.target + '%.' });
      }
    }
    Object.keys(risk).forEach(id => { if (!live.has(id)) delete risk[id]; });
    await saveRisk(risk);
    /* the 6pm nudge: today's lectures that had started by 6pm and are still unmarked. It is
       planned here, at any hour, so a student who opens the app in the morning still gets it. */
    const um = L.unmarkedToday(state, day);
    const unmarked = um.count ? { day, count: um.count, title: 'Mark today\'s lectures', body: um.count === 1 ? '1 lecture today is still unmarked. Tap to mark it.' : um.count + ' lectures today are still unmarked. Tap to mark them.' } : null;
    /* nothing is queued for the background check while the switch is off */
    if (notifOn()) {
      await setNotifFlag(true);
      try { const c = await caches.open('sa-notify'); await c.put('pending', new Response(JSON.stringify({ day, items: due, unmarked }), { headers: { 'content-type': 'application/json' } })); } catch (e) {}
    } else { await setNotifFlag(false); await clearPending(); }
    return { day, due, risk, unmarked };
  }
  async function checkReminders() {
    if (sampleMode) return;
    const r = await planReminders();
    const due = r.due, risk = r.risk, um = r.unmarked;
    if (!notifOn()) return;
    if (!document.hidden) return; // never while he is looking at the app
    const hour = new Date().getHours();
    if (hour >= 10 && due.length) { // 10am, his call
      for (const it of due.slice(0, 2)) {
        risk[it.id].sent.push(it.off);
        try { const reg = await navigator.serviceWorker.ready; await reg.showNotification(it.title, { body: it.body, tag: 'sa-' + it.id, data: { url: './?subject=' + it.id, subject: it.id } }); }
        catch (e) { try { new Notification(it.title, { body: it.body }); } catch (e2) {} }
      }
      await saveRisk(risk);
    }
    /* 6pm, his ask 23 Dec: today had lectures and some are still unmarked */
    if (hour >= L.UNMARKED_FROM && um && um.count > 0 && !(await unmarkedSentToday())) {
      await markUnmarkedSent();
      try { const reg = await navigator.serviceWorker.ready; await reg.showNotification(um.title, { body: um.body, tag: 'sa-unmarked', data: { url: './' } }); }
      catch (e) { try { new Notification(um.title, { body: um.body }); } catch (e2) {} }
    }
  }
  /* ---------- views ---------- */
  // ---- first-run activation nudge ----------------------------------------------------
  // The numbers say people open Subjects and never mark anything (177 subject views against
  // 3 marks). His ask, 21 Dec: one nudge, for exactly that person, pointing at marking a
  // lecture. It shows once, either choice retires it, and it never appears for anyone who
  // already has a mark. It also stands down whenever the Share Your Journey intro is up, so
  // the two can never be on screen together.
  const NUDGE_KEY = 'smartattend.nudge.v1';
  function nudgeWanted() {
    try { if (localStorage.getItem(NUDGE_KEY)) return false; } catch (e) { return false; }
    if (!subjects().length) return false;
    if (Object.keys(state.records || {}).length) return false;
    if (document.querySelector('.sa-intro')) return false;
    return true;
  }
  // His ask, 21 Dec (second wave): a short progress line for a new user, the three steps ticked
  // off as they are done, gone for good once a lecture is marked. It takes the nudge's place, so
  // the two never stack: one first-run card, and the intro popup still stands down while it is up.
  function setupSteps() {
    const subs = subjects().length > 0;
    const slots = (state.slots || []).length > 0 || Object.values(state.days || {}).some(d => d && Array.isArray(d.slots) && d.slots.length);
    const marks = Object.keys(state.records || {}).length > 0;
    return { subs, slots, marks, done: [subs, slots, marks].filter(Boolean).length };
  }
  function setupWanted() {
    try { if (localStorage.getItem(NUDGE_KEY)) return false; } catch (e) { return false; }
    const st = setupSteps();
    if (st.marks) return false;
    if (document.querySelector('.sa-intro')) return false;
    return true;
  }
  function setupHtml() {
    const st = setupSteps();
    const mark = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    const row = (ok, label) => `<li class="sa-setup-row${ok ? ' is-done' : ''}"><span class="sa-setup-tick" aria-hidden="true">${ok ? mark : ''}</span><span>${label}</span></li>`;
    return `<div class="sa-setup" role="status">
      <div class="sa-setup-top"><b>Getting started</b><span class="small muted">${st.done} of 3</span><button type="button" class="sa-icon-btn" data-act="nudgeOff" aria-label="Dismiss this">${ic('x', 18)}</button></div>
      <ul class="sa-setup-list">
        ${row(st.subs, 'Subjects added')}
        ${row(st.slots, 'Lectures added to your timetable')}
        ${row(st.marks, 'Mark a lecture as present or absent')}
      </ul>
    </div>`;
  }
  // His ask, 21 Dec (second wave): weekend use is lower because nothing calls people back, so on
  // a Sunday Today carries one line of real numbers for the week that just ended. No praise, no
  // invented progress: only what he actually marked, and nothing at all if no lecture was held.
  function weekSummary() {
    const today = todayFn();
    if (L.dow(today) !== 6) return null;
    const start = L.addDays(today, -6);
    const subs = subjects();
    const recs = Object.values(state.records || {}).filter(r => r.date >= start && r.date <= today && subs.some(s => s.id === r.subjectId));
    let att = 0, con = 0;
    for (const r of recs) { if (r.status === 'present') { att += 1; con += 1; } else if (r.status === 'absent') { con += 1; } }
    if (!con) return null;
    return { att, con };
  }
  function weekSummaryHtml() {
    const w = weekSummary();
    if (!w) return '';
    return `<div class="sa-week">This week you attended <b>${w.att}</b> of <b>${w.con}</b> lecture${w.con === 1 ? '' : 's'}.</div>`;
  }
  function nudgeHtml(hasToday) {
    return `<div class="sa-nudge" role="status">
      <div class="sa-nudge-txt"><b>Mark your first lecture</b><span class="small muted">${hasToday ? 'Tap P or A on any lecture below and the app starts working.' : 'Add your timetable, then tap P or A on a lecture.'}</span></div>
      <button type="button" class="sa-icon-btn" data-act="nudgeOff" aria-label="Dismiss this">${ic('x', 18)}</button>
    </div>`;
  }
  function skipCard() {
    const subs = subjects(); const today = todayFn(); let d = null, lecs = [];
    for (let i = 1; i <= 7 && !d; i++) { const x = L.addDays(today, i); const open = L.lecturesOn(state, x).filter(l => !l.status && subs.some(s => s.id === l.subjectId)); if (open.length) { d = x; lecs = open; } }
    if (!d) return '';
    const r = L.skipImpact(L.allRecords(state, subs), lecs, state.target);
    const known = r.subjects.filter(x => x.verdict !== 'nodata');
    if (!known.length) return '';
    const bad = known.filter(x => x.verdict !== 'safe');
    const when = d === L.addDays(today, 1) ? 'tomorrow' : DAYS_LONG[L.dow(d)];
    const answer = bad.length ? (bad.length === 1 ? `Not ${esc(filterName(subj(bad[0].subjectId)))}.` : `Not all of it. ${bad.length} subjects say no.`) : known.length < r.subjects.length ? 'Probably, but some subjects have no marks yet.' : 'Yes. Every subject survives.';
    const tone = bad.length ? 'bad' : known.length < r.subjects.length ? 'warn' : 'ok';
    const word = { safe: 'Safe', drops: 'Drops under ' + state.target + '%', under: 'Already under', nodata: 'No marks yet' };
    const cls = { safe: 'ok', drops: 'bad', under: 'bad', nodata: 'dash' };
    const rows = r.subjects.map(x => `<li><span class="sa-skip-name">${esc(subjName(x.subjectId))}${x.n > 1 ? ` \u00d7 ${x.n}` : ''}<small class="tab-num">${x.now === null ? '' : `${n1(x.now)}% \u2192 ${n1(x.after)}%`}</small></span><span class="sa-chip ${cls[x.verdict]}">${word[x.verdict]}</span></li>`).join('');
    return `<details class="sa-card sa-skip" ${ui.skipOpen ? 'open' : ''}><summary data-act="skipOpen"><span><span class="micro">Can I skip ${when}?</span><b class="sa-skip-${tone}">${answer}</b></span>${ic('chevR', 18)}</summary>
      <ul>${rows}</ul><p class="small muted tab-num">Overall ${n1(r.overall.now)}% \u2192 ${n1(r.overall.after)}% if you miss all ${r.total}. Based on what you have marked so far.</p></details>`;
  }
  /* ---------- first launch: whose subjects? ---------- */
  const needsSetup = () => !!state.needsSetup && !sampleMode && !ui.calcFromUrl;
  /* ---------- subject import: pasted text, CSV, XLSX ---------------------------------- */
  // His ask, 26 Dec: the sheet reader must not wait on a photo. Pasted text and a CSV or XLSX file
  // both land in the same three-column table (code, name, credits) and go through the same fix and
  // save step. The photo path is untouched and still parked.
  const SHEET_HEAD = (cells) => cells.some(c => /^(course\s*)?code$/i.test(c) || /course\s*code/i.test(c)) && cells.some(c => /name|title|subject/i.test(c));
  // A sheet that carries marks names them in its heading row. The heading words decide which column
  // is which, so a sheet printed in another order still lands right. A sheet whose headings name no
  // marks column keeps the plain three-column reading below, unchanged.
  const MARK_KEYS = ['maxMarks', 'maxInternal', 'maxExternal', 'expInternal', 'expExternal', 'expMarks'];
  const MARK_HEAD = { maxMarks: 'Full marks', maxInternal: 'Internal out of', maxExternal: 'External out of', expInternal: 'Internal obtained', expExternal: 'External obtained', expMarks: 'Marks obtained' };
  function sheetHeadMap(cells) {
    const map = {}; let hits = 0; let k0 = 0;
    const take = (key) => { if (map[key] == null) { map[key] = k0; hits++; } };
    cells.forEach((c, k) => {
      k0 = k;
      const t = String(c == null ? '' : c).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); if (!t) return;
      const got = /obtain|scor|secur|award|\bgot\b|actual/.test(t);
      if (/credit|\bcr\b/.test(t)) return take('credits');
      if (/internal/.test(t)) return take(got ? 'expInternal' : 'maxInternal');
      if (/external/.test(t)) return take(got ? 'expExternal' : 'maxExternal');
      if (/full|total|maximum|\bmax\b|aggregate/.test(t) && /mark|score|point/.test(t)) return take('maxMarks');
      if (got && /mark|score/.test(t)) return take('expMarks');
      if (/code/.test(t)) return take('code');
      if (/subject|name|title|paper|course/.test(t)) return take('name');
    });
    return (map.name != null || map.code != null) && hits >= 2 ? map : null;
  }
  const numCell = (v) => { const m = String(v == null ? '' : v).replace(/[^\d.]/g, ''); const n = Number(m); return m && isFinite(n) && n > 0 ? String(n) : ''; };
  function sheetCells(line) {
    const t = String(line == null ? '' : line).trim();
    if (!t) return null;
    if (t.indexOf('\t') >= 0) return t.split('\t').map(c => c.trim());
    if (t.indexOf(';') >= 0 && t.indexOf(',') < 0) return t.split(';').map(c => c.trim());
    if (t.indexOf(',') >= 0) return t.split(',').map(c => c.trim().replace(/^"|"$/g, ''));
    return null;
  }
  const looksCode = (v) => /^[A-Za-z]{0,4}[- ]?\d{2,5}[A-Za-z]?$/.test(String(v || '').trim()) || /^[A-Z]{2,6}$/.test(String(v || '').trim());
  const numOrBlank = (v) => { const m = String(v == null ? '' : v).replace(/[^\d.]/g, ''); const n = Number(m); return m && isFinite(n) && n > 0 && n < 40 ? String(n) : ''; };
  // One row per line, in the order the sheet prints them: code, name, credits. A cell that is clearly
  // a code or clearly a small number wins over its position, so a sheet that prints them in another
  // order still lands right. A line with no separators is a plain subject name.
  function sheetRows(text) {
    const lines = String(text == null ? '' : text).split(/\r?\n/);
    let head = null, headAt = -1;
    for (let i = 0; i < Math.min(lines.length, 8); i++) {
      const cells = sheetCells(lines[i]); if (!cells) continue;
      const m = sheetHeadMap(cells); if (m) { head = m; headAt = i; break; }
    }
    const markCols = head ? MARK_KEYS.filter(k => head[k] != null) : [];
    const out = [];
    lines.forEach((line, i) => {
      const cells = sheetCells(line);
      if (!cells) { const name = String(line || '').trim(); if (name) out.push({ line: i, code: '', name, credits: '' }); return; }
      if (!cells.filter(Boolean).length) return;
      if (i === headAt) return;
      if (head) { if (sheetHeadMap(cells)) return; }
      else if (SHEET_HEAD(cells)) return;
      if (markCols.length) {
        const at = (k) => (head[k] == null ? '' : String(cells[head[k]] == null ? '' : cells[head[k]]).trim());
        const marks = {};
        markCols.forEach(k => { const v = numCell(cells[head[k]]); if (v !== '') marks[k] = v; });
        let code = at('code'), name = at('name').replace(/\s+/g, ' ');
        const cr = Number(at('credits').replace(/[^\d.]/g, ''));
        const credits = at('credits') && isFinite(cr) && cr > 0 && cr < 40 ? String(cr) : '';
        if (!name) name = cells.filter((c, k) => !Object.values(head).includes(k)).join(' ').replace(/\s+/g, ' ').trim();
        if (!name) return;
        out.push({ line: i, code, name, credits, ...marks });
        return;
      }
      let code = '', name = '', credits = '';
      const rest = [];
      cells.forEach((c, k) => {
        if (!code && k < 2 && looksCode(c) && !/\d+\s*credit/i.test(c)) { code = c; return; }
        if (!credits && k >= 1 && /^\d+(\.\d+)?$/.test(c) && Number(c) < 40) { credits = c; return; }
        if (c !== '') rest.push(c);
      });
      name = rest.join(' ').trim() || cells.filter(Boolean).join(' ').trim();
      if (!name) return;
      out.push({ line: i, code, name, credits });
    });
    return out;
  }
  function sheetText(rows) {
    const keys = MARK_KEYS.filter(k => rows.some(r => r && r[k] !== undefined && r[k] !== ''));
    if (!keys.length) return rows.map(r => [r.code, r.name, r.credits].join(', ')).join('\n');
    const line = (r) => [r.code, r.name, r.credits].concat(keys.map(k => (r[k] == null ? '' : r[k]))).join(', ');
    return [['Code', 'Subject', 'Credits'].concat(keys.map(k => MARK_HEAD[k])).join(', ')].concat(rows.map(line)).join('\n');
  }
  const marksOfRow = (x) => { const o = {}; MARK_KEYS.forEach(k => { if (x && x[k] !== undefined && x[k] !== '' && isFinite(+x[k]) && +x[k] > 0) o[k] = +x[k]; }); return o; };
  // One short line for marks read off a sheet: "50 full", "25 + 25", "25 + 25 . scored 40".
  const marksShort = (x) => {
    if (!x) return '';
    const mi = +x.maxInternal || 0, me = +x.maxExternal || 0, mm = +x.maxMarks || 0;
    const got = ((+x.expInternal || 0) + (+x.expExternal || 0)) || (+x.expMarks || 0);
    const bits = [];
    if (mm) bits.push(mm + ' full');
    if (mi || me) bits.push(mi + ' + ' + me);
    if (got) bits.push('scored ' + got);
    return bits.join(' \u00b7 ');
  };
  // XLSX is a zip. Read the first sheet, take the shared strings and the inline values, and hand the
  // rows to the same parser as a CSV. No library: the browser's own inflate does the work.
  async function xlsxText(buf) {
    const dv = new DataView(buf);
    const u8 = new Uint8Array(buf);
    const dec = new TextDecoder('utf-8');
    let end = -1;
    for (let i = u8.length - 22; i >= 0 && i > u8.length - 66000; i--) { if (dv.getUint32(i, true) === 0x06054b50) { end = i; break; } }
    if (end < 0) throw new Error('not a zip');
    const count = dv.getUint16(end + 10, true);
    let p = dv.getUint32(end + 16, true);
    const files = {};
    for (let k = 0; k < count; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true);
      const csize = dv.getUint32(p + 20, true);
      const nameLen = dv.getUint16(p + 28, true);
      const extraLen = dv.getUint16(p + 30, true);
      const cmtLen = dv.getUint16(p + 32, true);
      const off = dv.getUint32(p + 42, true);
      const nm = dec.decode(u8.subarray(p + 46, p + 46 + nameLen));
      files[nm] = { method, csize, off };
      p += 46 + nameLen + extraLen + cmtLen;
    }
    const inflate = async (nm) => {
      const f = files[nm]; if (!f) return '';
      const lo = dv.getUint16(f.off + 26, true), le = dv.getUint16(f.off + 28, true);
      const start = f.off + 30 + lo + le;
      const body = u8.subarray(start, start + f.csize);
      if (f.method === 0) return dec.decode(body);
      if (typeof DecompressionStream === 'undefined') throw new Error('no inflate');
      const stream = new Blob([body]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return dec.decode(new Uint8Array(await new Response(stream).arrayBuffer()));
    };
    const shared = [];
    const sst = await inflate('xl/sharedStrings.xml');
    if (sst) { (sst.match(/<si>[\s\S]*?<\/si>/g) || []).forEach(si => { shared.push((si.match(/<t[^>]*>([\s\S]*?)<\/t>/g) || []).map(x => x.replace(/<[^>]+>/g, '')).join('')); }); }
    let sheetName = Object.keys(files).filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort()[0];
    const sheet = await inflate(sheetName || '');
    if (!sheet) throw new Error('no sheet');
    const un = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
    const lines = [];
    (sheet.match(/<row[\s\S]*?<\/row>/g) || []).forEach(row => {
      const cells = [];
      (row.match(/<c[^>]*>[\s\S]*?<\/c>|<c[^>]*\/>/g) || []).forEach(c => {
        const t = (c.match(/ t="([^"]+)"/) || [])[1] || '';
        const v = (c.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
        const isT = (c.match(/<is>[\s\S]*?<\/is>/) || [])[0];
        if (t === 's' && v != null) cells.push(un(shared[Number(v)] || ''));
        else if (isT) cells.push(un((isT.match(/<t[^>]*>([\s\S]*?)<\/t>/) || [])[1] || ''));
        else if (v != null) cells.push(un(v));
        else cells.push('');
      });
      lines.push(cells.join(', '));
    });
    return lines.join('\n');
  }
  async function sheetFromFile(file) {
    if (!file) return '';
    const nm = String(file.name || '').toLowerCase();
    if (/\.xlsx$/.test(nm)) return xlsxText(await file.arrayBuffer());
    const txt = await file.text();
    return txt;
  }
  function foundHtml() {
    const list = sheetRows(ui.setupText);
    const table = list.length ? `<table class="sa-table sa-sheet"><thead><tr><th scope="col">Code</th><th scope="col">Subject</th><th scope="col">Credits</th><th></th></tr></thead><tbody>${list.map((r, i) => `<tr><td><input class="sa-input sa-cell" data-in="sheetCell:${i}:code" value="${esc(r.code)}" placeholder="Code" autocomplete="off" spellcheck="false" aria-label="Course code, row ${i + 1}"></td><td><input class="sa-input sa-cell" data-in="sheetCell:${i}:name" value="${esc(r.name)}" placeholder="Subject name" autocomplete="off" aria-label="Subject name, row ${i + 1}">${marksShort(r) ? `<small class="sa-cell-note">${esc(marksShort(r))}</small>` : ''}</td><td><input class="sa-input sa-cell sa-cell-num" data-in="sheetCell:${i}:credits" value="${esc(r.credits)}" inputmode="decimal" placeholder="--" aria-label="Credits, row ${i + 1}"></td><td><button type="button" class="sa-btn sm ghost sa-del" data-act="sheetDrop" data-v="${i}" aria-label="Remove ${esc(r.name)}">${ic('trash', 18)}</button></td></tr>`).join('')}</tbody></table>` : '';
    return `<div id="setup-found" aria-live="polite">${table}${list.length ? `<p class="small muted">${list.length} subject${list.length === 1 ? '' : 's'} read. Fix any cell, then add them.</p>` : ''}<button type="button" class="sa-btn primary block" data-act="setupAdd" data-ph-event="setup_own" ${list.length ? '' : 'disabled'}>${list.length ? `Add ${list.length} subject${list.length === 1 ? '' : 's'}` : 'Add subjects'}</button></div>`;
  }
  // The same page serves onboarding and the Subjects tab, so there is one place to add subjects in
  // bulk and one table to fix them in. His ask, 26 Dec: the add button on Subjects opens this page.
  function addPage(backAct, backLabel) {
    return `<div class="sa-view sa-welcome"><button type="button" class="sa-link" data-act="${backAct}">${ic('chevL', 18)} ${backLabel || 'Back'}</button><h2>Add your subjects</h2><p class="muted">Paste your subject list, or upload the sheet as a CSV or XLSX file. Three columns: course code, subject name, credits.</p>
      <label class="sa-btn primary block">${ic('image', 18)}Read from a photo<input class="sa-file" type="file" accept="image/*" data-in="subjectPhoto"></label>
      <label class="sa-btn block">${ic('note', 18)}Upload a CSV or XLSX<input class="sa-file" type="file" accept=".csv,.tsv,.txt,.xlsx,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" data-in="sheetFile"></label>
      ${ui.setupMsg ? `<p class="small muted" role="status">${esc(ui.setupMsg)}</p>` : ''}
      <label class="sa-label" for="setup-text">Paste the list</label>
      <textarea id="setup-text" class="sa-input sa-setup-text" data-in="setupText" rows="6" placeholder="401, IT Business Communication - II, 4&#10;402, RDBMS and NoSQL Databases, 4&#10;Operating Systems">${esc(ui.setupText)}</textarea>
      ${foundHtml()}
      </div>`;
  }
  function vSetup() {
    if (ui.setup !== 'add') return `<div class="sa-view sa-welcome"><p class="micro">Get started</p><h2>Track every lecture, effortlessly.</h2><p class="muted">See how many classes you can skip, plan your GPA, and stay ahead. Free, offline, no ads.</p>
      <button type="button" class="sa-btn primary block" data-act="setupOwn">Add my subjects</button>
      <button type="button" class="sa-btn block" data-act="setupSample" data-ph-event="setup_sample">Explore with sample data</button>
      <div class="sa-welcome-preset">
        <span class="micro">College preset</span>
        <button type="button" class="sa-btn sm block" data-act="setupSem4" data-ph-event="setup_sem4">SDJ MSc IT, Sem 4 &middot; load 7 subjects</button>
      </div>
      <button type="button" class="sa-link" data-act="setupRestore">I have a backup from another phone</button></div>`;
    return addPage('setupBack');
  }
  function finishSetup() {
    delete state.needsSetup; state.gpa.seedSubjects = 1;
    subjects().forEach(s => { if (!gpaRowFor(s.name)) state.gpa.courses.push(planRowFor(s.name, s)); });
    state.tour = 'day'; ui.setup = null; ui.setupText = ''; ui.setupMsg = ''; ui.tab = 'today'; ui.day = todayFn(); save(); render(); window.scrollTo(0, 0);
  }

  /* ---------- the guide: each step moves on when the student does the real thing ---------- */
  const todaysLecs = () => L.lecturesOn(state, todayFn()).filter(l => subjects().some(s => s.id === l.subjectId));
  function tourStep() {
    if (!state.tour || needsSetup() || sampleMode || !subjects().length) return null;
    const marked = todaysLecs().some(l => l.status === 'present' || l.status === 'absent');
    if (state.tour === 'mark' && !todaysLecs().length) return 'day';
    if (state.tour === 'mark' && marked) return 'number';
    return state.tour;
  }
  function coachHtml() {
    const step = tourStep(); if (!step) return '';
    if (ui.sheet || ui.tab !== 'today' || ui.day !== todayFn()) return step === 'more' ? '' : `<div class="sa-coach is-mini"><button type="button" class="sa-btn sm primary" data-act="tourBack">Back to the guide</button></div>`;
    const n = { day: 1, mark: 2, number: 3, more: 4 }[step];
    const top = `<div class="sa-coach-top"><span class="micro">Step ${n} of 4</span><button type="button" class="sa-link" data-act="tourEnd" data-ph-event="tour_skip">Skip guide</button></div>`;
    let body = '';
    if (step === 'day') {
      const lecs = todaysLecs();
      if (!ui.tourPick) body = `<b>Add today's classes.</b><p class="small muted">From a picture of your timetable, or tap them yourself.</p>
        <div class="sa-coach-two"><label class="sa-btn teal">${ic('image', 18)}Add picture<input class="sa-file" type="file" accept="image/*" data-in="dayPhotoStart" data-d="${todayFn()}"></label>
        <button type="button" class="sa-btn" data-act="tourPick" data-v="1">Select subjects in order</button></div>`;
      else body = `<b>Tap subjects in order.</b>
        <div class="sa-coach-time"><label for="tour-start">First class starts</label><input id="tour-start" class="sa-input" type="time" value="${esc(dayStart())}" data-in="tourStart"></div>
        <div class="sa-wrapchips">${subjects().map(s => `<button type="button" class="sa-btn sm" data-act="tourAdd" data-id="${s.id}">${esc(pickName(s))}</button>`).join('')}</div>
        ${lecs.length ? `<ol class="sa-coach-list">${lecs.map(l => `<li><span class="tab-num">${t12(l.start)}</span><b>${esc(pickName(subj(l.subjectId)))}</b><button type="button" class="sa-icon-btn" data-act="tourRemove" data-k="${esc(l.key)}" aria-label="Remove ${esc(subjName(l.subjectId))}">${ic('x', 16)}</button></li>`).join('')}</ol>` : ''}
        <div class="sa-coach-btns"><button type="button" class="sa-link" data-act="tourPick" data-v="">Back</button>${lecs.length ? `<button type="button" class="sa-btn primary sm" data-act="tourNext" data-v="mark">Done, ${lecs.length} added</button>` : ''}</div>`;
    }
    if (step === 'mark') body = `<b>Now mark one.</b><p class="small muted">Tap Present or Absent on any lecture. Tap it again to undo.</p>`;
    if (step === 'number') body = `<b>That's your number.</b><p class="small muted">"Safe to skip" is how many classes you can miss. Below ${state.target}%, it tells you how many to attend instead.</p><button type="button" class="sa-btn primary sm" data-act="tourNext" data-v="more">Next</button>`;
    if (step === 'more') body = `<b>You know the main thing.</b><p class="small muted">Tomorrow: open the app and mark. Timetable plans any day, or reads it from a photo. Plan answers "what if I miss three?"</p><button type="button" class="sa-btn primary sm" data-act="tourEnd" data-ph-event="tour_done">Start using it</button>`;
    return `<div class="sa-coach" role="region" aria-label="Guide">${top}${body}</div>`;
  }
  function placeCoach() {
    const step = tourStep(); const coach = root.querySelector('.sa-coach');
    root.querySelectorAll('.sa-coach-target').forEach(el => el.classList.remove('sa-coach-target'));
    const main = root.querySelector('.sa-main'); if (main) main.style.paddingBottom = coach ? (coach.offsetHeight + 120) + 'px' : '';
    if (!coach || coach.classList.contains('is-mini')) { ui.coachAt = null; return; }
    const el = root.querySelector({ mark: '.sa-tr .sa-row[data-key] .sa-pa', number: '.sa-hero', more: '.sa-nav' }[step] || '.none');
    if (el) el.classList.add('sa-coach-target');
    if (el && step !== 'more' && ui.coachAt !== step) { const r = el.getBoundingClientRect(); const room = window.innerHeight - coach.offsetHeight - 110; window.scrollBy(0, r.top - Math.max(16, (room - r.height) / 2)); }
    ui.coachAt = step;
  }
  /* ---------- the streak ---------- */
  const streakData = () => L.streakInfo(state.records);
  // A day for the 8-week grid: every marked class present, one missed, or nothing to count.
  const dayKind = d => {
    const recs = Object.values(state.records).filter(r => r.date === d && (r.status === 'present' || r.status === 'absent'));
    if (!recs.length) return 'none';
    return recs.some(r => r.status === 'absent') ? 'miss' : 'present';
  };
  const clsN = n => `${n} ${n === 1 ? 'class' : 'classes'}`;
  // A run's dates read as 03/10 to 20/10 inside one year, and in full when it crosses one.
  const spanDates = (a, b) => (a.slice(0, 4) === b.slice(0, 4) ? shortDate(a).slice(0, -5) + ' to ' + shortDate(b) : shortDate(a) + ' to ' + shortDate(b));
  const streakTodayLine = () => {
    const recs = Object.values(state.records).filter(r => r.date === todayFn() && (r.status === 'present' || r.status === 'absent'));
    if (recs.some(r => r.status === 'absent')) return 'today is out';
    if (recs.some(r => r.status === 'present')) return 'today is in';
    return 'today not marked';
  };
  // His row on Today. The type of the two lines lives here and in .sa-streak-tx, nothing else.
  function streakRow(st) {
    const title = st.current.n ? `${clsN(st.current.n)} in a row` : 'No run going';
    const sub = `${st.best.n ? 'Best ' + st.best.n : 'No best yet'} \u00b7 ${streakTodayLine()}`;
    return `<button type="button" class="sa-streak" data-act="streakOpen" aria-label="${esc(title)}, ${esc(sub)}. Open the streak analysis"><span class="sa-streak-flame">${ic('flame', 18)}</span><span class="sa-streak-tx"><b>${esc(title)}</b><span>${esc(sub)}</span></span><span class="sa-streak-go">${ic('chevR', 20)}</span></button>`;
  }
  const MONTHS_S = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  // Month by month: the month as a real calendar, each day present, missed, or nothing marked.
  const recsByDate = () => {
    const m = {};
    for (const r of Object.values(state.records)) { (m[r.date] = m[r.date] || []).push(r.status); }
    return m;
  };
  const monthBack = (today, n) => { const d = new Date(+today.slice(0, 4), +today.slice(5, 7) - 1 - n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  function streakCalendar(today) {
    const byDate = recsByDate();
    const cur = ui.streakMonth || today.slice(0, 7);
    const chips = [];
    for (let i = 4; i >= 0; i--) { const mm = monthBack(today, i); chips.push(`<button type="button" class="sa-mchip${mm === cur ? ' on' : ''}" data-act="streakMonth" data-m="${mm}" aria-pressed="${mm === cur}">${MONTHS_S[+mm.slice(5, 7) - 1]}</button>`); }
    const y = +cur.slice(0, 4), mo = +cur.slice(5, 7);
    const days = new Date(y, mo, 0).getDate();
    const cells = [];
    for (let i = 0; i < L.dow(cur + '-01'); i++) cells.push('<span class="sa-cal-pad" aria-hidden="true"></span>');
    for (let d = 1; d <= days; d++) {
      const iso = cur + '-' + String(d).padStart(2, '0');
      // A cancelled or holiday class was never held, so it is not counted here at all: a day is
      // full present colour when every held class was attended, missed colour when one was
      // missed, and nothing marked when no class was held. There is no in-between shade.
      const seen = (byDate[iso] || []).filter(x => x === 'present' || x === 'absent');
      const att = seen.filter(x => x === 'present').length, con = seen.length;
      const k = !con ? 'none' : att === con ? 'present' : 'miss';
      const say = !con ? 'no classes' : `${att} of ${con} attended`;
      cells.push(`<button type="button" class="sa-cal-d ${k}${iso === today ? ' sa-cal-today' : ''}${iso === ui.streakDay ? ' sa-cal-sel' : ''}" data-act="streakDay" data-d="${iso}" aria-expanded="${iso === ui.streakDay}" title="${dmy(iso)} \u00b7 ${say}" aria-label="${dmy(iso)}, ${say}">${d}</button>`);
    }
    return `<div class="sa-mchips" role="group" aria-label="Month">${chips.join('')}</div>
      <div class="sa-cal-wd" aria-hidden="true">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => `<span>${x}</span>`).join('')}</div>
      <div class="sa-cal" role="group" aria-label="${MONTHS_S[mo - 1]} ${y}, one square per day">${cells.join('')}</div>
      <div class="sa-streak-legend"><span class="sa-chip pres">Present</span><span class="sa-chip bad">Missed</span><span class="sa-chip dash">No classes</span></div>
      ${streakDayPanel(ui.streakDay)}`;
  }
  // A tapped date opens that day under the first chart, in place. No page change, no reload.
  function streakDayPanel(d) {
    if (!d) return '';
    const recs = Object.values(state.records).filter(r => r.date === d).sort((a, b) => String(a.start || '').localeCompare(String(b.start || '')));
    const lec = recs.filter(r => r.status === 'present' || r.status === 'absent');
    const att = lec.filter(r => r.status === 'present').length;
    const rows = recs.map(r => `<div class="sa-row"><div class="sa-row-top"><div class="sa-row-title">${esc(subjName(r.subjectId))}<div class="sa-row-sub">${r.start ? t12(r.start) : 'All day'}</div></div>${statusChip(r.status)}</div></div>`).join('');
    return `<div class="sa-daypanel" id="sa-streak-day">
      <div class="sa-daypanel-head"><b>${longDate(d)}</b><button type="button" class="sa-icon-btn" data-act="streakDay" data-d="" aria-label="Close this day">${ic('x', 18)}</button></div>
      ${recs.length ? `<p class="small muted" style="margin:0 0 var(--s3)">${lec.length ? `${att} of ${lec.length} attended` : 'No lectures marked'}</p><div class="sa-rows">${rows}</div>` : '<p class="small muted" style="margin:0">Nothing is marked on this day.</p>'}
    </div>`;
  }
  // Month by month: one row per month, the bar is that month's attendance, the tick is the target.
  function monthRows(today) {
    const recs = Object.values(state.records).filter(r => r.status === 'present' || r.status === 'absent');
    const rows = [];
    for (let i = 4; i >= 0; i--) {
      const mm = monthBack(today, i); let a = 0, c = 0;
      for (const r of recs) if (r.date.slice(0, 7) === mm) { c++; if (r.status === 'present') a++; }
      if (c) rows.push({ mm, p: L.pct(a, c) });
    }
    if (!rows.length) return null;
    return {
      head: `Since ${MONTHS_S[+rows[0].mm.slice(5, 7) - 1]} \u00b7 month by month`,
      body: `<div class="sa-mrows">${rows.map(r => `<div class="sa-row"><div class="sa-row-top"><div class="sa-row-title">${MONTHS_S[+r.mm.slice(5, 7) - 1]}</div><div class="sa-time num">${n1(r.p)}<span class="sa-pc">%</span></div></div>${wave(r.p, 'sm', true)}</div>`).join('')}</div>
`
    };
  }
  // Four-week average: each point is the attendance over the 28 days ending that week.
  function streakTrend(today) {
    const recs = Object.values(state.records).filter(r => r.status === 'present' || r.status === 'absent');
    if (!recs.length) return null;
    const first = recs.map(r => r.date).sort()[0];
    const back = L.addDays(today, -175);
    const start = back > first ? back : first;
    const pts = [];
    for (let d = start; d <= today; d = L.addDays(d, 7)) {
      const from = L.addDays(d, -27); let a = 0, c = 0;
      for (const r of recs) if (r.date >= from && r.date <= d) { c++; if (r.status === 'present') a++; }
      if (c) pts.push({ d, v: L.pct(a, c) });
    }
    if (pts.length && pts[pts.length - 1].d !== today) {
      const from = L.addDays(today, -27); let a = 0, c = 0;
      for (const r of recs) if (r.date >= from && r.date <= today) { c++; if (r.status === 'present') a++; }
      if (c) pts.push({ d: today, v: L.pct(a, c) });
    }
    if (pts.length < 2) return null;
    const W = 320, H = 130, T = 8, B = 8;
    const lo = pts.some(p => p.v < 40) ? 0 : 40;
    const X = i => (i / (pts.length - 1)) * W;
    const Y = v => T + (1 - (Math.max(lo, Math.min(100, v)) - lo) / (100 - lo)) * (H - T - B);
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(p.v).toFixed(1)}`).join(' ');
    const area = `${line} L${W},${H} L0,${H} Z`;
    const last = pts[pts.length - 1];
    const marks = []; let seenM = '';
    pts.forEach((p, i) => { const m = p.d.slice(0, 7); if (m !== seenM) { seenM = m; marks.push({ m, x: X(i) }); } });
    const months = marks.map((k, i) => `<span style="${i === 0 ? 'left:0' : 'left:' + Math.min(94, (k.x / W) * 100).toFixed(2) + '%;transform:translateX(-50%)'}">${MONTHS_S[+k.m.slice(5, 7) - 1]}</span>`).join('');
    return {
      head: `Since ${MONTHS_S[+start.slice(5, 7) - 1]} \u00b7 four-week average`,
      body: `<svg class="sa-trend-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Four-week average attendance, now ${n1(last.v)} percent, target ${state.target} percent">
        <path d="${area}" fill="var(--present-soft)"/>
        <line x1="0" y1="${Y(state.target).toFixed(1)}" x2="${W}" y2="${Y(state.target).toFixed(1)}" stroke="var(--ink-3)" stroke-width="1" vector-effect="non-scaling-stroke"/>
        <path d="${line}" fill="none" stroke="var(--present)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
        <circle cx="${W}" cy="${Y(last.v).toFixed(1)}" r="4" fill="var(--present)" stroke="var(--surface)" stroke-width="2"/>
      </svg>
      <div class="sa-trend-foot"><span class="small muted">now ${n1(last.v)}%</span><span class="micro">${lo}% to 100%</span></div>
      <div class="sa-trend-months" aria-hidden="true">${months}</div>
      <div class="sa-streak-legend"><span class="sa-chip pres">Each point is four weeks</span><span class="sa-chip dash">Tick is ${state.target}% target</span></div>`
    };
  }
  // The run as a shape first, then what it leans on. Same numbers the app already counts.
  function vStreak() {
    const st = streakData(); const today = todayFn();
    const missNames = st.lastMiss ? [...new Set(Object.values(state.records).filter(r => r.date === st.lastMiss.date && r.status === 'absent').map(r => { const x = subj(r.subjectId); return x ? pickName(x) : subjName(r.subjectId); }))] : [];
    const inRun = subjects().map(s => ({ s, n: st.current.recs.filter(r => r.subjectId === s.id).length })).filter(x => x.n > 0);
    const rows = inRun.length ? inRun.map(({ s, n }) => { const t = statsOf(s); const p = L.pct(t.attended, t.conducted); return `<div class="sa-row"><div class="sa-row-top"><div class="sa-row-title">${esc(pickName(s))}<div class="sa-row-sub">${n} of them in this run</div></div><div class="sa-time num">${n1(p)}<span class="sa-pc">%</span></div></div>${wave(p, 'sm', true)}</div>`; }).join('') : `<div class="sa-row"><p class="muted">No classes in the run yet.</p></div>`;
    const head = `<button type="button" class="sa-link sa-back" data-act="streakClose">${ic('chevL', 18)} Today</button>
      <div class="sa-h"><h2 style="font-size:28px">Streak</h2></div>
      <p class="small muted" style="margin:0 0 var(--s4)">${st.current.n ? `${clsN(st.current.n)} in a row, since ${shortDate(st.current.start)}.` : 'No run going right now.'}</p>`;
    // The runs come first, on their own card: what is going now, the best ever, and how the last one ended.
    const runsCard = `<section class="sa-card sa-streak-card">
      <div class="sa-streak-two"><div><span class="micro">Current streak</span><b>${st.current.n ? clsN(st.current.n) : '\u2014'}</b><span class="small muted">${st.current.n ? 'since ' + shortDate(st.current.start) : 'nothing going'}</span></div><div><span class="micro">Best streak</span><b>${st.best.n ? clsN(st.best.n) : '\u2014'}</b><span class="small muted">${st.best.n ? spanDates(st.best.start, st.best.end) : 'none yet'}</span></div></div>
      ${st.lastMiss ? `<p class="small muted sa-streak-note">Last run ended ${shortDate(st.lastMiss.date)}${missNames.length ? ' \u00b7 ' + esc(missNames.join(' and ')) + ' missed' : ''}.</p>` : ''}
    </section>`;
    const trend = streakTrend(today); const months = monthRows(today);
    const runCard = `<section class="sa-card sa-streak-card">
      <div class="sa-streak-head"><span class="micro">Month by month \u00b7 ${MONTHS_S[+((ui.streakMonth || today).slice(5, 7)) - 1]}</span></div>
      ${streakCalendar(today)}
      ${trend ? `<div class="sa-split"><span class="sa-split-head micro">${trend.head}</span>${trend.body}</div>` : ''}
      ${months ? `<div class="sa-split"><span class="sa-split-head micro">${months.head}</span>${months.body}</div>` : ''}
    </section>`;
    const subjCard = `<section class="sa-section"><div class="sa-h"><h2>Subject by subject</h2><span class="small muted">your attendance</span></div><div class="sa-rows">${rows}</div><div class="sa-streak-legend"><span class="sa-chip ok">Wave is your attendance</span><span class="sa-chip dash">Tick is ${state.target}%</span></div></section>`;
    return `<div class="sa-view">${head}${runsCard}${runCard}${subjCard}</div>`;
  }

  function vToday() {
    const t = overall(); const p = L.pct(t.attended, t.conducted);
    const subs = subjects(); const day = ui.day; const isToday = day === todayFn();
    const lecs = L.lecturesOn(state, day).filter(l => subs.some(s => s.id === l.subjectId));
    if (!subs.length) return `<div class="sa-view">${empty('Start with your subjects', (state.useWeekly ? 'Add subjects, then your weekly timetable. Data stays on this device.' : 'Add subjects, then mark attendance. Data stays on this device.'), `<div class="sa-wrapchips"><button class="sa-btn primary sm" data-act="addMany">Add a subject</button><label class="sa-btn sm">${ic('image', 18)}Timetable photo<input class="sa-file" type="file" accept="image/*" data-in="timetablePhoto"></label></div>`)}</div>`;
    let upNext = '';
    if (!lecs.length) { for (let i = 1; i < 8; i++) { const d = L.addDays(day, i); const x = L.lecturesOn(state, d).filter(l => subs.some(s => s.id === l.subjectId)); if (x.length) { upNext = `<div class="sa-section"><div class="sa-h"><h2>Up next</h2><span class="small muted">${shortDate(d)}</span></div><div class="sa-rows">${x.map(l => `<div class="sa-row"><div class="sa-row-top"><div class="sa-row-title">${esc(subjName(l.subjectId))}<div class="sa-row-sub">${l.room ? esc(l.room) : 'Scheduled'}</div></div>${timeBlock(l)}</div></div>`).join('')}</div></div>`; break; } } }
    const verdict = (() => { if (t.conducted === 0) return '<span>No data yet</span>'; if (p >= state.target - 1e-9) return `<span>Safe to skip</span><b>${L.safeToSkip(t.attended, t.conducted, T())}</b>`; return `<span>Attend next</span><b>${fmtInf(L.mustAttend(t.attended, t.conducted, T()))}</b>`; })();
    const verdictLine = t.conducted === 0 ? 'No data yet'
      : p >= state.target - 1e-9 ? `Safe to skip <b>${L.safeToSkip(t.attended, t.conducted, T())}</b>`
      : `Attend next <b>${fmtInf(L.mustAttend(t.attended, t.conducted, T()))}</b>`;
    const left = `<section class="sa-card sa-hero" aria-label="Overall attendance">
      <div class="sa-hero-row"><div class="sa-hero-num num">${n1(p)}<small>%</small></div><div class="sa-hero-side"><div>Target <b>${state.target}%</b></div><div>${verdictLine}</div></div></div>
      <div class="sa-bar" role="img" aria-label="${n1(p)}% against a target of ${state.target}%"><i style="width:${Math.max(0, Math.min(100, p || 0))}%"></i><span class="sa-bar-t" style="left:${Math.max(2, Math.min(98, state.target))}%"></span></div>
      <div class="sa-facts"><div class="sa-fact"><span>Held</span><b>${t.conducted}</b></div><div class="sa-fact"><span>Present</span><b>${t.attended}</b></div><div class="sa-fact"><span>Missed</span><b>${t.missed}</b></div><div class="sa-fact"><span>Skippable</span><b>${p !== null && p >= state.target ? L.safeToSkip(t.attended, t.conducted, T()) : 0}</b></div></div></section>`;;
    const right = `<section class="sa-section"><div class="sa-h"><h2>Lectures</h2><div class="sa-h-links">${isToday ? '' : `<button type="button" class="sa-textlink" data-act="dayStep" data-v="0">Today</button>`}<button type="button" class="sa-textlink" data-act="markAll" data-s="present" data-d="${day}">Mark all present</button><button type="button" class="sa-textlink sa-textlink-2" data-act="markAll" data-s="absent" data-d="${day}">All absent</button></div></div>
      ${(() => { const dp = state.days[day]; const planSet = !!(dp && (dp.slots || dp.photo)); return planSet ? '' : `<div class="sa-wrapchips" style="margin-bottom:var(--s4)"><button type="button" class="sa-btn sm primary" data-act="sheet" data-t="day" data-d="${day}">${ic('edit', 18)}Plan this day</button><label class="sa-btn sm">${ic('image', 18)}Timetable photo<input class="sa-file" type="file" accept="image/*" data-in="dayPhotoStart" data-d="${day}"></label></div>`; })()}
      <div class="sa-rows">${lecs.length ? lecs.map(lecRow).join('') : `<div class="sa-row"><p class="muted">Nothing scheduled ${isToday ? 'today' : 'on ' + longDate(day)}.</p></div>`}</div></section>${upNext}`;
    const banner = (!opts.hosted && !standalone() && !state.installHide && (deferred || isIOS || opts.showInstall)) ? `<div class="sa-banner"><div><b>Install SmartAttend</b><span class="small muted">Works offline from your home screen.</span></div><div class="sa-wrapchips"><button type="button" class="sa-btn sm primary" data-act="install">Install</button><button type="button" class="sa-icon-btn" data-act="installHide" aria-label="Dismiss">${ic('x', 18)}</button></div></div>` : '';
    return `<div class="sa-view">${banner}${tourStep() ? '' : setupWanted() ? setupHtml() : (nudgeWanted() ? nudgeHtml(lecs.length > 0) : '')}${weekSummaryHtml()}<div class="sa-two-col sa-today-cols"><div class="sa-tl">${left}${isToday ? skipCard() : ''}</div><div class="sa-tr">${right}</div></div><div class="sa-today-journey">${journeyEntry('sa-journey-entry-caption-today')}</div></div>`;
  }

  function monthCells(ym) {
    const [y, m] = ym.split('-').map(Number); const first = `${ym}-01`; const lead = L.dow(first); const dim = new Date(y, m, 0).getDate();
    const cells = []; for (let i = -lead; i < Math.ceil((lead + dim) / 7) * 7 - lead; i++) cells.push(L.addDays(first, i)); return cells;
  }
  const calLecs = d => { const subs = subjects(); return L.lecturesOn(state, d).filter(l => subs.some(s => s.id === l.subjectId) && (ui.calFilter === 'all' || l.subjectId === ui.calFilter)); };
  const dayDots = d => calLecs(d).slice(0, 6).map(l => `<span class="sa-dot ${l.status === 'present' ? '' : l.status === 'absent' ? 'a' : l.status ? 'g' : 'n'}"></span>`).join('');
  function vCalendar() {
    const subs = subjects(); if (!subs.length) return `<div class="sa-view">${empty('No subjects yet', 'Add subjects and lectures to fill your calendar.', '<button class="sa-btn primary" data-act="addMany">Add a subject</button>')}</div>`;
    const [y, m] = ui.calMonth.split('-').map(Number); const today = todayFn();
    const filters = `<div class="sa-scroll" role="group" aria-label="Filter by subject"><button class="sa-filter" data-act="calFilter" data-v="all" aria-pressed="${ui.calFilter === 'all'}">All subjects</button>${subs.map(s => `<button class="sa-filter" data-act="calFilter" data-v="${s.id}" aria-pressed="${ui.calFilter === s.id}">${esc(filterName(s))}</button>`).join('')}</div>`;
    const inMonthRecs = Object.values(state.records).filter(r => r.date.startsWith(ui.calMonth) && subs.some(s => s.id === r.subjectId) && (ui.calFilter === 'all' || r.subjectId === ui.calFilter));
    const mt = L.tally(inMonthRecs);
    let body;
    if (ui.calView === 'grid') {
      const sel = ui.calSel; const lecs = calLecs(sel);
      body = `<div class="sa-two-col"><div><div class="sa-cal-head"><button class="sa-icon-btn" data-act="month" data-v="-1" aria-label="Previous month">${ic('chevL', 20)}</button><h2>${MONTHS[m - 1]} ${y}</h2><button class="sa-icon-btn" data-act="month" data-v="1" aria-label="Next month">${ic('chevR', 20)}</button></div>
        <div class="sa-grid7">${DAYS.map(d => `<div class="sa-dow">${d.slice(0, 1)}</div>`).join('')}${monthCells(ui.calMonth).map(d => `<button class="sa-day ${d.slice(0, 7) !== ui.calMonth ? 'out' : ''} ${d === today ? 'today' : ''} ${d === sel ? 'sel' : ''}" data-act="calSel" data-d="${d}" aria-label="${longDate(d)}" aria-pressed="${d === sel}"><span class="tab-num">${+d.slice(8)}</span><span class="sa-dots">${dayDots(d)}</span></button>`).join('')}</div>
        <div class="sa-legend"><span><i class="sa-dot"></i>Present</span><span><i class="sa-dot a"></i>Absent</span><span><i class="sa-dot g"></i>Cancelled or holiday</span><span><i class="sa-dot n"></i>Not marked</span></div></div>
        <div class="sa-section"><div class="sa-h"><h2>${DAYS[L.dow(sel)]} ${shortDate(sel)}</h2><button class="sa-link" data-act="sheet" data-t="extra" data-d="${sel}">Add lecture</button></div><div class="sa-rows">${lecs.length ? lecs.map(lecRow).join('') : '<div class="sa-row"><p class="muted">No lectures on this day.</p></div>'}</div></div></div>`;
    } else {
      const recs = Object.entries(state.records).filter(([, r]) => subs.some(s => s.id === r.subjectId) && (ui.calFilter === 'all' || r.subjectId === ui.calFilter)).sort((a, b) => (b[1].date + (b[1].start || '')).localeCompare(a[1].date + (a[1].start || '')));
      const byMonth = {}; recs.forEach(([k, r]) => { (byMonth[r.date.slice(0, 7)] ||= []).push([k, r]); });
      body = `<div class="sa-section">${recs.length ? Object.entries(byMonth).map(([mo, list]) => { const tt = L.tally(list.map(x => x[1])); return `<div class="sa-h" style="margin-top:var(--s5)"><h2>${MONTHS[+mo.slice(5) - 1]} ${mo.slice(0, 4)}</h2><span class="small muted tab-num">${tt.attended} of ${tt.conducted} attended</span></div><div class="sa-rows">${list.map(([k, r]) => `<div class="sa-row"><div class="sa-row-top"><div class="sa-row-title">${esc(subjName(r.subjectId))}<div class="sa-row-sub">${shortDate(r.date)} \u00b7 ${t12(r.start)}</div></div>${statusChip(r.status)}</div><div class="sa-more">${recControls(k)}</div></div>`).join('')}</div>`; }).join('') : '<p class="muted">No marked lectures yet.</p>'}</div>`;
    }
    return `<div class="sa-view"><div class="sa-h"><h2 style="font-size:28px">Calendar</h2>${seg('calView', [['grid', 'Month'], ['agenda', 'History']], ui.calView)}</div>${filters}<p class="small muted tab-num" style="margin-top:var(--s2)">${MONTHS[m - 1]}: ${mt.attended} present, ${mt.missed} absent${mt.cancelled + mt.holiday ? `, ${mt.cancelled + mt.holiday} cancelled or holiday` : ''}.</p>${body}</div>`;
  }

  // His call, 20 Dec 6:42pm: the same Share Your Journey entry on the first tab as on the
  // third. One component, used twice, so the two cannot drift apart.
  const journeyEntry = (capId) => `<button type="button" class="sa-journey-entry" data-act="shareOpen" aria-label="Share your journey" aria-describedby="${capId}">
        <svg class="sa-journey-entry-art" viewBox="0 0 96 80" aria-hidden="true" focusable="false">
          <g transform="rotate(-14 26 41)"><rect x="6" y="9" width="41" height="63" rx="8" fill="var(--jc-a)" stroke="var(--jc-a-edge)" stroke-opacity=".85"/><circle cx="26" cy="34" r="9" fill="none" stroke="var(--jc-a-ink)" stroke-opacity=".8" stroke-width="1.5" stroke-dasharray="1 2.6"/><path d="M15 48h22m-18 7h14" stroke="var(--jc-a-ink)" stroke-opacity=".7" stroke-width="2.7" stroke-linecap="round"/></g>
          <g transform="rotate(14 70 41)"><rect x="49" y="9" width="41" height="63" rx="8" fill="var(--jc-b)" stroke="var(--jc-b-edge)" stroke-opacity=".85"/><circle cx="70" cy="34" r="9" fill="none" stroke="var(--jc-b-ink)" stroke-width="1.5" stroke-dasharray="1 2.6"/><path d="M59 48h22m-18 7h14" stroke="var(--jc-b-ink)" stroke-width="2.7" stroke-linecap="round"/></g>
          <g><rect x="28" y="8" width="40" height="63" rx="8" fill="var(--jc-c)" stroke="var(--jc-c-edge)" stroke-opacity=".9"/><circle cx="48" cy="33" r="9" fill="none" stroke="var(--jc-c-ink)" stroke-width="1.5" stroke-dasharray="1 2.6"/><path d="M38 47h20m-16 7h12" stroke="var(--jc-c-ink)" stroke-width="2.7" stroke-linecap="round"/></g>
        </svg>
        <span class="sa-journey-entry-copy"><span class="sa-journey-entry-title">Share Your<br>Journey</span><span class="sa-journey-entry-caption" id="${capId}">Make a card that might inspire someone to begin.</span></span>
        <svg class="sa-journey-entry-arrow" width="14" height="18" viewBox="0 0 14 18" aria-hidden="true" focusable="false"><path d="m4 4 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>`;

  function vSubjects() {
    if (ui.subj) return vSubjectDetail();
    if (ui.addMany) return addPage('addManyClose', 'Subjects');
    const subs = subjects();
    // One action on this header. The photo path lives on the page the button opens, so the duplicate
    // label that used to sit beside the title is gone, and the header wraps instead of colliding.
    return `<div class="sa-view"><div class="sa-h sa-h-subj"><h2 style="font-size:28px">Subjects</h2><div class="sa-wrapchips"><button class="sa-btn primary sm" data-act="addMany">${ic('plus', 18)}Add subjects</button></div></div>
      <label class="sa-card sa-photo-card"><span class="ico">${ic('image', 28)}</span><span><b>Add subjects from a photo</b><span class="small muted">Codes, names and credits are read from it. You check them before saving.</span></span><input class="sa-file" type="file" accept="image/*" data-in="subjPhoto"></label>
      <p class="small muted" style="margin-bottom:var(--s4)">${esc(semName())} \u00b7 ${subs.length} subjects \u00b7 ${subs.reduce((a, s) => a + (+s.credits || 0), 0)} credits</p>
      ${subs.length ? `<div class="sa-rows">${subs.map(subjectRow).join('')}</div>` : empty('No subjects in this semester', 'Add subjects with their code, credits and faculty.', '<button class="sa-btn primary" data-act="addMany">Add subjects</button>')}${subs.length ? journeyEntry('sa-journey-entry-caption') : ''}</div>`;
  }
  function vSubjectDetail() {
    const s = subj(ui.subj); if (!s) { ui.subj = null; return vSubjects(); }
    const t = statsOf(s); const p = L.pct(t.attended, t.conducted); const st = standing(t.attended, t.conducted);
    const recs = Object.entries(state.records).filter(([, r]) => r.subjectId === s.id).sort((a, b) => (b[1].date + (b[1].start || '')).localeCompare(a[1].date + (a[1].start || '')));
    const mk = L.marksFor(ruleOf(s), p);
    return `<div class="sa-view" style="view-transition-name:subj-${s.id}"><button class="sa-link" data-act="closeSubj" style="margin-left:-4px">${ic('chevL', 18)} All subjects</button>
      <div class="sa-h" style="margin-top:var(--s2)"><div><h2 style="font-size:28px;letter-spacing:-.02em">${esc(s.name)}</h2><p class="small muted">${esc(s.code || '')}${s.code && +s.credits ? ' \u00b7 ' : ''}${+s.credits ? +s.credits + ' credits' : ''}${s.faculty ? ' \u00b7 ' + esc(s.faculty) : ''}</p></div></div>
      ${marksShort(s) ? `<p class="small muted" style="margin-bottom:var(--s3)">Marks: ${esc(marksShort(s))}</p>` : ''}
      <section class="sa-card sa-hero"><div class="sa-hero-top"><div><div class="micro">Attendance</div><div class="sa-big num">${n1(p)}<small>%</small></div></div><div class="sa-verdict">${st.chip}</div></div>${wave(p, '', true)}
        <div class="sa-facts"><div class="sa-fact"><span class="micro">Conducted</span><b>${t.conducted}</b></div><div class="sa-fact"><span class="micro">Attended</span><b>${t.attended}</b></div><div class="sa-fact"><span class="micro">Missed</span><b>${t.missed}</b></div></div>
        <p class="small muted">${st.text} ${t.cancelled + t.holiday ? `${t.cancelled} cancelled and ${t.holiday} holiday not counted.` : ''} Attendance marks: <b>${mk.marks}</b> of ${ruleOf(s).max}${mk.eligible ? '' : ' (below minimum)'}.</p></section>
      <div class="sa-wrapchips" style="margin-top:var(--s4)"><button class="sa-btn sm" data-act="sheet" data-t="subject" data-id="${s.id}">${ic('edit', 18)}Edit</button><button class="sa-btn sm" data-act="sheet" data-t="extra" data-sid="${s.id}" data-d="${todayFn()}">${ic('plus', 18)}Add lecture record</button><button class="sa-btn sm danger" data-act="delSubj" data-id="${s.id}">${ic('trash', 18)}Delete</button></div>
      <section class="sa-section"><div class="sa-h"><h2>Records</h2><span class="small muted">${recs.length} total</span></div><div class="sa-rows">${recs.length ? recs.map(([k, r]) => `<div class="sa-row"><div class="sa-row-top"><div class="sa-row-title">${shortDate(r.date)}<div class="sa-row-sub">${t12(r.start)}${r.end ? ' to ' + t12(r.end) : ''}</div></div>${statusChip(r.status)}</div><div class="sa-more">${recControls(k)}</div></div>`).join('') : '<div class="sa-row"><p class="muted">No marks yet for this subject.</p></div>'}</div></section></div>`;
  }

  function slotCard(sl) {
    const s = subj(sl.subjectId);
    return `<div class="sa-slot"><div class="t">${t12(sl.start)}<small>to ${t12(sl.end)}</small></div><div><div class="sa-row-title">${esc(s ? s.name : '')}</div><div class="sa-row-sub">${[sl.room, sl.faculty || (s && s.faculty)].filter(Boolean).map(esc).join(' \u00b7 ') || 'No room set'}</div>
      <div class="sa-slot-actions"><button class="sa-btn sm ghost" data-act="sheet" data-t="slot" data-id="${sl.id}" aria-label="Edit lecture">${ic('edit', 18)}</button><button class="sa-btn sm ghost" data-act="sheet" data-t="dup" data-id="${sl.id}" aria-label="Duplicate lecture">${ic('copy', 18)}</button><button class="sa-btn sm ghost sa-del" data-act="delSlot" data-id="${sl.id}" aria-label="Delete lecture">${ic('trash', 18)}</button></div></div></div>`;
  }
  function dayPlansSection(main) {
    const ds = Object.keys(state.days).filter(d => state.days[d].slots || state.days[d].photo).sort().reverse().slice(0, main ? 24 : 12);
    if (!ds.length && !main) return '';
    const help = state.useWeekly ? 'Planning today or a future date updates that weekday from then on. Past dates and marks stay unchanged.' : 'Change one date only. Past marks stay unchanged.';
    return `<section class="sa-section" id="day-plans"><div class="sa-h"><h2>Day plans</h2></div>
      <p class="muted" style="margin-bottom:var(--s4)">${help}</p>
      <div class="sa-rows">${ds.length ? ds.map(d => { const x = state.days[d]; const n = x.slots ? x.slots.length : 0; return `<div class="sa-row"><button type="button" class="sa-tap" data-act="sheet" data-t="day" data-d="${d}"><div class="sa-row-top"><div class="sa-row-title">${shortDate(d)}<div class="sa-row-sub">${n ? n + ' lecture' + (n > 1 ? 's' : '') + ' planned' : 'Photo only'}${x.photo && n ? ' \u00b7 photo attached' : ''}</div></div><span class="sa-chip ${n ? 'ok' : ''}">${n ? 'Day plan' : 'Photo'}</span></div></button></div>`; }).join('') : '<div class="sa-row"><p class="muted">No day plans yet.</p></div>'}</div></section>`;
  }
  function nextSemName() {
    const cur = state.semesters.find(x => x.id === state.sem); const names = new Set(state.semesters.map(x => x.name.trim().toLowerCase()));
    const m = cur && cur.name.match(/^(.*?)(\d+)\s*$/); let n = m ? +m[2] + 1 : state.semesters.length + 1; const base = m ? m[1] : 'Semester ';
    while (names.has((base + n).trim().toLowerCase())) n++; return base + n;
  }
  function overlapSlot(dow, start, end, selfId, today) { return state.slots.find(x => x.id !== selfId && x.dow === dow && (x.to == null || x.to >= today) && x.start < end && start < x.end); }
  function vTimetable() {
    const subs = subjects(); const today = todayFn();
    if (!subs.length) return `<div class="sa-view">${empty('Add subjects first', (state.useWeekly ? 'A timetable assigns your subjects to weekly time slots.' : 'Add subjects first, then plan your days.'), `<div class="sa-wrapchips"><button class="sa-btn primary sm" data-act="addMany">Add a subject</button><label class="sa-btn sm">${ic('image', 18)}Timetable photo<input class="sa-file" type="file" accept="image/*" data-in="timetablePhoto"></label></div>`)}</div>`;
    const nextDow = (dw, from) => { let d = from; while (L.dow(d) !== dw) d = L.addDays(d, 1); return d; };
    const active = d => { const nx = nextDow(d, today); return L.lecturesOn(state, nx).filter(l => subs.some(x => x.id === l.subjectId)).map(l => ({ ...l, nx })); };
    const tipSeen = k => { try { return !!(JSON.parse(localStorage.getItem('smartattend.tips') || '{}')[k]); } catch (_) { return false; } };
    const tipHtml = (k, txt, force) => tipSeen(k) && !force ? '' : `<div class="sa-tip" role="note"><span class="sa-tip-arr" aria-hidden="true"></span>${txt}<button type="button" class="sa-tip-ok" data-act="tipOk" data-v="${k}">Got it</button></div>`;
    const gridCard = (l, showTip) => {
      const tpl = !l.extra && l.slotId && state.slots.some(s => s.id === l.slotId);
      if (tpl) return slotCard(state.slots.find(s => s.id === l.slotId));
      const s = subj(l.subjectId);
      return `<div class="sa-slot"><div class="t">${t12(l.start)}<small>to ${t12(l.end)}</small></div><div><div class="sa-row-title">${esc(s ? s.name : '')}</div><div class="sa-row-sub">${[l.room, (s && s.faculty)].filter(Boolean).map(esc).join(' \u00b7 ') || 'Not part of the weekly timetable'}</div>
        <div class="sa-slot-actions">${state.useWeekly ? `<button type="button" class="sa-chip" data-act="tipShow" data-k="${esc(l.key || l.start + l.subjectId)}" aria-label="What is an extra lecture?">Extra</button>` : ''}<button class="sa-btn sm ghost" data-act="sheet" data-t="day" data-d="${l.nx}" aria-label="Edit this day">${ic('edit', 18)}</button></div>${state.useWeekly && ((showTip && !tipSeen('oneoff')) || ui.tipOpen === (l.key || l.start + l.subjectId)) ? tipHtml('oneoff', 'Extra means one date only. It does not repeat, and your weekly timetable stays the same.', true) : ''}</div></div>`;
    };
    const head = `<div class="sa-h" style="gap:var(--s2)"><h2 style="font-size:28px">Timetable</h2><div class="sa-tt-acts"><button class="sa-btn sm primary" data-act="sheet" data-t="day" data-d="${tomorrow()}">Plan a day</button></div></div>
      <label class="sa-card sa-photo-card"><span class="ico">${ic('image', 28)}</span><span><b>Add timetable photo</b><span class="small muted">Lectures are read from it. You check them before saving</span></span><input class="sa-file" type="file" accept="image/*" data-in="timetablePhoto"></label>`;
    if (!state.useWeekly) return `<div class="sa-view">${head}${dayPlansSection(true)}</div>`;
    return `<div class="sa-view">${head}
      <div class="sa-wrapchips" style="margin-bottom:var(--s4)"><button class="sa-btn sm" data-act="sheet" data-t="slot">${ic('plus', 18)}Add repeating lecture</button></div>${tipHtml('rep', 'Adds a lecture to your weekly timetable. It repeats every week from today.')}
      <div class="sa-hide-desktop" style="margin-bottom:var(--s4)">${seg('ttDay', DAYS.map((d, i) => [i, d]), ui.ttDay, 'current', 'full')}</div>
      <div class="sa-days">${DAYS.map((d, i) => `<div class="sa-daycol ${ui.ttDay === i ? 'sel' : ''}"><div class="sa-h"><h3>${DAYS_LONG[i]}</h3><span class="small muted">${active(i).length}</span></div>${active(i).length ? (() => { let shown = false; return active(i).map(l => { const oo = !(!l.extra && l.slotId && state.slots.some(s => s.id === l.slotId)); const t = oo && !shown && ui.ttDay === i; if (t) shown = true; return gridCard(l, t); }).join(''); })() : '<p class="small faint" style="padding:var(--s3) 0">Free day</p>'}</div>`).join('')}</div>
      ${dayPlansSection()}</div>`;
  }

  /* tools */
  function calcBase() {
    const c = ui.calc;
    if (c.manual) return { a: +c.a || 0, c: +c.c || 0, subjectId: c.subj === 'all' ? null : c.subj };
    if (c.subj === 'all') { const t = overall(); return { a: t.attended, c: t.conducted, subjectId: null }; }
    const s = subj(c.subj); const t = s ? statsOf(s) : { attended: 0, conducted: 0 }; return { a: t.attended, c: t.conducted, subjectId: c.subj };
  }
  function calcOut() {
    const b = calcBase(); const c = ui.calc; const Tt = state.target / 100; const p = L.pct(b.a, b.c);
    const skip = L.safeToSkip(b.a, b.c, Tt), must = L.mustAttend(b.a, b.c, Tt);
    const ok = p === null || p >= state.target - 1e-9;
    const today = todayFn();
    const auto = state.semEnd ? L.remainingLectures(state, b.subjectId, today, state.semEnd) : null;
    const R = c.remain !== '' ? Math.max(0, parseInt(c.remain, 10) || 0) : (auto > 0 ? auto : null);
    const ach = R != null ? L.achievable(b.a, b.c, R, Tt) : null;
    const sim = L.simulate(b.a, b.c, Math.max(0, +c.p || 0), Math.max(0, +c.q || 0));
    const pr = n => [L.project(b.a, b.c, n, n), L.project(b.a, b.c, n, 0)];
    return `<div class="sa-stats four" style="margin-top:var(--s4)"><div class="sa-stat"><span class="micro">Current</span><b class="tab-num">${n1(p)}${p === null ? '' : '%'}</b><span class="small muted tab-num">${b.a} of ${b.c}</span></div>
      <div class="sa-stat ${ok && p !== null ? 'accentb' : ''}"><span class="micro">Safe to skip</span><b>${ok ? skip : 0}</b><span class="small">${ok ? (skip ? 'lectures in a row' : 'none right now') : 'below target'}</span></div>
      <div class="sa-stat ${!ok ? 'accentb' : ''}"><span class="micro">Must attend</span><b>${fmtInf(must)}</b><span class="small">${must ? 'in a row to reach ' + state.target + '%' : 'already there'}</span></div>
      <div class="sa-stat"><span class="micro">To recover</span><b>${ok ? 0 : fmtInf(must)}</b><span class="small">${ok ? 'nothing to recover' : 'consecutive classes'}</span></div></div>
      <div class="sa-section"><div class="sa-h"><h3>Next 5 and 10 lectures</h3></div><table class="sa-table"><thead><tr><th>Lectures</th><th>Attend all</th><th>Miss all</th></tr></thead><tbody>${[5, 10].map(n => { const [x, y] = pr(n); return `<tr><td>Next ${n}</td><td>${n1(x)}%</td><td>${n1(y)}%</td></tr>`; }).join('')}</tbody></table></div>
      <div class="sa-section"><div class="sa-h"><h3>Simulate</h3><span class="small muted">Next lectures</span></div><div class="sa-two"><div class="sa-field"><label for="sim-p">Present</label><input id="sim-p" class="sa-input" inputmode="numeric" type="number" min="0" data-in="calc.p" value="${esc(c.p)}"></div><div class="sa-field"><label for="sim-q">Absent</label><input id="sim-q" class="sa-input" inputmode="numeric" type="number" min="0" data-in="calc.q" value="${esc(c.q)}"></div></div><p id="sim-note" style="margin-top:var(--s3)">You would be at <b class="num" style="font-size:20px">${n1(sim)}%</b> ${sim !== null && sim >= state.target - 1e-9 ? '<span class="sa-chip ok">At or above target</span>' : '<span class="sa-chip bad">Below target</span>'}</p></div>
      <div class="sa-section"><div class="sa-h"><h3>Can you still reach ${state.target}% by semester end?</h3></div>
        <div class="sa-field"><label for="remain">Lectures left${auto > 0 ? ` (${auto} on your timetable)` : ''}</label><input id="remain" class="sa-input" type="number" min="0" inputmode="numeric" data-in="calc.remain" placeholder="${auto > 0 ? auto : 'Type how many lectures are left'}" value="${esc(c.remain)}"></div>
        <div id="ach-note">${R === 0 && ach ? `<p class="sa-note ${ach.ok ? 'ok' : 'bad'}" style="margin-top:var(--s3)">${ach.ok ? 'Yes. No lectures are left, and you are already at the target.' : `No. With no lectures left, you stay at ${n1(p)}%.`}</p>` : ach ? `<p class="sa-note ${ach.ok ? 'ok' : 'bad'}" style="margin-top:var(--s3)">${ach.ok ? `Yes. Attend at least <b>${ach.needAttend}</b> of the remaining ${ach.R}, which means you can skip up to <b>${ach.canSkip}</b>. Best possible: ${n1(ach.bestPct)}%.` : `No. Even if you attend all ${ach.R}, you get to ${n1(ach.bestPct)}%. You are ${ach.impossibleBy} lecture${ach.impossibleBy === 1 ? '' : 's'} short.`}</p>` : '<p class="small muted" style="margin-top:var(--s3)">Set a semester end date in Settings, or type how many lectures are left.</p>'}</div></div>`;
  }
  // His ask, 26 Dec: what is coming, not only where they stand today. Every figure is the app's own
  // attendance maths: safeToSkip and mustAttend for the count, the same tally for the percentage, and
  // only the lectures still going to happen for the runway. The date is an estimate from how they
  // have been marking lately, and the line says so.
  // His report, 26 Dec: a photo sat on "Reading the photo" for a minute and then ended on "No subjects
  // found". A read now always ends on something he can use, and it says what is happening while it runs.
  const PHOTO_SLOW = 8000, PHOTO_STOP = 45000;
  const PHOTO_NONE = 'That photo did not give any subjects. Paste the list below, or upload the CSV, and they go in the same way.';
  const PHOTO_STOPPED = 'Reading that photo took too long, so it stopped. Paste the list below, or upload the CSV.';
  const PHOTO_NOTABLE = 'The table in that photo could not be found, so these are the lines as read. Check them, or paste the list instead.';
  function readSubjectsPhoto(file, onSlow, onFail) {
    let stopped = false;
    const slow = setTimeout(() => { if (!stopped) onSlow(); }, PHOTO_SLOW);
    const stop = setTimeout(() => { if (!stopped) { stopped = true; onFail('timeout'); } }, PHOTO_STOP);
    const end = () => { clearTimeout(slow); clearTimeout(stop); };
    // the table reader first, then the plain line reader: a photo that is a list, or a sheet the
    // rules could not be found in, still comes back with something he can fix by hand
    return readSheet(file, null, L.SEM4_SUBJECTS)
      .then(r => (r && r.rows) || [])
      .catch(() => [])
      .then(rows => {
        if (stopped) { end(); return null; }
        if (rows.length) { end(); return { rows, table: true }; }
        return readText(file).then(text => L.parseSubjects(text)).catch(() => []).then(list => { end(); const kept = (list || []).filter(x => x && x.code && x.name && String(x.name).trim().length >= 3 && String(x.name).trim().length <= 60); return stopped ? null : { rows: kept, table: false }; });
      });
  }
  // A plain list with no rules still reads as lines. Junk from a table the grid reader missed does
  // not: that goes to the paste page, where he can fix it or upload a CSV.
  function photoRowsClean(list) {
    if (!Array.isArray(list) || list.length < 2) return false;
    const codes = new Set();
    for (const x of list) {
      if (!x || !x.code || !x.name) return false;
      const n = String(x.name).trim();
      if (n.length < 3 || n.length > 60 || !/[a-z]/.test(n)) return false;
      if (codes.has(x.code)) return false;
      codes.add(x.code);
    }
    return true;
  }
  function skipForecast() {
    const subs = subjects(); if (!subs.length) return '';
    const today = todayFn(); const Tg = T(); const end = state.semEnd;
    const any = subs.some(s => L.tally(L.subjectRecords(state, s.id)).conducted > 0);
    const rows = subs.map(s => {
      const recs = L.subjectRecords(state, s.id);
      const t = L.tally(recs); const p = L.pct(t.attended, t.conducted);
      const ahead = end ? L.upcomingLectures(state, s.id, today, end) : [];
      const left = ahead.length;
      const under = p !== null && p < state.target - 1e-9;
      const canSkip = L.safeToSkip(t.attended, t.conducted, Tg);
      const need = L.mustAttend(t.attended, t.conducted, Tg);
      const rate = L.recentRate(recs);
      let line;
      if (t.conducted === 0) line = 'No lectures marked yet';
      else if (under) line = `You need ${fmtInf(need)} in a row${end && left && need > left ? `, more than the ${left} left` : ''}`;
      else if (left && canSkip >= left) line = `Safe to skip all ${left} left`;
      else if (left) line = `Safe to skip ${Math.min(canSkip, left)} more`;
      else line = `Safe to skip ${fmtInf(canSkip)}`;
      let est = '';
      if (t.conducted > 0 && rate !== null) {
        if (under) est = `below ${state.target}% now`;
        else {
          const n = L.lecturesUntilBelow(t.attended, t.conducted, Tg, rate);
          if (n === null) est = `stays above ${state.target}% at this rate`;
          else if (end) est = n > left ? 'not before the semester ends' : `estimated below ${state.target}% around ${shortDate(ahead[n - 1].date)}`;
        }
      }
      const tone = p === null ? 'dash' : under ? 'bad' : 'ok';
      return `<div class="sa-row"><div class="sa-row-top"><div class="sa-row-title">${esc(pickName(s))}<div class="sa-row-sub">${esc([line, est].filter(Boolean).join(' \u00b7 '))}</div></div><span class="sa-chip ${tone}">${p === null ? '\u2013' : n1(p) + '%'}</span></div></div>`;
    }).join('');
    return `<div class="sa-section"><div class="sa-h"><h3>Skip forecast</h3></div>${any ? `<div class="sa-rows">${rows}</div>` : '<p class="muted">No lectures marked yet. Mark a few and this fills in.</p>'}</div>`;
  }
  function tAttendance() {
    const c = ui.calc;
    return `<div class="sa-card">${ui.calcFromUrl ? `<p class="sa-note" style="margin-bottom:var(--s4)">Numbers loaded from the calculator. Add your subjects anytime to track attendance daily.</p>` : ''}<div class="sa-form"><div class="sa-two"><div class="sa-field"><label for="cs">Subject</label><select id="cs" class="sa-input" data-in="calc.subj">${subjectOptions(c.subj, 'All subjects')}</select></div>
      <div class="sa-field"><label>Numbers</label>${seg('calManual', [[0, 'My data'], [1, 'Type']], c.manual ? 1 : 0)}</div></div>
      ${c.manual ? `<div class="sa-two"><div class="sa-field"><label for="ma">Attended</label><input id="ma" class="sa-input" type="number" min="0" inputmode="numeric" data-in="calc.a" value="${esc(c.a)}"></div><div class="sa-field"><label for="mc">Conducted</label><input id="mc" class="sa-input" type="number" min="0" inputmode="numeric" data-in="calc.c" value="${esc(c.c)}"></div></div>` : ''}
      <div class="sa-field"><label for="tg">Target attendance</label><div class="sa-big-input"><span class="sa-big num tgv">${state.target}<small>%</small></span></div>
        <div class="sa-slider" style="--p:${(state.target - 40) / 50}"><i></i><b></b><input id="tg" type="range" min="40" max="90" step="5" value="${state.target}" data-in="target" aria-label="Target attendance percent"></div></div>
      <div id="calc-out">${calcOut()}</div></div></div>${skipForecast()}`;
  }
  function tMarks() {
    const subs = subjects(); if (!subs.length) return empty('Add subjects first', 'Marks are worked out per subject.', '<button class="sa-btn primary" data-act="addMany">Add a subject</button>');
    const s = ui.marksSubj === 'all' ? null : subj(ui.marksSubj);
    const rule = ruleOf(s); const b = s ? statsOf(s) : overall(); const p = L.pct(b.attended, b.conducted);
    const mk = L.marksFor(rule, p); const nx = L.nextSlab(rule, p);
    const eff = n => [L.project(b.attended, b.conducted, n, n), L.project(b.attended, b.conducted, n, 0)].map(x => ({ p: x, m: L.marksFor(rule, x) }));
    return `<div class="sa-card"><div class="sa-form"><div class="sa-field"><label for="ms">Subject</label><select id="ms" class="sa-input" data-in="marksSubj">${subjectOptions(ui.marksSubj, 'All subjects (default rule)')}</select></div>
      <div class="sa-stats"><div class="sa-stat accentb"><span class="micro">Attendance marks</span><b>${mk.marks}<small style="font-size:16px"> / ${rule.max}</small></b><span class="small">${mk.eligible ? 'Eligible' : 'Below ' + rule.minElig + '% minimum'}</span></div>
        <div class="sa-stat"><span class="micro">Attendance</span><b>${n1(p)}${p === null ? '' : '%'}</b><span class="small muted tab-num">${b.attended} of ${b.conducted}</span></div></div>
      ${nx ? `<p class="sa-note">Next slab: <b>${nx.from}%</b> gives <b>${nx.marks}</b> marks. ${(() => { const need = L.classesForSlab(b.attended, b.conducted, nx.from); return need === Infinity ? 'Not reachable by attending alone.' : `Attend the next <b>${need}</b> lectures in a row to reach it.`; })()}</p>` : `<p class="sa-note ok">You are in the top slab.</p>`}
      <div><div class="sa-h"><h3>If your attendance goes like this</h3></div><table class="sa-table"><thead><tr><th>Next</th><th>Attend all</th><th>Miss all</th></tr></thead><tbody>${[5, 10].map(n => { const [x, y] = eff(n); return `<tr><td>${n} lectures</td><td>${n1(x.p)}% \u2192 <b>${x.m.marks}</b> marks</td><td>${n1(y.p)}% \u2192 <b>${y.m.marks}</b> marks</td></tr>`; }).join('')}</tbody></table></div>
      <div><div class="sa-h"><h3>Rule${s && s.rule ? ' for ' + esc(s.name) : ' (default)'}</h3><button class="sa-link" data-act="sheet" data-t="rule" data-sid="${s ? s.id : ''}">Edit rule</button></div><table class="sa-table"><thead><tr><th>From</th><th>Marks</th></tr></thead><tbody>${L.sortedSlabs(rule).map(x => `<tr><td>${x.from}% and above</td><td>${x.marks}</td></tr>`).join('')}</tbody></table><p class="small muted" style="margin-top:var(--s2)">Max ${rule.max} marks. Minimum ${rule.minElig}% to be eligible.${s && !s.rule ? ' This subject uses the default rule.' : ''}</p></div></div></div>`;
  }
  function gpaResults() {
    const cs = state.gpa.courses; const g = state.grades;
    if (!cs.length) return '';
    if (ui.gpaMode === 1) {
      const r = L.sgpaExpected(cs, g);
      return `<div class="sa-stats"><div class="sa-stat accentb"><span class="micro">Expected SGPA</span><b>${r.value === null ? '--' : r.value.toFixed(2)}</b><span class="small tab-num">${r.credits} credits</span></div><div class="sa-stat"><span class="micro">Grades</span><b style="font-size:20px">${r.rows.map(x => (x.total > 0 && x.percent !== null) ? x.grade : '').filter(Boolean).join(' ') || '\u2013'}</b></div></div>`;
    }
    const r = L.sgpaRange(cs, g);
    return `<div class="sa-stats"><div class="sa-stat"><span class="micro">Lowest SGPA</span><b>${r.low.value === null ? '--' : r.low.value.toFixed(2)}</b><span class="small muted">${r.low.rows.map(x => x.grade).join(' ')}</span></div><div class="sa-stat accentb"><span class="micro">Highest SGPA</span><b>${r.high.value === null ? '--' : r.high.value.toFixed(2)}</b><span class="small">${r.high.rows.map(x => x.grade).join(' ')}</span></div></div>`;
  }
  function gpaCourse(c) {
    const m1 = ui.gpaMode === 1; const g = state.grades;
    const num = (k, label) => `<div class="sa-field"><label>${label}</label><input class="sa-input" type="number" min="0" inputmode="decimal" data-in="course:${c.id}:${k}" value="${esc(c[k])}"></div>`;
    const split = (+c.maxInternal || 0) > 0 || (+c.maxExternal || 0) > 0;
    const whole = !split && ((+c.fullMarks || 0) > 0 || (+c.expMarks || 0) > 0);
    // A sheet can give the two halves of what was scored without saying what each half was out of.
    const gotSplit = whole && (((+c.expInternal || 0) + (+c.expExternal || 0)) > 0 || ((+c.minInternal || 0) + (+c.minExternal || 0) + (+c.maxExpInternal || 0) + (+c.maxExpExternal || 0)) > 0);
    const tot = L.courseTotal(c), mx = L.courseMax(c);
    let pv = ''; if (m1 && tot > 0 && mx > 0) { const gr = L.gradeFor(g, L.coursePercent(c, tot)); pv = `<span class="sa-chip">${tot} / ${mx} \u00b7 ${gr.label} \u00b7 ${gr.point}</span>`; }
    return `<div class="sa-row"><div class="sa-row-top"><div class="sa-field" style="flex:1;min-width:0"><label>Subject</label><input class="sa-input" data-in="course:${c.id}:name" value="${esc(c.name)}" placeholder="Subject name"></div><div class="sa-field" style="width:84px;flex:none"><label>Credits</label><input class="sa-input" type="number" min="0" step="0.5" inputmode="decimal" data-in="course:${c.id}:credits" value="${esc(c.credits)}"></div></div>
      <div class="sa-two">${m1 ? (whole ? (gotSplit ? num('expInternal', 'Internal') + num('expExternal', 'External') + num('fullMarks', 'Full marks') : num('expMarks', 'Marks') + num('fullMarks', 'Full marks')) : num('expInternal', 'Internal') + num('maxInternal', 'Internal out of') + num('expExternal', 'External') + num('maxExternal', 'External out of')) : (whole ? (gotSplit ? num('minInternal', 'Internal low') + num('maxExpInternal', 'Internal high') + num('minExternal', 'External low') + num('maxExpExternal', 'External high') + num('fullMarks', 'Full marks') : num('minMarks', 'Marks low') + num('maxExpMarks', 'Marks high') + num('fullMarks', 'Full marks')) : num('minInternal', 'Internal low') + num('maxExpInternal', 'Internal high') + num('minExternal', 'External low') + num('maxExpExternal', 'External high'))}</div>
      <div class="sa-state-note sa-course-foot"><span class="gpa-prev">${pv}</span><button type="button" class="sa-btn sm ghost sa-del" data-act="delCourse" data-id="${c.id}" aria-label="Delete ${esc(c.name) || 'subject'}" title="Delete subject">${ic('trash', 18)}</button></div></div>`;
  }
  function tGpa() {
    const cs = state.gpa.courses; const prev = state.gpa.prev; const cg = L.cgpa(prev);
    const cur = ui.gpaMode === 1 ? L.sgpaExpected(cs, state.grades) : null;
    const withCur = cur && cur.value !== null ? L.cgpa([...prev, { sgpa: cur.value, credits: cur.credits }]) : null;
    return `<div class="sa-card"><div class="sa-form">${seg('gpaMode', [[1, 'One score'], [2, 'Low and high']], ui.gpaMode)}
      <p class="small muted">${ui.gpaMode === 1 ? 'Enter the marks you expect. Grades come from your grading system in Settings.' : 'Enter a marks range to see your possible SGPA.'}</p>
      <div id="gpa-out">${gpaResults()}</div>
      <div class="sa-rows">${cs.map(gpaCourse).join('')}</div>
      <div class="sa-wrapchips"><button class="sa-btn sm" data-act="addCourse">${ic('plus', 18)}Add subject</button><button class="sa-btn sm primary" data-act="saveScenario">Save scenario</button></div></div></div>
      ${state.gpa.scenarios.length ? `<div class="sa-section"><div class="sa-h"><h2>Scenarios</h2></div><table class="sa-table"><thead><tr><th>Name</th><th>SGPA</th><th></th></tr></thead><tbody>${state.gpa.scenarios.map(sc => `<tr><td>${esc(sc.name)}</td><td>${sc.mode === 1 ? sc.v.toFixed(2) : sc.low.toFixed(2) + ' to ' + sc.high.toFixed(2)}</td><td><button class="sa-link" data-act="delScenario" data-id="${sc.id}">Remove</button></td></tr>`).join('')}</tbody></table></div>` : ''}
      <div class="sa-section"><div class="sa-h sa-h-prev"><h2>Semester records</h2><button class="sa-link" data-act="sheet" data-t="prev">Add semester</button></div>${prev.length ? `<table class="sa-table sa-prevtab"><thead><tr><th>Semester</th><th>SGPA</th><th>Credits</th><th></th></tr></thead><tbody>${prev.map(r => `<tr><td>${esc(r.name)}</td><td>${(+r.sgpa).toFixed(2)}</td><td>${r.credits}</td><td><button type="button" class="sa-btn sm ghost sa-del" data-act="delPrev" data-id="${r.id}" aria-label="Delete ${esc(r.name)}" title="Delete semester">${ic('trash', 18)}</button></td></tr>`).join('')}</tbody></table><div class="sa-stats" style="margin-top:var(--s4)"><div class="sa-stat accentb"><span class="micro">CGPA so far</span><b>${cg === null ? '--' : cg.toFixed(2)}</b></div>${withCur !== null ? `<div class="sa-stat"><span class="micro">With this semester</span><b>${withCur.toFixed(2)}</b></div>` : ''}</div>` : '<p class="muted">Add earlier semesters to see your CGPA.</p>'}</div>`;
  }
  function vTools() {
    const body = ui.tools === 'attendance' ? tAttendance() : ui.tools === 'marks' ? tMarks() : ui.tools === 'compare' ? tCompare() : tGpa();
    return `<div class="sa-view"><div class="sa-h"><h2 style="font-size:28px">Plan</h2></div><div style="margin-bottom:var(--s4)">${seg('tools', [['attendance', 'Attendance'], ['marks', 'Marks'], ['gpa', 'GPA'], ['compare', 'Compare']], ui.tools, 'current', 'full')}</div>${body}</div>`;
  }

  // The card, deliberately short: a heading, one line, the buttons, the build stamp. Anything more
  // is noise on a settings page. The only long text allowed is a failure, one line plus its code.
  function syncCard() {
    const g = sync.get();
    if (!g.configured) return '';
    const line = (t, cls) => `<p class="small muted${cls ? ' ' + cls : ''}" style="margin:6px 0 0">${t}</p>`;
    const codeLine = () => (g.code ? line('Code: ' + esc(g.code) + (g.message ? ' \u00b7 ' + esc(String(g.message).replace(/^Firebase:\s*/i, '')) : '')) : '');
    const paused = () => SYNC_COPY[{ quota: 'pausedQuota', offline: 'pausedOffline', size: 'pausedSize', denied: 'pausedDenied', notenabled: 'pausedNotEnabled', return: 'pausedReturn', switched: 'pausedSwitched', deleted: 'pausedDeleted', deletedElsewhere: 'pausedDeletedElsewhere' }[g.reason] || 'pausedOther'];
    let body;
    if (!g.user) {
      const why = g.status === 'signing'
        ? line(SYNC_COPY.signing)
        : (g.reason === 'silent' || g.reason === 'noresult' || g.reason === 'cancelled')
        ? line(SYNC_COPY[g.reason])
        : (g.status === 'paused' && g.reason)
        ? `${line(paused())}${codeLine()}`
        : '';
      const widget = g.gis === 'noid'
        ? line(SYNC_COPY.gisNoId)
        : g.gis === 'failed'
        ? `${line(SYNC_COPY.gisFailed)}${codeLine()}`
        : `<div class="sa-gis" data-gis="1" style="margin-top:var(--s3);min-height:44px"></div>`;
      body = `${line('Sign in to use your records on another phone.')}${why}${widget}`;
    } else if (g.status === 'paused') {
      body = `${line(paused())}${codeLine()}
        <div class="sa-syncrow"><button type="button" class="sa-btn" data-act="syncNow">Try again</button><button type="button" class="sa-signout" data-act="syncSignOut">Sign out</button></div>`;
    } else {
      const when = g.lastSyncAt ? new Date(g.lastSyncAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
      // His call, 26 Dec: the signed-in address is masked in session replay, so a recording never
      // carries a student's email. Only this line is masked; the buttons beside it stay capturable.
      body = `${line(esc(g.user.email || '') + (when ? ' \u00b7 last synced ' + when : ''), 'ph-mask')}
        <div class="sa-syncrow"><button type="button" class="sa-btn" data-act="syncNow">Sync now</button><button type="button" class="sa-signout" data-act="syncSignOut">Sign out</button></div>`;
    }
    return `<div class="sa-card" style="margin-top:var(--s4)"><b>${SYNC_COPY.title}</b>${body}<p class="small muted" style="margin:10px 0 0">Build ${esc(buildLabel)}</p></div>`;
  }
  /* ---------- Compare: one friend, one snapshot, no server ---------- */
  // The friend's numbers travel inside the link they send. Nothing is uploaded and nothing is
  // polled, so a comparison is a dated snapshot: the screen always says when it was shared.
  function cmpOwn() {
    const recs = Object.values(state.records || {});
    const all = L.tally(recs);
    const s = {};
    for (const sub of subjects()) {
      if (!sub.code) continue;
      const t = L.tally(recs.filter(r => r.subjectId === sub.id));
      if (t.conducted) s[String(sub.code).toUpperCase()] = [t.attended, t.conducted];
    }
    return { o: L.pct(all.attended, all.conducted), s, st: CMP.bestStreak(recs), any: all.conducted > 0 };
  }
  const cmpName = () => (ui.cmpName || '').trim();
  // A browser with no share sheet gets no Send at all: a button that only prints the link is worse than none.
  const canShare = () => typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const cmpLink = () => CMP.linkFor(CMP.buildPayload(state, cmpName(), L.ymd(new Date())), siteLink() || location.href.split('#')[0]);
  // Sending mine is remembered, so the screen can say who it is waiting for instead of starting over.
  function markSent() {
    if (CMP.peers().some(p => p.dir === 'out')) return;
    const own = cmpOwn();
    CMP.putPeer({ id: 'out', name: cmpName() || 'Your friend', dir: 'out', at: Date.now(), d: L.ymd(new Date()), o: own.o === null ? 0 : Math.round(own.o * 10) / 10, st: own.st, s: own.s });
  }
  function tCompare() {
    const wrap = html => `<div class="ph-no-capture ph-mask" style="padding-bottom:110px">${html}</div>`;
    const own = cmpOwn();
    const list = CMP.peers();
    const peer = list.find(x => x.dir === 'in') || list[0] || null;
    const iosBrowser = /iphone|ipad|ipod/i.test(navigator.userAgent) && navigator.standalone === undefined;
    // His own best streak, as a badge on the identity line, so the hero's figure stays the only
    // number in the card. The count is lectures in a row, never days, so the word is classes.
    const streakChip = () => {
      const n = own.st || 0;
      const label = n ? `${n > 999 ? '999+' : n} ${n === 1 ? 'class' : 'classes'} in a row` : '\u2014';
      return `<span class="sa-chip sa-cmp-streak">${ic('flame', 15)}${label}</span>`;
    };
    const hero = (ghost) => `<section class="sa-card sa-cmp-hero ph-no-capture ph-mask">
      ${ghost === undefined || ghost === null ? `<div class="sa-cmp-id"><span class="sa-cmp-you">You</span>${streakChip()}</div>` : ''}
      <div class="sa-cmp-big">${own.o === null ? '—' : L.fmtPct(own.o)}<span>%</span></div>
      <div class="sa-cmp-cap">your attendance</div>
      ${wave(own.o, '', true)}
      ${ghost === undefined || ghost === null ? '' : `<p class="small muted" style="margin-top:8px">${esc(peer.name)} is at ${L.fmtPct(ghost)}%${peer.st !== null && peer.st !== undefined ? ` \u00b7 best streak: yours ${own.st} ${own.st === 1 ? 'class' : 'classes'}, theirs ${peer.st} ${peer.st === 1 ? 'class' : 'classes'}` : ''}.</p>`}</section>`;

    if (ui.cmpPending) {
      const p = ui.cmpPending;
      return wrap(`${hero(null)}
        <section class="sa-card ph-no-capture ph-mask" style="margin-top:16px" aria-label="Compare request">
          <b>${esc(p.name)} wants to compare.</b>
          <p class="small muted" style="margin:8px 0 0">You will see their overall percentage, their subject percentages${p.st ? ' and their best streak' : ''}. They will not see yours unless you send yours back.</p>
          ${iosBrowser ? '<p class="small muted" style="margin:8px 0 0">On iPhone, open SmartAttend from your home screen, tap Compare and paste this link there.</p>' : ''}
          <div class="sa-wrapchips" style="margin-top:12px"><button class="sa-btn primary" data-act="cmpAccept">Compare</button><button class="sa-btn ghost" data-act="cmpDismiss">Not now</button></div>
        </section>`);
    }
    const invite = `<section class="sa-card ph-no-capture ph-mask" style="margin-top:16px">
      <div class="sa-field"><label for="cmp-in">Their link or code</label><input id="cmp-in" class="sa-input" data-in="cmpText" value="${esc(ui.cmpText)}" placeholder="Paste the link they sent" autocomplete="off" spellcheck="false"></div>
      <button class="sa-btn primary block" data-act="cmpParse" style="margin-top:8px">Compare</button>
      ${ui.cmpMsg ? `<p class="small muted" role="status" style="margin:8px 0 0">${esc(ui.cmpMsg)}</p>` : ''}
      <hr style="border:0;border-top:1px solid var(--line);margin:16px 0">
      <div class="sa-field"><label for="cmp-name">Your name, for them</label><input id="cmp-name" class="sa-input" data-in="cmpName" value="${esc(ui.cmpName)}" placeholder="Optional" maxlength="24" autocomplete="off"></div>
      <div class="sa-wrapchips" style="margin-top:8px">${canShare() ? `<button class="sa-btn" data-act="cmpShare">${ic('share', 18)}Send mine</button>` : ''}<button class="sa-btn" data-act="cmpQr">${ic('qr', 18)}Show QR</button></div>
      <p class="small muted" style="margin:8px 0 0">Anyone you send this link or QR to can read the numbers in it.</p>
      ${ui.cmpQr ? `<div class="sa-qr-wrap" style="margin-top:12px">${qrSvg(cmpLink())}</div><p class="small muted">They scan this, or you paste the same link into a chat.</p>` : ''}
    </section>`;

    if (!peer) return wrap(`${hero(null)}${invite}`);

    if (peer.dir === 'out') return wrap(`${hero(null)}
      <section class="sa-card ph-no-capture ph-mask" style="margin-top:16px"><div class="sa-row-top"><div class="sa-row-title">Waiting for ${esc(peer.name)}<div class="sa-row-sub">Sent ${shortDate(new Date(peer.at).toISOString().slice(0, 10))}</div></div><span class="sa-chip dash">Waiting</span></div>
      <p class="small muted" style="margin:8px 0 0">Their line appears when they send theirs back.</p>
      <div class="sa-wrapchips" style="margin-top:12px">${canShare() ? `<button class="sa-btn" data-act="cmpShare">${ic('share', 18)}Share again</button>` : ''}<button class="sa-btn" data-act="cmpQr">${ic('qr', 18)}Show QR</button></div></section>
      ${invite}`);

    // One convention, the same in every row: the second column is always yours, the third is
    // always theirs, the fourth is the gap between them, and an up arrow always means you are
    // ahead. The legend above the list says so, because a student should not have to work it out.
    const rows = [];
    const ownCodes = Object.keys(own.s);
    const theirCodes = Object.keys(peer.s || {});
    const missing = theirCodes.filter(c => !ownCodes.includes(c)).length;
    const gap = (diff, unit) => `<div class="sa-delta ${diff === null ? 'none' : diff > 0 ? 'up' : diff < 0 ? 'down' : 'even'}">${diff === null ? '\u2013' : diff === 0 ? '\u00b7' : (diff > 0 ? '\u2191' : '\u2193') + (unit ? Math.abs(diff).toFixed(1) : Math.abs(diff))}</div>`;
    const head = `<div class="sa-fhead" aria-hidden="true"><span></span><span>You</span><span>Them</span><span>Gap</span></div>`;
    if (peer.st !== null && peer.st !== undefined) {
      // A streak here counts lectures in a row, not days, so the row says so and the numbers stay
      // bare: the share cards call the same count "classes in a row".
      rows.push(`<div class="sa-frow"><div class="sa-row-top"><div class="sa-name"><span class="sa-nm">Best streak</span><span class="sa-nc">classes in a row</span></div><div class="sa-you">${own.st}</div><div class="sa-them">${peer.st}</div>${gap(own.st - peer.st, false)}</div></div>`);
    }
    for (const sub of subjects().slice().sort((a, b) => String(a.code).localeCompare(String(b.code)))) {
      const code = String(sub.code || '').toUpperCase();
      if (!own.s[code]) continue;
      const [a, c] = own.s[code];
      const p = L.pct(a, c);
      const t = peer.s[code];
      const theirs = t ? L.pct(t[0], t[1]) : null;
      rows.push(`<div class="sa-frow"><div class="sa-row-top">
        <div class="sa-name"><span class="sa-nm">${esc(sub.shortName || sub.name)}</span><span class="sa-nc">${a}/${c}</span></div>
        <div class="sa-you">${L.fmtPct(p)}%</div>
        <div class="sa-them">${theirs === null ? '\u2013' : L.fmtPct(theirs) + '%'}</div>
        ${gap(theirs === null ? null : p - theirs, true)}</div>
        ${wave(p, 'sm', true)}</div>`);
    }
    return wrap(`${hero(peer.o)}
      <p class="small muted" style="margin:8px 0 0">${esc(peer.name)} \u00b7 shared ${peer.d ? shortDate(peer.d) : 'unknown date'} \u00b7 snapshot, not live${missing ? ` \u00b7 ${missing} subject${missing === 1 ? '' : 's'} not in your list` : ''}</p>
      <section class="sa-card ph-no-capture ph-mask" style="margin-top:16px">${head}${rows.join('')}</section>
      <div class="sa-wrapchips" style="margin-top:12px">${canShare() ? `<button class="sa-btn primary" data-act="cmpShare">Send mine back</button>` : ''}<button class="sa-btn" data-act="cmpCopy">Copy my link</button></div>
      <p class="small muted" style="margin-top:8px">A comparison is a snapshot. When either of you marks more lectures, send the link again.</p>
      ${invite}`);
  }

  // His call, 24 Dec: a report is a card you pick, not a set of switches. Two cards, one page and
  // three pages. The file is made by the browser's own print-to-PDF from the page in
  // print-report.html, so nothing new is downloaded and nothing new has to be cached.
  const REPORTS = [
    { k: 'summary', title: 'Summary only', pages: 1, tone: 'teal', inside: ['Overall attendance and the target', 'Every subject with its bar', 'Lectures by month'] },
    { k: 'teacher', title: 'For a teacher', pages: 3, tone: 'ink', inside: ['Summary and every subject', 'Attendance marks by subject', 'Lectures by month'] },
  ];
  function vReport() {
    const t = L.tally(Object.values(state.records || {}));
    const p = L.pct(t.attended, t.conducted);
    const pr = REPORTS.find(x => x.k === ui.repCard) || REPORTS[1];
    const back = `<button class="sa-link" data-act="reportBack">Settings</button>`;
    if (!t.conducted) return `<div class="sa-view" style="padding-bottom:120px"><div class="sa-h"><h2 style="font-size:28px">Report</h2></div>${back}
      <div class="sa-stack" style="margin-top:16px">${REPORTS.map(x => `<div class="sa-preset off"><div class="sa-row-top"><div class="sa-row-title">${x.title}<div class="sa-row-sub">${x.pages} page${x.pages > 1 ? 's' : ''}</div></div><span class="sa-chip dash">Locked</span></div></div>`).join('')}</div>
      <p class="sa-note" style="margin-top:16px">None of these can be made yet. Every card needs at least one marked lecture, and you have none.</p>
      <div style="margin-top:16px"><button class="sa-btn primary block" data-act="tab" data-v="today">Mark a lecture</button></div></div>`;
    if (ui.repState === 'ready') return `<div class="sa-view" style="padding-bottom:120px"><div class="sa-h"><h2 style="font-size:28px">Report ready</h2></div>${back}
      <p class="small muted" style="margin-top:8px">${pr.title} \u00b7 ${pr.pages} page${pr.pages > 1 ? 's' : ''}.</p>
      <section class="sa-card" style="margin-top:16px"><div class="sa-filetile"><span class="ico">${ic('note', 22)}</span><div><b style="display:block;overflow-wrap:break-word;font-size:14px">SmartAttend-${pr.k}.pdf</b><span class="small muted">${pr.pages} page${pr.pages > 1 ? 's' : ''} \u00b7 A4</span></div></div>
        <div class="sa-wrapchips" style="margin-top:16px"><button class="sa-btn primary" data-act="reportPrint">${ic('share', 18)}Print again</button></div>
        <p class="small muted" style="margin-top:8px">The browser's print sheet makes the file: choose Save as PDF. Android puts it in Downloads. On iPhone, Share then Save to Files.</p></section>
      <section class="sa-section" style="margin-top:16px"><div class="sa-h"><h2>What went in</h2></div>
        <div class="sa-rows">${pr.inside.map(x => `<div class="sa-row"><div class="sa-row-top"><div class="sa-row-title">${x}</div><span class="sa-chip ok">In</span></div></div>`).join('')}</div></section>
      <button class="sa-link" style="margin-top:16px" data-act="reportBack">Make another</button></div>`;
    return `<div class="sa-view" style="padding-bottom:120px"><div class="sa-h"><h2 style="font-size:28px">Report</h2></div>${back}
      <p class="small muted" style="margin-top:8px">Pick a card. Each one is a finished report, not a set of switches.</p>
      <div class="sa-stack" style="margin-top:16px">${REPORTS.map(x => `<button class="sa-preset${x.k === ui.repCard ? ' sel' : ''} ${x.tone}" data-act="reportPick" data-v="${x.k}" aria-pressed="${x.k === ui.repCard}">
        <div class="sa-row-top"><div class="sa-row-title">${x.title}<div class="sa-row-sub">${x.pages} page${x.pages > 1 ? 's' : ''} \u00b7 A4</div></div>${x.k === ui.repCard ? '<span class="sa-chip ok">Chosen</span>' : '<span class="sa-chip dash">Pick</span>'}</div>
        ${x.k === ui.repCard ? `<ul class="sa-preset-list">${x.inside.map(i => `<li>${i}</li>`).join('')}</ul>` : ''}
      </button>`).join('')}</div>
      <div style="margin-top:16px"><button class="sa-btn primary block" data-act="reportPrint">Make this report</button></div>
      <p class="small muted" style="margin-top:8px">${p === null ? 'No lectures marked yet.' : L.fmtPct(p) + '% overall this semester.'} The card decides what is printed, nothing else.</p></div>`;
  }

  function vSettings() {
    const sampleSettings = `<section class="sa-card" aria-label="Attendance data" style="margin:16px 0"><div class="sa-form"><div><h3 style="margin-bottom:6px">Attendance data</h3><p class="small muted">Showing ${sampleMode ? 'sample data' : 'your real data'}. Switching keeps both sets of records.</p></div>${seg('sampleSelect', [['real','Real data'],['sample','Sample data']], sampleMode ? 'sample' : 'real', 'pressed', 'full')}${!sampleMode && !readSampleState() ? '<button type="button" class="sa-btn primary" data-act="sampleLoad">Load sample data</button>' : ''}${sampleMode ? '<button type="button" class="sa-btn" data-act="sampleClear">Clear sample data</button>' : ''}</div></section>`;
    const sec = (key, title, hint, inner) => `<details class="sa-collapse" ${ui.sec[key] ? 'open' : ''}><summary data-act="sec" data-v="${key}"><span class="sa-collapse-t"><b>${title}</b><span class="small muted">${hint}</span></span><span class="sa-collapse-chev">${ic('chevR', 18)}</span></summary><div class="sa-collapse-body">${inner}</div></details>`;
    // The storage note: a small i at the end of the card's own subtitle line, with the note under it.
    const storeNote = () => `<span class="sa-hintinfo"><span class="sa-infoo-i" data-act="infoStore" role="button" tabindex="0" aria-label="About storage protection" aria-expanded="${!!ui.infoStore}">i</span>${ui.infoStore ? `<p class="sa-infoo-pop" role="note">Storage: not protected. This browser can clear your records to free space. Download a backup and keep it somewhere safe.</p>` : ''}</span>`;
    return `<div class="sa-view"><div class="sa-h"><h2 style="font-size:28px">Settings</h2></div>
      ${installCard()}<div style="height:24px"></div>
      <div class="sa-card sa-form"><div><b>Appearance</b><p class="small muted">Warm paper for daylight, night for dark rooms.</p></div>${seg('themeSet', [['paper','Light'],['night','Dark']], theme() === 'night' ? 'night' : 'paper', 'pressed', 'full')}</div><div style="height:16px"></div>
      ${sampleMode || !subjects().length ? '' : `<div class="sa-card sa-toggle-card"><div class="sa-toggle-txt"><b>How to use SmartAttend</b><span class="small muted">A short guide on your own screen.</span></div><button type="button" class="sa-btn sm" data-act="tourReplay">Show guide</button></div><div style="height:16px"></div>`}
      <div class="sa-card sa-toggle-card"><div class="sa-toggle-txt"><b>Use weekly timetable</b><span class="small muted">${state.useWeekly ? 'On. Every day fills from your weekly timetable. A day you plan yourself still wins.' : 'Off. Days stay empty until you plan them.'}</span></div><button type="button" class="sa-switch" role="switch" aria-checked="${!!state.useWeekly}" aria-label="Use weekly timetable" data-act="tglWeekly"><i></i></button></div><div style="height:16px"></div>
      <div class="sa-card sa-toggle-card"><div class="sa-toggle-txt"><b>Attendance reminders</b><span class="small muted">${notifOn() ? 'On. If a subject is below ' + state.target + '%, you hear about it on day 1, day 3 and day 7 of being low, then it goes quiet until the number moves again. Android decides when the daily check runs, so it can land late or skip a day.' : 'Off. Turn on and SmartAttend tells you when a subject drops below ' + state.target + '%, on day 1, day 3 and day 7 of it being low, with the number of lectures that fix it.'}</span></div><button type="button" class="sa-switch" role="switch" aria-checked="${notifOn()}" aria-label="Attendance reminders" data-act="tglNotify"><i></i></button></div><div style="height:16px"></div>
      <div class="sa-card"><div class="sa-toggle-txt"><b>SmartAttend AI</b><span class="small muted">The spark at the top opens it. Ask about your attendance, or mark a lecture by typing it, for example: mark Maths present today at 1pm. Your own records are answered on this phone with 0 API calls. A general question the local engine does not recognise is sent to a cloud endpoint.</span></div></div><div style="height:16px"></div>
      <div class="sa-card"><form class="sa-form" data-form="settings">
        <div class="sa-two">${field('Min attendance %', input('target', state.target, 'type="number" min="40" max="90" inputmode="numeric"'))}${field('Semester ends', `<div class="sa-datebox"><div class="sa-input sa-datetxt" aria-hidden="true">${dmy(state.semEnd) || 'dd/mm/yyyy'}</div>${input('semEnd', state.semEnd, 'type="date" data-in="dmy" aria-label="Semester ends"')}</div>`)}</div>
        ${field('Classes start at', input('dayStart', dayStart(), 'type="time"'))}
        ${field('Current semester', `<select class="sa-input" name="sem">${state.semesters.map(s => `<option value="${s.id}" ${s.id === state.sem ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>`)}
        ${field('Add a semester', input('newSem', '', `placeholder="${esc(nextSemName())}" autocomplete="off"`))}
        ${sec('grades', 'Grading system', 'Grade points and minimum marks', `<div><div class="sa-rows sa-grades"><div class="sa-three sa-thead" style="padding:0 0 var(--s2);border-bottom:1px solid var(--line-strong)"><span class="micro">Grade</span><span class="micro">Points</span><span class="micro">Min marks (%)</span></div>${state.grades.map((g, i) => `<div class="sa-three" style="padding:var(--s1) 0"><input class="sa-input" name="gl${i}" value="${esc(g.label)}" aria-label="Grade"><input class="sa-input" name="gp${i}" value="${g.point}" type="number" step="0.5" inputmode="decimal" aria-label="Grade points"><input class="sa-input" name="gm${i}" value="${g.min}" type="number" inputmode="decimal" aria-label="Minimum percent"></div>`).join('')}</div><p class="small muted" style="margin-top:var(--s2)">Grade, points, minimum percent of total marks.</p>`)}
        <button class="sa-btn primary block" type="submit">Save settings</button></form></div>
      ${sec('rule', 'Attendance to marks rule', 'Max ' + state.rule.max + ' marks \u00b7 minimum ' + state.rule.minElig + '%', `<p class="small muted" style="margin-bottom:var(--s3)">${state.rule.slabs.length} slabs. Individual subjects can override it in Plan.</p><button class="sa-btn sm" data-act="sheet" data-t="rule" data-sid="">${ic('edit', 18)}Edit rule</button>`)}
      ${sampleMode ? '<div class="sa-card"><b>Backup and restore</b><p class="small muted" style="margin:6px 0 0">Switch to Real data to back up, restore or export your own records.</p></div>' : sec('backup', 'Backup and restore', 'Download, export or restore your data' + (storageState() === 'refused' ? storeNote() : ''), `<div class="sa-form">
        ${storageState() === 'refused' ? '' : `<div class="sa-storeline"><p class="small muted">Your data lives only in this browser. Download a backup to move it or keep it safe. The backup file carries your timetable photos; the text version does not.</p></div>`}
        <div class="sa-wrapchips"><button class="sa-btn" data-act="exportJson">Download backup</button><button class="sa-btn" data-act="exportCsv">Export attendance CSV</button><button class="sa-btn ghost" data-act="showBackup">${ui.backupText ? 'Hide' : 'Show'} backup text</button></div>
        ${ui.backupText ? `<textarea class="sa-input" readonly aria-label="Backup text">${esc(JSON.stringify(state))}</textarea>` : ''}
        <div class="sa-field"><label for="restore-file">Restore from a backup file</label><input id="restore-file" class="sa-input" style="padding-top:var(--s3)" type="file" accept="application/json,.json" data-in="restoreFile"></div>
        <div class="sa-field"><label for="restore-text">Or paste backup text</label><textarea id="restore-text" class="sa-input" placeholder="Paste backup JSON here"></textarea></div>
        <button class="sa-btn" data-act="restoreText">Restore from pasted text</button></div>`)}
      ${sampleMode ? '' : `<div class="sa-card" style="margin:16px 0"><div class="sa-row"><div class="sa-row-title">Report<div class="sa-row-sub">Two cards, one tap each</div></div><div class="sa-presets-mini">${REPORTS.map(x => `<button type="button" class="${x.tone}" data-act="reportOpen" data-v="${x.k}"><b>${x.title}</b><span>${x.pages} page${x.pages > 1 ? 's' : ''}</span></button>`).join('')}</div></div></div>`}
      ${sampleMode ? '' : sec('data', 'Erase data', 'Erase everything on this device', `<div class="sa-wrapchips"><button class="sa-btn danger" data-act="wipe">${ui.confirm === 'wipe' ? 'Tap again to erase everything' : 'Erase all data'}</button></div>`)}${sampleSettings}${syncCard()}</div>`;
  }

  /* sheets */
  // His call, 20 Dec: the subject field opens a box under itself, the way the Share studio's
  // Subject row does, instead of sliding a sheet up over the page. Same rows, same tick, same
  // hairlines, same "Add as a new subject" row. It sits inside the day sheet's scroll area, so
  // it travels with the field when the sheet scrolls.
  // Keeps the open subject box fully inside the visible part of the sheet and the screen, even
  // after the sheet scrolls under it: whatever is left over becomes the box's own scroll area.
  function placePick(root) {
    const menu = root.querySelector('.sa-pickmenu'); if (!menu || !ui.pick) return;
    const dlg = menu.closest('dialog');
    const dr = dlg ? dlg.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
    const topLimit = Math.max(dr.top, 0) + 8;
    const botLimit = Math.min(dr.bottom, window.innerHeight) - 8;
    const box = menu.parentElement;
    const boxTop = box ? box.getBoundingClientRect().top : 0;
    let r = menu.getBoundingClientRect();
    const room = Math.max(80, botLimit - topLimit);
    if (r.height > room) { menu.style.maxHeight = Math.round(room) + 'px'; r = menu.getBoundingClientRect(); }
    if (r.bottom > botLimit) menu.style.top = Math.round(r.top - boxTop - (r.bottom - botLimit)) + 'px';
    r = menu.getBoundingClientRect();
    if (r.top < topLimit) menu.style.top = Math.round(r.top - boxTop + (topLimit - r.top)) + 'px';
  }
  function pickMenuHtml() {
    const p = ui.pick; if (!p || !p.entry) return '';
    const e = p.entry;
    // His reference (Naam Jap Counter, 20 Dec): a thin, plain check sitting left of the chosen
    // row's label, not a heavy glyph on the right.
    const check = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12.6l5 5 11-11.2"/></svg>';
    const row = (x) => `<button type="button" class="sa-pickrow" data-act="pickSubj" data-id="${x.id}" ${x.id === e.subjectId ? 'aria-current="true"' : ''}><span class="sa-picklead">${x.id === e.subjectId ? check : ''}</span><span class="sa-pickname">${esc(x.name)}</span></button>`;
    const addRow = e.code ? `<button type="button" class="sa-pickrow sa-picknew" data-act="pickNew"><span class="sa-picklead"></span><span class="sa-pickname">Add as a new subject</span><span class="sa-picktick">${ic('plus', 18)}</span></button>` : '';
    const pos = p.openUp ? `bottom:${Math.round(p.bottom)}px;top:auto` : `top:${Math.round(p.top)}px;bottom:auto`;
    return `<div class="sa-pickmenu" role="listbox" aria-label="Subject choices" style="${pos};left:${Math.round(p.left)}px;width:${Math.round(p.width)}px;max-height:${Math.round(p.maxH || 320)}px">${subjects().map(row).join('')}${addRow}</div>`;
  }
  function sheetHtml() {
    const sh = ui.sheet; if (!sh) return '';
    const close = '<button type="button" class="sa-btn ghost" data-act="closeSheet">Cancel</button>';
    if (sh.t === 'change' || sh.t === 'chgYes') {
      const l = find(sh.k);
      if (!l) return '';
      const from = subj(l.subjectId);
      const to = sh.id ? subj(sh.id) : null;
      const when = `${t12(l.start)}${l.end ? ' to ' + t12(l.end) : ''}`;
      if (sh.t === 'chgYes') return `<dialog class="sa-sheet sa-confirm" aria-label="Move the mark"><div class="grab"></div><h2>Move this mark?</h2>
        <p class="sa-confirm-msg">${l.status === 'present' ? 'Present' : l.status === 'absent' ? 'Absent' : l.status === 'cancelled' ? 'Cancelled' : 'Holiday'} stays marked, and will count for ${esc(pickName(to))} instead of ${esc(pickName(from))}. Both subjects' percentages change. The time stays ${esc(when)}.</p>
        <div class="sa-confirm-btns"><button type="button" class="sa-btn" data-act="chgBack" data-k="${esc(sh.k)}">Cancel</button><button type="button" class="sa-btn primary" data-act="chgDo" data-k="${esc(sh.k)}" data-id="${esc(sh.id)}">Move it</button></div></dialog>`;
      return `<dialog class="sa-sheet" aria-label="Change class"><div class="grab"></div><h2>Change class</h2>
        <p class="small muted" style="margin:0 0 var(--s2)">Only the subject changes. The date and the time stay as they are.</p>
        <p class="muted tab-num" style="margin:0 0 var(--s3)">${esc(shortDate(l.date))} \u00b7 ${esc(when)}</p>
        ${field('Subject', `<select id="chg-sub" class="sa-input">${subjectOptions(l.subjectId, '', true)}</select>`)}
        <div class="sa-pa"><button type="button" class="sa-btn ghost" data-act="closeSheet">Cancel</button><button type="button" class="sa-btn primary" data-act="chgGo" data-k="${esc(sh.k)}">Change class</button></div></dialog>`;
    }
    if (sh.t === 'time') {
      const l = find(sh.k);
      if (!l) return '';
      return `<dialog class="sa-sheet" aria-label="Change time"><div class="grab"></div><h2>Change time</h2>
        <p class="small muted" style="margin:0 0 var(--s2)">Change the subject, the time, or both. The date stays as it is.</p>
        <p class="muted tab-num" style="margin:0 0 var(--s3)">${esc(shortDate(l.date))}</p>
        <form class="sa-form" data-form="chgtime" data-id="${esc(sh.k)}">
          ${field('Subject', `<select id="chg-time-sub" class="sa-input" name="subjectId">${subjectOptions(l.subjectId, '', true)}</select>`)}
          <div class="sa-two">${field('Starts', input('start', l.start, 'type="time" required'))}${field('Ends', input('end', l.end || L.endFrom(l.start), 'type="time" required'))}</div>
          <div class="sa-pa"><button type="button" class="sa-btn ghost" data-act="closeSheet">Cancel</button><button class="sa-btn primary" type="submit">Save</button></div>
        </form></dialog>`;
    }
    if (sh.t === 'confirm') return `<dialog class="sa-sheet sa-confirm" aria-label="Confirm"><div class="grab"></div><h2>${esc(sh.title)}</h2><p class="sa-confirm-msg">${esc(sh.msg)}</p><div class="sa-confirm-btns"><button type="button" class="sa-btn" data-act="confirmNo">Cancel</button><button type="button" class="sa-btn ${sh.act === 'sampleLoad' ? 'primary' : 'dangerfill'}" data-act="confirmYes">${sh.act === 'sampleLoad' ? 'Load sample data' : sh.act === 'sampleClear' ? 'Clear sample data' : sh.act === 'restore' ? 'Replace' : 'Delete'}</button></div></dialog>`;
    let inner = '';
    if (sh.t === 'subject') { const s = sh.id ? subj(sh.id) : { name: '', code: '', faculty: '', credits: 3 };
      inner = `<h2>${sh.id ? 'Edit subject' : 'Add subject'}</h2><form class="sa-form" data-form="subject" data-id="${sh.id || ''}">${field('Name', input('name', s.name, 'required autocomplete="off"'))}${field('Short name (optional, filters only)', input('shortName', s.shortName === undefined ? (filterName(s) === s.name ? '' : filterName(s)) : s.shortName, 'autocomplete="off"'))}<div class="sa-two">${field('Code', input('code', s.code))}${field('Credits', input('credits', s.credits, 'type="number" min="0" step="0.5" inputmode="decimal"'))}</div>${field('Faculty (optional)', input('faculty', s.faculty))}${sh.id ? `<div class="sa-field"><label>Shortcuts from photos</label><p class="small muted" style="margin:0 0 var(--s2)">Codes written on your timetable that should land on this subject, like LAB-1 or LAB-5. Any number, or none.</p><div class="sa-wrapchips">${L.aliasesOf(s).map(a => `<button type="button" class="sa-chip" data-act="delAlias" data-id="${s.id}" data-v="${esc(a)}" aria-label="Remove shortcut ${esc(a)}">${esc(a)} \u00d7</button>`).join('') || '<span class="small muted">None yet.</span>'}</div>${input('newAlias', '', 'autocomplete="off" placeholder="Add a code, like LAB-3" aria-label="Add a shortcut code"')}</div>` : ''}${field('Semester', `<select class="sa-input" name="sem">${state.semesters.map(x => `<option value="${x.id}" ${x.id === (s.sem || state.sem) ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`)}<div class="sa-pa"><button class="sa-btn primary" type="submit">Save</button>${close}</div></form>`; }
    if (sh.t === 'slot') { const sl = sh.id ? state.slots.find(x => x.id === sh.id) : { subjectId: subjects()[0] && subjects()[0].id, dow: sh.dow ?? ui.ttDay, ...L.nextTimes([], L.DEFAULT_LEN, dayStart()), room: '', faculty: '' };
      inner = `<h2>${sh.id ? 'Edit lecture' : 'Add repeating lecture'}</h2><form class="sa-form" data-form="slot" data-id="${sh.id || ''}">${field('Subject', `<select class="sa-input" name="subjectId">${subjectOptions(sl.subjectId)}</select>`)}${field('Day', `<select class="sa-input" name="dow">${DAYS_LONG.map((d, i) => `<option value="${i}" ${sl.dow === i ? 'selected' : ''}>${d}</option>`).join('')}</select>`)}<div class="sa-two">${field('Starts', input('start', sl.start, 'type="time" required'))}${field('Ends', input('end', sl.end, 'type="time" required'))}</div><div class="sa-two">${field('Room (optional)', input('room', sl.room))}${field('Faculty (optional)', input('faculty', sl.faculty))}</div><p class="small muted">Applies from today. Earlier attendance stays as marked.</p><div class="sa-pa"><button class="sa-btn primary" type="submit">Save</button>${close}</div></form>`; }
    if (sh.t === 'dup') { const sl = state.slots.find(x => x.id === sh.id);
      inner = `<h2>Duplicate to other days</h2><form class="sa-form" data-form="dup" data-id="${sh.id}"><p class="muted">${esc(subjName(sl.subjectId))}, ${t12(sl.start)} to ${t12(sl.end)}</p><div class="sa-wrapchips">${DAYS.map((d, i) => `<label class="sa-check"><input type="checkbox" name="d${i}" ${i === sl.dow ? 'disabled' : ''}>${d}</label>`).join('')}</div><div class="sa-pa"><button class="sa-btn primary" type="submit">Duplicate</button>${close}</div></form>`; }
    if (sh.t === 'extra') { const first = sh.sid || (subjects()[0] || {}).id; const d = sh.d || todayFn();
      inner = `<h2>Add a lecture record</h2><form class="sa-form" data-form="extra">${field('Subject', `<select class="sa-input" name="subjectId">${subjectOptions(first)}</select>`)}${field('Date', `<div class="sa-datebox"><div class="sa-input sa-datetxt" aria-hidden="true">${dmy(d)}</div>${input('date', d, 'type="date" required data-in="dmy" aria-label="Date"')}</div>`)}<div class="sa-two">${field('Starts', input('start', dayStart(), 'type="time"'))}${field('Ends', input('end', L.nextTimes([], L.DEFAULT_LEN, dayStart()).end, 'type="time"'))}</div>${field('Status', `<select class="sa-input" name="status"><option value="present">Present</option><option value="absent">Absent</option><option value="cancelled">Cancelled</option><option value="holiday">Holiday</option></select>`)}<div class="sa-pa"><button class="sa-btn primary" type="submit">Add</button>${close}</div></form>`; }
    if (sh.t === 'holiday') { inner = `<h2>Mark a holiday</h2><form class="sa-form" data-form="holiday"><p class="muted">Every scheduled lecture on that date becomes a holiday and stops counting.</p>${field('Date', `<div class="sa-datebox"><div class="sa-input sa-datetxt" aria-hidden="true">${dmy(todayFn())}</div>${input('date', todayFn(), 'type="date" required data-in="dmy" aria-label="Date"')}</div>`)}<div class="sa-pa"><button class="sa-btn primary" type="submit">Mark holiday</button>${close}</div></form>`; }
    if (sh.t === 'rule') { const s = sh.sid ? subj(sh.sid) : null; const r = s ? ruleOf(s) : state.rule;
      inner = `<h2>${s ? 'Marks rule for ' + esc(s.name) : 'Attendance to marks rule'}</h2><form class="sa-form" data-form="rule" data-sid="${s ? s.id : ''}"><div class="sa-two">${field('Max marks', input('max', r.max, 'type="number" step="0.5" inputmode="decimal"'))}${field('Minimum %', input('minElig', r.minElig, 'type="number" inputmode="decimal"'))}</div><div class="sa-label">Slabs: from % and marks</div>${L.sortedSlabs(r).concat([{ from: '', marks: '' }, { from: '', marks: '' }]).map((x, i) => `<div class="sa-two">${input('from' + i, x.from, 'type="number" inputmode="decimal" placeholder="From %" aria-label="From percent"')}${input('marks' + i, x.marks, 'type="number" step="0.5" inputmode="decimal" placeholder="Marks" aria-label="Marks"')}</div>`).join('')}<p class="small muted">Leave a row empty to remove it.</p>${s ? `<label class="sa-check"><input type="checkbox" name="useDefault" ${!s.rule ? 'checked' : ''}>Use default rule</label>` : ''}<div class="sa-pa"><button class="sa-btn primary" type="submit">Save rule</button>${close}</div></form>`; }
    if (sh.t === 'prev') { inner = `<h2>Add a semester record</h2><form class="sa-form" data-form="prev">${field('Name', input('name', '', 'placeholder="Semester 1" required'))}<div class="sa-two">${field('SGPA', input('sgpa', '', 'type="number" step="0.01" inputmode="decimal" required'))}${field('Credits', input('credits', '', 'type="number" step="0.5" inputmode="decimal" required'))}</div><div class="sa-pa"><button class="sa-btn primary" type="submit">Add</button>${close}</div></form>`; }
    if (sh.t === 'photo') { loadPhoto(sh.d); inner = `<h2>Timetable photo, ${shortDate(sh.d)}</h2>${pcache[sh.d] ? `<img class="sa-photo" src="${pcache[sh.d]}" alt="Timetable photo for ${shortDate(sh.d)}">` : '<p class="muted">Photo not found on this device.</p>'}<div class="sa-pa"><button type="button" class="sa-btn primary" data-act="closeSheet">Done</button></div>`; }
    if (sh.t === 'day') { const d = sh.d; const had = !!(state.days[d] && state.days[d].slots); const pic = sh.photo === undefined ? pcache[d] : sh.photo; if (sh.photo === undefined && state.days[d] && state.days[d].photo) loadPhoto(d);
      const wd = DAYS_LONG[L.dow(d)];
      const photoBits = `${pic ? `<img class="sa-photo" src="${pic}" alt="Timetable photo to copy from">` : ''}
        <div class="sa-wrapchips"><label class="sa-btn sm teal">${ic('image', 18)}${pic ? 'Replace photo' : 'Add photo'}<input class="sa-file" type="file" accept="image/*" data-in="dayPhoto"></label>${pic ? `<button type="button" class="sa-btn sm ghost" data-act="ddPhotoDel">Remove photo</button>` : ''}</div>
        ${sh.ocr ? `<p class="small muted" role="status">${sh.ocr.state === 'reading' ? 'Reading the photo' + (sh.ocr.pct ? ' ' + sh.ocr.pct + '%' : '...') : esc(sh.ocr.msg)}</p>` : ''}`;
      const draftBits = `<div class="sa-drafts">${sh.draft.length ? sh.draft.map((e, i) => `<div class="sa-draft"><button type="button" class="sa-input sa-picksub${e.subjectId ? '' : ' sa-unset'}" data-act="ddPick" data-i="${i}" aria-haspopup="listbox" aria-expanded="${ui.pick && ui.pick.i === i ? 'true' : 'false'}" aria-label="Subject">${esc(e.subjectId ? subjName(e.subjectId) : 'Choose subject' + (e.code ? ' for ' + e.code : ''))}</button>${(() => { const need = sh.err === 'timeEmpty' && sh.errRow === i; const a = need && !e.start, b = need && !e.end; return `<input class="sa-input${a ? ' sa-need' : ''}" type="time" value="${e.start}" data-in="dd:${i}:start" aria-label="Starts"${a ? ' aria-invalid="true"' : ''}><input class="sa-input${b ? ' sa-need' : ''}" type="time" value="${e.end}" data-in="dd:${i}:end" aria-label="Ends"${b ? ' aria-invalid="true"' : ''}>`; })()}<button type="button" class="sa-icon-btn" data-act="ddDel" data-i="${i}" aria-label="Remove lecture">${ic('x', 16)}</button>${(() => { const m = entMark(sh.d, e); return `<div class="sa-pa2" role="group" aria-label="Attendance"><button type="button" data-act="ddMark" data-i="${i}" data-s="present" class="${m === 'present' ? 'onp' : ''}" aria-pressed="${m === 'present'}" aria-label="Present">P</button><button type="button" data-act="ddMark" data-i="${i}" data-s="absent" class="${m === 'absent' ? 'ona' : ''}" aria-pressed="${m === 'absent'}" aria-label="Absent">A</button></div>`; })()}</div>`).join('') : `<p class="small muted">${sh.photoOnly ? 'The lectures read from the photo show here.' : 'Tap a subject or copy another day.'}</p>`}${pickMenuHtml()}</div>`;
      const errBits = (() => { const u = sh.draft.filter(e => !e.subjectId).length; return sh.err === 'unset' && u ? `<p class="sa-note bad" role="alert" data-err="1">Pick a subject for ${u === 1 ? '1 lecture' : u + ' lectures'} to save. They are marked above.</p>` : sh.err === 'timeEmpty' ? '<p class="sa-note bad" role="alert" data-err="1">Add a start and end time first</p>' : sh.err === 'time' ? '<p class="sa-note bad" role="alert" data-err="1">Each lecture needs an end time after its start.</p>' : sh.err === 'dupe' && sh.errDupe ? `<p class="sa-note bad" role="alert" data-err="1">${esc(subjName(sh.errDupe.subjectId))}, ${t12(sh.errDupe.start)} to ${t12(sh.errDupe.end)}, is in this plan twice. Remove one of them.</p>` : ''; })();
      const saveBits = `<div class="sa-pa"><button class="sa-btn primary" type="submit">Save day</button>${close}</div>`;
      inner = sh.photoOnly ? `<h2>Timetable photo</h2><form class="sa-form" data-form="day"><p class="small muted">${shortDate(d)}</p>${photoBits}${draftBits}${errBits}${saveBits}</form>` : `<h2>Plan a day</h2><form class="sa-form" data-form="day">${field('Date', `<div class="sa-datebox"><div class="sa-input sa-datetxt" aria-hidden="true">${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}</div>${input('date', d, 'type="date" required data-in="dayDate" aria-label="Date"')}</div>`)}
        <p class="small muted">${had ? (state.useWeekly && d >= todayFn() ? 'This date has its own plan. Saving updates ' + wd + 's from this date.' : 'This date has its own plan. Saving replaces it.') : state.useWeekly ? (d >= todayFn() ? 'Weekly ' + wd + ' timetable applies now. Saving updates ' + wd + 's from this date.' : 'Weekly ' + wd + ' timetable applies now. Saving makes this date different.') : 'Nothing is planned for this date yet.'}</p><p class="sa-choose">Choose 1 of 3</p>
        <div class="sa-label"><span class="sa-step">Option 1</span> \u00b7 Timetable photo</div>
        ${photoBits}
        ${pic ? '' : `        <div class="sa-label"><span class="sa-step">Option 2</span> \u00b7 Lectures that day</div>
        <div class="sa-wrapchips"><button type="button" class="sa-btn sm" data-act="ddCopy" data-d="${L.addDays(d, -1)}">${ic('copy', 18)}Same as yesterday</button><button type="button" class="sa-btn sm" data-act="ddCopy" data-d="${L.addDays(d, -7)}">${ic('copy', 18)}Same as last ${wd}</button></div>
        <div class="sa-label"><span class="sa-step">Option 3</span> \u00b7 Tap subjects in order</div>
        <div class="sa-wrapchips">${subjects().map(x => `<button type="button" class="sa-btn sm" data-act="ddAdd" data-id="${x.id}">${esc(pickName(x))}</button>`).join('')}</div>`}
        ${draftBits}
        ${errBits}
        ${saveBits}${had ? `<button type="button" class="sa-link" data-act="ddReset">${state.useWeekly ? 'Go back to the weekly timetable for this date' : 'Remove the plan for this date'}</button>` : ''}</form>`; }
    if (sh.t === 'subjPhoto') {
      const list = sh.list || [];
      inner = `<h2>Subjects in that photo</h2><p class="small muted">Read on this phone. Photos can get letters wrong, so check the lines before adding.</p>
        <ul class="sa-found">${list.map(x => `<li><b>${esc(x.name)}</b><small>${[x.code, x.credits ? x.credits + ' credits' : '', marksShort(x)].filter(Boolean).map(esc).join(' \u00b7 ')}</small></li>`).join('')}</ul>
        ${sh.msg ? `<p class="small muted" role="status">${esc(sh.msg)}</p>` : ''}
        <div class="sa-pa"><button type="button" class="sa-btn primary" data-act="subjPhotoAdd">Add ${list.length} subject${list.length === 1 ? '' : 's'}</button>${close}</div>`;
    }
    return `<dialog class="sa-sheet" aria-label="Form" tabindex="-1"><div class="grab"></div>${inner}</dialog>`;
  }

  /* ---------- shell ---------- */
  const TABS = [['today', 'Today', 'today'], ['timetable', 'Timetable', 'clock'], ['subjects', 'Subjects', 'book'], ['calendar', 'Calendar', 'calendar'], ['tools', 'Plan', 'calc']];
  // The week, right above the tabs: tap a day to read it. Today is filled, the open day is outlined.
  function weekStrip() {
    const t = todayFn(); const first = L.addDays(t, -L.dow(t)); const open = ui.day || t;
    const subs = subjects();
    return `<div class="sa-week" role="group" aria-label="This week">${DAYS.map((d, i) => {
      const date = L.addDays(first, i);
      const recs = L.lecturesOn(state, date).filter(l => subs.some(x => x.id === l.subjectId));
      const held = recs.filter(l => l.status === 'present' || l.status === 'absent').length;
      const pres = recs.filter(l => l.status === 'present').length;
      const pct = held ? (pres / held) * 100 : null;
      const under = pct !== null && pct < state.target - 1e-9;
      return `<button type="button" class="sa-wk${date === t ? ' is-today' : ''}${under ? ' is-under' : ''}" data-act="dayPick" data-v="${date}"${date === open ? ' aria-current="date"' : ''} aria-label="${DAYS[L.dow(date)]} ${dmy(date)}${held ? `, ${pres} of ${held} present` : ', nothing held'}"><span>${d}</span><b>${held ? `${pres}/${held}` : '\u2013'}</b></button>`;
    }).join('')}</div>`;
  }
  function theme() { return state.theme === 'auto' ? (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'paper') : state.theme; }
  function view() { if (ui.addMany) return addPage('addManyClose', 'Back'); if (ui.tab === 'today' && ui.streak) return vStreak(); return { today: vToday, calendar: vCalendar, subjects: vSubjects, timetable: vTimetable, tools: vTools, settings: vSettings, report: vReport }[ui.tab](); }
  // Android paints the status bar and the navigation bar from theme-color, so both are kept on
  // the app's own canvas colour for the theme in use: Canvas in light, night canvas in dark.
  function paintChrome(th) {
    const night = th === 'night';
    document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.setAttribute('content', night ? '#121417' : '#F4EFE6'));
    const h = document.documentElement; if (h) h.style.backgroundColor = night ? '#121417' : '';
    if (document.body) document.body.style.backgroundColor = night ? '#121417' : '';
  }
  const PH_TAGS = [['nav button[data-act="tab"]', el => 'tab_' + el.dataset.v], ['button[data-act="sheet"][data-t="subject"]:not([data-id])', () => 'subject_add'], ['button[data-act="sheet"][data-t="extra"]', () => 'lecture_add'], ['button[data-act="sampleLoad"]', () => 'sample_load'], ['button[data-act="sampleClear"]', () => 'sample_clear'], ['form[data-form="settings"] button[type="submit"]', () => 'settings_save']];
  function tagAnalytics(host) { for (const [sel, name] of PH_TAGS) host.querySelectorAll(sel).forEach(el => { const n = name(el); if (n) el.setAttribute('data-ph-event', n); }); }
  // attendance_mark is the event the app is measured on, so it is sent where the mark is actually
  // written, carrying what was marked. The generic data-ph-event tag on the mark button is gone with
  // it, so the event still fires exactly once per tap and nothing else about it changed. A tap that
  // clears a mark sends nothing: his call, 31 Dec, no record was created by it.
  function phCapture(name, props) { try { if (window.posthog && typeof window.posthog.capture === 'function') window.posthog.capture(name, props); } catch (e) {} }
  function pctOf(subjectId) { const t = L.tally(L.subjectRecords(state, subjectId)); const p = L.pct(t.attended, t.conducted); return p === null ? null : Math.round(p * 10) / 10; }
  function markEvent(l, status) {
    const sub = state.subjects.find(x => x.id === l.subjectId) || {};
    phCapture('attendance_mark', { subject: sub.name || sub.shortName || '', subject_id: l.subjectId, status: status, lecture_date: l.date, lecture_start: l.start || '', percent_after: pctOf(l.subjectId) });
  }
  // The gate. His call, 25 Dec: the app opens on a sign-in page for anyone who is not signed in. The
  // first five opens can be skipped; from the sixth there is no skip. A phone that already holds a
  // session never sees it at all, so its opens are not counted: the counter only moves for a device
  // that is signed out, which is the only case the gate can change. The old strip on Today is gone;
  // the gate is the only place a signed-out phone is asked, and Settings still carries the card.
  const OPENS_KEY = 'smartattend.opens.v1';
  const FREE_OPENS = 5;
  let openCount = 0;
  try { openCount = Math.max(0, Number(localStorage.getItem(OPENS_KEY)) || 0); } catch (e) { openCount = 0; }
  let openCounted = false;
  function countOpen() {
    // One open is one launch. The reload the service worker can cause inside the same visit is the
    // same open, so the session flag stops it counting twice.
    if (openCounted) return openCount;
    openCounted = true;
    try { if (sessionStorage.getItem('sa.counted') === '1') return openCount; sessionStorage.setItem('sa.counted', '1'); } catch (e) {}
    try { openCount = Math.max(0, Number(localStorage.getItem(OPENS_KEY)) || 0) + 1; localStorage.setItem(OPENS_KEY, String(openCount)); } catch (e) { openCount += 1; }
    return openCount;
  }
  // False until the device has answered "is a session stored here?". The gate never goes up before
  // that answer, so a signed-in phone cannot see it for a frame while the answer is on its way.
  let deviceKnown = false;
  let startOpen = false;
  const gateConfigured = () => !!(syncAdapter && syncAdapter.isConfigured && syncAdapter.isConfigured());
  // A browser with nothing saved has no session either, so the gate can go up on the first paint.
  if (firstRun && gateConfigured()) { countOpen(); startOpen = true; }
  const gateForced = () => openCount > FREE_OPENS;
  // The device answered "no session": this open counts and the gate comes up. Called once per launch.
  function gateOnSignedOut() {
    if (deviceKnown) return;
    deviceKnown = true;
    countOpen();
    if (!startOpen) startOpen = true;
    render();
  }
  function gateOnSession() { deviceKnown = true; }
  function startScreen() {
    if (!startOpen) return '';
    const g = sync.get();
    // Signed in, or a session this device holds that the SDK has not confirmed yet: the gate closes
    // on the same state the Settings card reads, so a phone that is already signed in never sees it.
    if (g.user || g.provisional) { startOpen = false; try { sessionStorage.removeItem('sa.firstopen'); } catch (e) {} return ''; }
    const th = theme();
    const forced = gateForced();
    const widget = g.gis === 'noid'
      ? `<p class="small muted" style="margin:10px 0 0">${SYNC_COPY.gisNoId}</p>`
      : g.gis === 'failed'
      ? `<p class="small muted" style="margin:10px 0 0">${SYNC_COPY.gisFailed}</p>`
      : `<div class="sa-gis" data-gis="1"></div>`;
    // Forced, and sign-in cannot be offered at all (no client ID in this build, or Google's library
    // would not load): a page with no way past it would make the app unusable on a bad connection,
    // so it offers the way through instead of a dead end.
    const noWayIn = forced && (g.gis === 'noid' || g.gis === 'failed');
    return `<div class="sa-start" role="dialog" aria-modal="true" aria-label="Sign in to SmartAttend">
      <div class="sa-start-card">
        <img class="sa-start-mark" src="${MARK_SRC[th] || MARK_SRC.paper}" width="64" height="64" alt="" decoding="sync">
        <h1 class="sa-start-name">SmartAttend</h1>
        <p class="sa-start-line">${forced ? 'Sign in with Google to keep using SmartAttend. Your records stay on this phone, and a copy goes to your own account.' : 'Your attendance, your GPA, one place.'}</p>
        ${widget}
        ${forced ? '' : '<button type="button" class="sa-start-skip" data-act="startSkip">Skip for now</button><button type="button" class="sa-start-sample" data-act="startSample" data-ph-event="start_sample">Try with sample data</button>'}
        ${forced ? `<p class="sa-start-note">A free Google sign-in is needed now to keep using the app.</p>${noWayIn ? '<button type="button" class="sa-start-skip" data-act="startSkip">Continue without signing in</button>' : ''}` : ''}
      </div>
      <svg class="sa-start-wave" viewBox="0 0 390 44" preserveAspectRatio="none" aria-hidden="true"><path d="M0 26 Q 24 6 48 26 T 96 26 T 144 26 T 192 26 T 240 26 T 288 26 T 336 26 T 384 26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
      <div class="sa-start-tag">Free \u00b7 works offline</div>
    </div>`;
  }
  // Each tab's built view is kept, so a tab he has already opened comes back as the same DOM he
  // left: no rebuild, no recompute, no flash, and its own scroll position.
  const panes = {};
  // The header (brand, theme button, settings) and the sample note belong to the shell, not to a tab:
  // they are never detached, so the sun/moon icon keeps its own paint and its swap animation does not
  // restart every time a tab changes.
  const isChromeNode = n => n.nodeType === 1 && (n.classList.contains('sa-top') || n.getAttribute('role') === 'status');
  const paneNodes = m => [...m.childNodes].filter(n => !isChromeNode(n));
  // Tab-change motion, from the transitions.dev library (page-side-by-side, panel-reveal,
  // tabs-sliding). Only the incoming view animates: the outgoing one is already detached, so two
  // screens are never on the page at once. ?motion=a|b|c picks the variant.
  const MOTION = (typeof window !== 'undefined' && new URLSearchParams(location.search).get('motion')) || 'a';
  const motionClass = () => 'sa-enter-' + (['a', 'b', 'c'].includes(MOTION) ? MOTION : 'a');
  const playEnter = (nodes, tabIdx, fromIdx) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cls = motionClass();
    const dx = tabIdx >= fromIdx ? '8px' : '-8px';
    nodes.forEach(n => {
      if (n.nodeType !== 1) return;
      n.style.setProperty('--sa-dx', dx);
      n.classList.remove('sa-enter-a', 'sa-enter-b', 'sa-enter-c');
      void n.offsetWidth;
      n.classList.add(cls);
      const done = () => { n.classList.remove('sa-enter-a', 'sa-enter-b', 'sa-enter-c'); n.style.removeProperty('--sa-dx'); n.removeEventListener('animationend', done); };
      n.addEventListener('animationend', done);
      setTimeout(done, 420);
    });
  };
  const PANE_CACHE = false;
  // Every other tab is built ahead of the first tap, into detached nodes, so the first visit to a tab
  // is the same one-paint swap as every visit after it. Nothing is built at the moment he taps, and the
  // header with the sun/moon button is never part of it.
  let warmTimer = 0;
  const warmPanes = () => {
    if (!PANE_CACHE || !lastSig || ui.splash || startOpen || needsSetup() || ui.sheet || ui.addMany || ui.streak || ui.fab) return;
    const keep = ui.tab;
    try {
      for (const tab of ['today', 'timetable', 'subjects', 'calendar', 'tools']) {
        if (tab === keep || panes[tab]) continue;
        ui.tab = tab;
        const sig = sigFor(tab);
        const holder = document.createElement('div');
        holder.innerHTML = view();
        panes[tab] = { nodes: [...holder.childNodes], sig, scroll: 0 };
      }
    } catch (e) { /* a tab that cannot be built yet is simply built on its own tap */ }
    ui.tab = keep;
  };
  const sigFor = (tab) => [needsSetup() ? 'setup-' + ui.setup : '', tab, ui.streak ? 'streak' : '', ui.subj || '', theme(), ui.sheet ? [ui.sheet.t, ui.sheet.id || '', ui.sheet.d || '', ui.sheet.sid || ''].join('~') : '', opts.hosted ? 1 : 0, ui.splash ? 'splash' : '', startOpen ? 'start' : '', ui.addMany ? 'addmany' : '', sync.get().user ? 'in' : 'out', sync.get().provisional ? 'p' : ''].join('|');
  const fabFor = (tab) => (ui.streak || tab === 'settings' || tab === 'report' || (tab === 'tools' && ui.tools === 'compare') || needsSetup() || tourStep()) ? 0 : 1;
  // The view a tab already has, ready to be moved in without building it at the moment of the swap.
  const paneFor = (tab) => {
    if (!PANE_CACHE) return null;
    if (!lastSig || ui.splash || startOpen || needsSetup() || ui.sheet || ui.addMany || ui.streak) return null;
    if (tab === lastTab || !panes[tab] || panes[tab].sig !== sigFor(tab)) return null;
    if (fabFor(tab) !== fabFor(lastTab)) return null;
    return panes[tab];
  };
  function render() {
    // The screen the student is on, for error reports: a crash is only useful with the screen it
    // happened on, and the error handler lives in index.html where the app's state is out of reach.
    try { window.__saScreen = ui.sheet ? 'sheet:' + (ui.sheet.t || '') : (ui.addMany ? 'add' : (ui.streak ? 'streak' : (ui.tab || 'app'))); } catch (e) {}
    const keepScroll = window.scrollY; const th = theme(); paintChrome(th);
    const outgoing = root.querySelector('.sa-main') ? root.querySelector('.sa-main').innerHTML : '';
    const tabSwitched = !!lastTab && lastTab !== ui.tab;
    // A pure tab switch: swap in the view this tab already had instead of rebuilding the screen.
    if (PANE_CACHE && lastSig && !ui.splash && !startOpen && !needsSetup() && !ui.sheet && !ui.addMany && !ui.streak
        && ui.tab !== lastTab && panes[ui.tab] && panes[ui.tab].sig === sigFor(ui.tab)
        && fabFor(ui.tab) === fabFor(lastTab)) {
      const main = root.querySelector('.sa-main');
      if (main) {
        const nodes = panes[ui.tab].nodes || [];
        const y = panes[ui.tab].scroll || 0;
        if (panes[lastTab] && lastTab) panes[lastTab] = { nodes: paneNodes(main), sig: sigFor(lastTab), scroll: keepScroll };
        lastSig = sigFor(ui.tab); lastTab = ui.tab;
        root.querySelectorAll('nav button[data-act="tab"]').forEach(b => { if (b.dataset.v === ui.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
        paneNodes(main).forEach(n => main.removeChild(n));
        nodes.forEach(n => main.appendChild(n));
        placePills();
        window.scrollTo(0, y);
        return;
      }
    }
    const fab = ui.streak || ui.tab === 'settings' || ui.tab === 'report' || (ui.tab === 'tools' && ui.tools === 'compare') || needsSetup() || tourStep() ? '' : `<div class="sa-fab-wrap ${ui.fab ? 'open' : ''}"><div class="sa-fab-scrim" data-act="fab" aria-hidden="true"></div><div class="sa-fab-menu" ${ui.fab ? '' : 'inert'}><button data-act="addMany">${ic('book', 18)}Add subject</button><button data-act="sheet" data-t="extra" data-d="${todayFn()}">${ic('note', 18)}Add lecture record</button><button data-act="sheet" data-t="holiday">${ic('sun', 18)}Mark holiday</button></div><button class="sa-fab" data-act="fab" aria-expanded="${ui.fab}" aria-label="Add">${ic('plus', 26)}</button></div>`;
    const hasCoach = !!(tourStep() && ui.tab === 'today' && ui.day === todayFn() && !ui.sheet);
    const nextHtml = `<div class="sa ${opts.hosted ? 'hosted' : ''}${needsSetup() ? ' is-setup' : ''}" data-theme="${th}"><div class="sa-shell${hasCoach ? ' has-coach' : ''}">${needsSetup() ? '' : (ui.tab === 'today' ? weekStrip() : '') + `<nav class="sa-nav" data-pill="nav" aria-label="Main">${TABS.map(([k, l, i]) => `<button data-act="tab" data-v="${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${ic(i)}<span>${l}</span></button>`).join('')}<span class="pill"></span></nav>`}
      <main class="sa-main"><header class="sa-top${ui.tab === 'today' ? '' : ' sa-top-bare'}"><div class="sa-top-title">${ui.tab === 'today' ? `<h1>Today</h1><p class="sa-top-date">${DAYS[L.dow(todayFn())]} ${+todayFn().slice(8)} ${MONTHS_S[+todayFn().slice(5, 7) - 1]} ${todayFn().slice(0, 4)}</p>` : ''}</div><div class="sa-top-actions">${needsSetup() ? '' : `<button class="sa-icon-btn sa-ai-btn" data-act="aiOpen" aria-label="SmartAttend AI" title="SmartAttend AI">${ic('spark', 20)}</button>`}${needsSetup() ? '' : `<button class="sa-icon-btn" data-act="tab" data-v="settings" aria-label="Settings">${ic('cog', 20)}</button>`}</div></header>${sampleMode ? '<p class="sa-note" role="status"><strong>Sample data</strong> · Your own records are unchanged. Switch to Real data in Settings to return.</p>' : ''}${needsSetup() ? vSetup() : view()}${opts.hosted ? fab : ''}</main>${opts.hosted ? '' : fab}${coachHtml()}${sheetHtml()}${ui.splash ? `<div class="sa-splash">${MARK_SPLASH(th)}</div>` : ''}${startScreen()}</div></div>`;
    const sig = [needsSetup() ? 'setup-' + ui.setup : '', ui.tab, ui.streak ? 'streak' : '', ui.subj || '', th, ui.sheet ? [ui.sheet.t, ui.sheet.id || '', ui.sheet.d || '', ui.sheet.sid || ''].join('~') : '', opts.hosted ? 1 : 0, ui.splash ? 'splash' : '', startOpen ? 'start' : '', ui.addMany ? 'addmany' : '', sync.get().user ? 'in' : 'out', sync.get().provisional ? 'p' : ''].join('|');
    let morphed = false;
    if (root.firstElementChild && !ui.splash && sig === lastSig) {
      morphed = true;
      const tpl = document.createElement('template'); tpl.innerHTML = nextHtml; morphKids(root, tpl.content);
    } else root.innerHTML = nextHtml;
    // The in-place update walks children by position, so a screen that appears or disappears without a
    // change to the signature above can lose its node. Rebuild when the start screen should be showing.
    if (morphed && startOpen && !root.querySelector('.sa-start')) { root.innerHTML = nextHtml; morphed = false; }
    lastSig = sig;
    tagAnalytics(root);
    ui.splash = false;
    placePick(root);
    const spEl = root.querySelector('.sa-splash');
    if (spEl) { const dropSplash = () => { if (spEl.isConnected) spEl.remove(); }; spEl.addEventListener('animationend', dropSplash, { once: true }); setTimeout(dropSplash, 2400); }
    if (!morphed) root.style.setProperty('--wphase', ((document.timeline.currentTime / 1000) % 1.6).toFixed(3) + 's');
    window.scrollTo(0, ui.tab !== lastTab ? 0 : keepScroll); lastTab = ui.tab;
    placePills(); placeCoach(); if (ui.toast) paintToast();
    clearTimeout(warmTimer); warmTimer = setTimeout(warmPanes, 350);
    // Google's button is an iframe it owns, so it is mounted into the card after the HTML is in place.
    if (startOpen) sync.mountGoogleButton(root.querySelector('.sa-start [data-gis]'), th);
    else if (ui.tab === 'settings') sync.mountGoogleButton(root.querySelector('[data-gis]'), th);
    const dlg = root.querySelector('dialog.sa-sheet');
    document.documentElement.classList.toggle('sa-locked', !!dlg);
    if (dlg && !morphed) enableSheetDrag(dlg);
    if (dlg && !morphed) { try { dlg.showModal(); } catch (e) { dlg.setAttribute('open', ''); } dlg.addEventListener('cancel', ev => { ev.preventDefault(); if (ui.pick) { ui.pick = null; render(); return; } ui.sheet = null; render(); });
      dlg.addEventListener('click', ev => { if (ev.target === dlg) { ui.sheet = null; ui.pick = null; render(); return; } if (!ui.pick) return; if (ev.target.closest && (ev.target.closest('.sa-pickmenu') || ev.target.closest('[data-act=\"ddPick\"]'))) return; ui.pick = null; render(); });
      const f = dlg.querySelector('input:not([type=checkbox]),select'); if (f && matchMedia('(pointer:fine)').matches) f.focus(); }
    if (!ui.splash && !startOpen && !needsSetup()) {
      const main = root.querySelector('.sa-main');
      if (main) panes[ui.tab] = { nodes: paneNodes(main), sig: sigFor(ui.tab), scroll: window.scrollY };
    }
  }
  // Pull a bottom sheet down to close it (phones only). Starts from the top of the sheet; never fights with scrolling inside it.
  function enableSheetDrag(dlg) {
    let y0 = 0, dy = 0, t0 = 0, on = false, armed = false;
    const mobile = () => matchMedia('(max-width: 899px)').matches;
    const field = el => el.closest && el.closest('input,select,textarea');
    dlg.addEventListener('touchstart', e => { if (!mobile() || e.touches.length !== 1 || field(e.target)) { armed = false; return; } armed = dlg.scrollTop <= 0; y0 = e.touches[0].clientY; dy = 0; on = false; t0 = Date.now(); }, { passive: true });
    dlg.addEventListener('touchmove', e => {
      if (!armed) return; dy = e.touches[0].clientY - y0;
      if (!on) { if (dy > 10 && dlg.scrollTop <= 0) { on = true; dlg.style.animation = 'none'; dlg.style.transition = 'none'; } else return; }
      e.preventDefault(); const d = Math.max(0, dy); dlg.style.transform = `translateY(${d}px)`; dlg.style.setProperty('--dim', String(Math.max(0, 1 - d / 400)));
    }, { passive: false });
    const end = () => {
      if (!on) return; on = false; armed = false; const fast = dy / Math.max(1, Date.now() - t0) > 0.6;
      if (dy > 110 || fast) { dlg.style.transition = 'transform 200ms ease-out'; dlg.style.transform = 'translateY(105%)'; setTimeout(() => { ui.sheet = null; render(); }, 190); }
      else { dlg.style.transition = 'transform 220ms var(--ease)'; dlg.style.transform = ''; dlg.style.removeProperty('--dim'); }
    };
    dlg.addEventListener('touchend', end); dlg.addEventListener('touchcancel', end);
  }
  // Speed dial: toggle the open class in place so the CSS transitions run (a full re-render would skip them).
  function setFab(on) { ui.fab = on; const w = root.querySelector('.sa-fab-wrap'); if (!w) return; w.classList.toggle('open', on); const b = w.querySelector('.sa-fab'); if (b) b.setAttribute('aria-expanded', String(on)); w.querySelector('.sa-fab-menu').inert = !on; if (on) document.documentElement.classList.add('sa-locked'); else if (!ui.sheet) document.documentElement.classList.remove('sa-locked'); }
  function placePills() {
    root.querySelectorAll('[data-pill]').forEach(box => {
      const id = box.dataset.pill; const pill = box.querySelector('.pill'); const cur = box.querySelector('[aria-current="page"],[aria-current="true"],[aria-pressed="true"]'); if (!pill || !cur) { if (pill) pill.style.display = 'none'; return; }
      const to = { x: cur.offsetLeft, y: cur.offsetTop, w: cur.offsetWidth, h: cur.offsetHeight };
      const set = o => { pill.style.transform = `translate(${o.x}px, ${o.y}px)`; pill.style.width = o.w + 'px'; pill.style.height = o.h + 'px'; };
      const from = prevPill[id];
      pill.style.transition = 'none'; set(from || to); void pill.offsetWidth;
      if (from) requestAnimationFrame(() => { pill.style.transition = ''; set(to); }); else requestAnimationFrame(() => { pill.style.transition = ''; });
      prevPill[id] = to;
    });
  }
  const rerender = () => { if (document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) { try { document.startViewTransition(() => render()); return; } catch (e) { /* fall through */ } } render(); };
  // A tab switch is not a page load. Each tab's view is kept as its own DOM, detached but alive, and
  // a switch puts those same nodes back at the scroll that tab had: nothing is rebuilt, nothing is
  // re-parsed, no image is decoded again, and there is no fade. The swap is one paint, so the bar
  // answers the tap on the same frame and the screen never dims or slides.
  let swapToken = 0;
  const tabSwap = () => {
    // A cached pane is swapped in without a full render, so the screen name the error reporter reads
    // is set here too, or a crash on Calendar would be reported as the tab the student came from.
    try { window.__saScreen = ui.tab || 'app'; } catch (e) {}
    const main = root.querySelector('.sa-main');
    if (!main || lastTab === ui.tab) { render(); return; }
    ++swapToken;
    root.querySelectorAll('nav button[data-act="tab"]').forEach(b => { if (b.dataset.v === ui.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    const from = lastTab;
    const pane = paneFor(ui.tab);
    if (!pane) { render(); return; }
    const y = pane.scroll || 0;
    const cur = paneNodes(main);
    if (from) panes[from] = { nodes: cur, sig: sigFor(from), scroll: window.scrollY };
    cur.forEach(n => main.removeChild(n));
    (pane.nodes || []).forEach(n => main.appendChild(n));
    lastSig = sigFor(ui.tab); lastTab = ui.tab;
    window.scrollTo(0, y);
    const order = ['today', 'timetable', 'subjects', 'calendar', 'tools'];
    playEnter(pane.nodes || [], order.indexOf(ui.tab), order.indexOf(from));
    placePills();
    placeCoach();
  };
  // The little storage note: its i toggles the note without opening the card it sits in, and a tap
  // anywhere else closes it.
  document.addEventListener('click', e => {
    const hit = e.target.closest && e.target.closest('[data-act="infoStore"]');
    if (hit) { e.preventDefault(); e.stopPropagation(); ui.infoStore = !ui.infoStore; render(); return; }
    if (ui.infoStore && !(e.target.closest && e.target.closest('.sa-hintinfo'))) { ui.infoStore = false; render(); }
  }, true);

  /* ---------- actions ---------- */
  // Moving a lecture to another subject changes this date only. A lecture that comes from the
  // weekly template gets a day plan for that date first, so the template itself is never rewritten.
  // A mark that is already on the lecture travels with it: the attendance happened, it was filed
  // under the wrong subject, and clearing it would make him mark it again.
  function ensureDayPlan(date) {
    const day = state.days[date];
    if (day && day.slots && day.slots.length) return;
    // the day gets its own copy of the timetable, so marks already on the template keys have
    // to come across to the new keys or they would be left behind on a lecture that no longer exists
    const before = L.lecturesOn(state, date).filter(x => !x.extra);
    const marks = before.map(x => ({ start: x.start, end: x.end || '', rec: state.records[x.key] ? { ...state.records[x.key] } : null, key: x.key })).filter(x => x.rec);
    L.setDayPlan(state, date, L.entriesFrom(state, date));
    const made = (state.days[date] && state.days[date].slots) || [];
    for (const m of marks) {
      const slot = made.find(x => x.start === m.start && (x.end || '') === m.end);
      if (!slot) continue;
      delete state.records[m.key];
      state.records[L.recKey(date, slot.id)] = { ...m.rec, slotId: slot.id, subjectId: slot.subjectId, date };
    }
  }
  function applyClassChange(key, id) {
    const l = find(key);
    if (!l || !subj(id)) return;
    const date = l.date;
    if (!l.extra) {
      ensureDayPlan(date);
      const slots = (state.days[date] && state.days[date].slots) || [];
      const e = slots.find(x => x.start === l.start && (x.end || '') === (l.end || '')) || slots.find(x => x.start === l.start);
      if (e) {
        e.subjectId = id;
        const rk = L.recKey(date, e.id);
        if (state.records[rk]) state.records[rk].subjectId = id;
      }
    }
    const rec = state.records[key];
    if (rec) rec.subjectId = id;
    save();
  }
  // The timetable editor refuses a lecture that overlaps another one, and this does the same for
  // one date: the lecture that is already in the way, or null.
  function timeClash(date, key, start, end) {
    return L.lecturesOn(state, date).find(x => x.key !== key && x.start && x.end && x.start < end && start < x.end) || null;
  }
  function applyTimeChange(key, id, start, end) {
    const l = find(key);
    if (!l) return;
    const date = l.date;
    const sub = id && subj(id) ? id : null;
    if (!l.extra) {
      ensureDayPlan(date);
      const slots = (state.days[date] && state.days[date].slots) || [];
      const e = slots.find(x => x.start === l.start && (x.end || '') === (l.end || '')) || slots.find(x => x.start === l.start);
      if (e) {
        e.start = start; e.end = end;
        if (sub) e.subjectId = sub;
        const rk = L.recKey(date, e.id);
        if (state.records[rk]) { state.records[rk].start = start; state.records[rk].end = end; if (sub) state.records[rk].subjectId = sub; }
      }
    }
    const rec = state.records[key];
    if (rec) { rec.start = start; rec.end = end; if (sub) rec.subjectId = sub; }
    save();
  }
  const find = k => { const [date] = k.split('|'); const l = L.lecturesOn(state, date).find(x => x.key === k); const r = state.records[k]; return l || (r ? { key: k, date: r.date, slotId: r.slotId, subjectId: r.subjectId, start: r.start, end: r.end, room: r.room } : null); };
  function download(name, text, type) { try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); toast('Download started. Or use Show backup text.'); } catch (e) { toast('Downloads blocked. Use Show backup text.'); } }
  /* ---------- backup with photos ---------- */
  // Day photos live in IndexedDB, not in the JSON state. The file backup carries them as
  // downscaled data URLs so a restore on a fresh origin gets working images back.
  // Stored photos are already resized to 1400px by processPhoto; only oversized
  // ones (from older builds) get re-encoded, so a normal photo keeps its quality.
  const PHOTO_MAX = 1400, PHOTO_Q = 0.72;
  function shrinkPhoto(url) {
    return new Promise(res => {
      const img = new Image();
      img.onload = () => { try {
        const sc = Math.min(1, PHOTO_MAX / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * sc)); c.height = Math.max(1, Math.round(img.height * sc));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', PHOTO_Q));
      } catch (e) { res(url); } };
      img.onerror = () => res(url);
      img.src = url;
    });
  }
  async function backupPayload() {
    const out = JSON.parse(JSON.stringify(state));
    const ds = Object.keys(state.days || {}).filter(d => state.days[d] && state.days[d].photo);
    if (ds.length) {
      const pics = {};
      for (const d of ds) {
        try { const u = await photos.get(d); if (u) pics[d] = u.length > 600000 ? await shrinkPhoto(u) : u; } catch (e) { /* skip a broken photo */ }
      }
      if (Object.keys(pics).length) out.photos = pics;
    }
    return out;
  }
  async function restorePhotos(o) {
    if (!o || !o.photos || typeof o.photos !== 'object') return 0;
    let n = 0;
    for (const [d, u] of Object.entries(o.photos)) {
      if (typeof u !== 'string' || !u.startsWith('data:image/')) continue;
      try {
        await photos.put(d, u);
        pcache[d] = u;
        state.days = state.days || {}; state.days[d] = state.days[d] || {}; state.days[d].photo = true;
        n++;
      } catch (e) { /* skip a photo that will not store */ }
    }
    return n;
  }
  const blankCourse = () => ({ id: L.uid(), name: '', credits: 3, maxInternal: 40, maxExternal: 60, expInternal: 30, expExternal: 40, minInternal: 24, minExternal: 24, maxExpInternal: 36, maxExpExternal: 54, fullMarks: '', expMarks: 0, minMarks: 0, maxExpMarks: 0 });

  async function onClick(e) {
    const sb = e.target.closest('button[type=submit]'); if (sb && sb.form && sb.form.matches('[data-form]')) { e.preventDefault(); const f = sb.form; if (!f.checkValidity()) { f.reportValidity(); return; } onSubmit({ target: f, preventDefault() {} }); return; }
    const el = e.target.closest('[data-act]'); if (!el) { if (ui.fab && !e.target.closest('.sa-fab-wrap')) setFab(false); return; }
    const a = el.dataset.act, v = el.dataset.v;
    const done = () => { save(); render(); };
    if (sampleMode && ['tglNotify','exportJson','exportCsv','restoreText','showBackup','wipe','photoView'].includes(a)) { toast('Switch to Real data first'); return; }
    switch (a) {
      case 'tipShow': { ui.tipOpen = ui.tipOpen === el.dataset.k ? null : el.dataset.k; render(); break; }
      case 'tipOk': { ui.tipOpen = null; let t = {}; try { t = JSON.parse(localStorage.getItem('smartattend.tips') || '{}'); } catch (_) {} t[v] = 1; try { localStorage.setItem('smartattend.tips', JSON.stringify(t)); } catch (_) {} render(); break; }
      case 'tab': ui.tab = v; ui.subj = null; ui.fab = false; ui.confirm = null; ui.streak = false; tabSwap(); break;
      case 'reportOpen': ui.tab = 'report'; ui.repCard = REPORTS.some(x => x.k === v) ? v : 'teacher'; ui.repState = 'stack'; ui.subj = null; ui.fab = false; render(); break;
      case 'streakOpen': ui.streak = true; ui.streakDay = null; ui.fab = false; render(); window.scrollTo(0, 0); break;
      case 'streakClose': ui.streak = false; ui.streakDay = null; render(); window.scrollTo(0, 0); break;
      case 'streakMonth': ui.streakMonth = /^\d{4}-\d{2}$/.test(el.dataset.m || '') ? el.dataset.m : ui.streakMonth; ui.streakDay = null; render(); break;
      case 'streakDay': { const d = el.dataset.d || ''; ui.streakDay = (!d || ui.streakDay === d) ? null : d; render(); break; }
      case 'reportBack': ui.tab = 'settings'; ui.repState = 'stack'; render(); break;
      case 'reportPick': ui.repCard = REPORTS.some(x => x.k === v) ? v : ui.repCard; ui.repState = 'stack'; render(); break;
      case 'reportPrint': exportReport(ui.repCard); break;
      case 'sampleSelect':
        if (a === 'sampleSelect' && v === 'real') { if (sampleMode) switchSample(false); break; }
      case 'sampleLoad': {
        if (sampleMode) break;
        if (readSampleState()) { switchSample(true); break; }
        if (Object.keys(state.records).length) { ui.sheet = { t: 'confirm', act: 'sampleLoad', title: 'Switch to sample data?', msg: 'Sample attendance will replace what you see for now. Your own records will not be deleted. Switch to Real data in Settings to return to them.' }; render(); }
        else switchSample(true);
        break;
      }
      case 'sampleClear': if (sampleMode) { ui.sheet = {t:'confirm', act:'sampleClear', title:'Clear sample data?', msg:'This removes only the sample records and any changes you made to them. Your own records will stay as they are.'}; render(); } break;
      case 'shareOpen': openJourneyLazy({ state, subjects: subjects(), today: todayFn() }); break;
      case 'aiOpen': openAILazy({
        getState: () => state,
        getSubjects: () => subjects(),
        today: todayFn(),
        onStateChange: () => { save(); render(); },
        isSampleMode: () => sampleMode,
      }); break;
      case 'tglWeekly': state.useWeekly = !state.useWeekly; done(); break;
      case 'sec': e.preventDefault(); ui.sec[v] = !ui.sec[v]; render(); break;
      case 'setupSem4': if (!state.needsSetup) break; L.addSem4(state); state.profile = 'mscit4'; finishSetup(); break;
      case 'setupSample': ui.tab = 'today'; switchSample(true); window.scrollTo(0, 0); break;
      case 'startSample': { startOpen = false; try { sessionStorage.removeItem('sa.firstopen'); } catch (e) {} ui.tab = 'today'; switchSample(true); window.scrollTo(0, 0); break; }
      case 'setupOwn': ui.setup = 'add'; render(); window.scrollTo(0, 0); break;
      case 'setupBack': ui.setup = null; ui.setupMsg = ''; render(); break;
      case 'addMany': ui.addMany = true; ui.setupText = ''; ui.setupMsg = ''; ui.setup = 'add'; render(); window.scrollTo(0, 0); break;
      case 'addManyClose': ui.addMany = false; ui.setupText = ''; ui.setupMsg = ''; render(); break;
      case 'sheetDrop': { const rows = sheetRows(ui.setupText); rows.splice(Number(v), 1); ui.setupText = sheetText(rows); ui.setupMsg = ''; render(); break; }
      case 'setupRestore': delete state.needsSetup; ui.tab = 'settings'; ui.sec.backup = true; save(); render(); setTimeout(() => { const h = root.querySelector('#restore-file'); if (h) h.scrollIntoView({ block: 'center' }); }, 50); break;
      case 'setupAdd': { if (!state.needsSetup && !ui.addMany) break; const list = sheetRows(ui.setupText); if (!list.length) break;
        const addRows = () => list.forEach(x => { const s2 = { id: L.uid(), name: x.name, shortName: '', code: x.code, faculty: '', credits: x.credits, ...marksOfRow(x), sem: state.sem }; state.subjects.push(s2); if (!gpaRowFor(s2.name)) state.gpa.courses.push(planRowFor(s2.name, s2)); });
        if (!state.needsSetup) { addRows(); ui.addMany = false; ui.setupText = ''; ui.setupMsg = ''; toast(`${list.length} subject${list.length === 1 ? '' : 's'} added`); done(); break; } state.profile = 'other'; addRows(); finishSetup(); break; }
      case 'tourAdd': { const d = todayFn(); const rows = todaysLecs().map(l => ({ id: l.slotId || undefined, subjectId: l.subjectId, start: l.start, end: l.end, room: l.room })); if (rows.length >= 10) break; rows.push({ subjectId: el.dataset.id, ...L.nextTimes(rows, L.DEFAULT_LEN, dayStart()) }); L.setDayPlan(state, d, rows); done(); break; }
      case 'tourPick': ui.tourPick = v === '1'; render(); break;
      case 'tourRemove': { const d = todayFn(); const rows = []; todaysLecs().filter(l => l.key !== el.dataset.k).forEach(l => rows.push({ id: l.slotId, subjectId: l.subjectId, room: l.room, ...L.nextTimes(rows, L.DEFAULT_LEN, dayStart()) })); delete state.records[el.dataset.k]; if (rows.length) L.setDayPlan(state, d, rows); else L.clearDayPlan(state, d); done(); break; }
      case 'tourNext': state.tour = v; done(); break;
      case 'tourBack': ui.sheet = null; ui.tab = 'today'; ui.day = todayFn(); ui.coachAt = null; render(); break;
      case 'tourEnd': state.tour = ''; try { localStorage.setItem(NUDGE_KEY, '1'); } catch (e) {} done(); break;
      case 'tourReplay': state.tour = todaysLecs().length ? 'mark' : 'day'; ui.tab = 'today'; ui.day = todayFn(); ui.coachAt = null; done(); break;
      case 'skipOpen': e.preventDefault(); ui.skipOpen = !ui.skipOpen; render(); break;
      case 'undo': { if (!ui.undo) break; for (const [k, r] of ui.undo) { if (r) state.records[k] = r; else delete state.records[k]; } ui.undo = null; hideToast(); done(); break; }
      case 'themeSet': { state.theme = v === 'night' ? 'night' : 'paper'; save(); const app0 = root.querySelector('.sa'); const th0 = theme(); if (app0) { app0.dataset.theme = th0; paintChrome(th0); } render(); break; }
      case 'theme': {
        state.theme = theme() === 'night' ? 'paper' : 'night'; save();
        const app = root.querySelector('.sa');
        if (!app) { render(); break; }
        const th = theme(); app.dataset.theme = th; paintChrome(th);
        const btn = app.querySelector('[data-act=theme]');
        if (btn) { btn.setAttribute('aria-label', `Switch to ${th === 'night' ? 'warm paper' : 'night'} theme`); const sw = btn.querySelector('.sa-swap'); if (sw) sw.innerHTML = ic(th === 'night' ? 'sun' : 'moon', 20); }
        // The theme switch repaints in place rather than re-rendering, so the Google button keeps the
        // treatment it was drawn with unless it is redrawn here: white on a dark card otherwise.
        { const slot = app.querySelector('.sa-start [data-gis]') || app.querySelector('[data-gis]');
          if (slot) sync.mountGoogleButton(slot, th); }
        break;
      }
      case 'fab': setFab(!ui.fab); break;
      case 'mark': { const l = find(el.dataset.k); if (!l) break; const s = el.dataset.s; const before = [[l.key, state.records[l.key] ? { ...state.records[l.key] } : null]]; L.setStatus(state, l, s === 'clear' ? null : (l.status === s && (s === 'present' || s === 'absent') ? null : s)); ui.more = null; ui.undo = before; const nw = state.records[l.key]; if (nw) markEvent(l, nw.status); toast(nw ? 'Marked ' + nw.status : 'Mark cleared', true); done(); break; }
      case 'markAll': { const d = el.dataset.d, s = el.dataset.s; const ls = L.lecturesOn(state, d).filter(l => subjects().some(x => x.id === l.subjectId)); const before = ls.map(l => [l.key, state.records[l.key] ? { ...state.records[l.key] } : null]); ls.forEach(l => L.setStatus(state, l, s)); ui.more = null; ui.undo = ls.length ? before : null; if (ls.length) phCapture('attendance_mark', { bulk: true, count: ls.length, status: s, lecture_date: d }); toast(ls.length ? `${ls.length} lecture${ls.length > 1 ? 's' : ''} marked ${s}` : 'Nothing to mark', ls.length > 0); done(); break; }
      case 'more': ui.more = ui.more === el.dataset.k ? null : el.dataset.k; render(); break;
      case 'chgOpen': ui.more = null; ui.sheet = { t: 'change', k: el.dataset.k }; render(); break;
      case 'timeOpen': ui.more = null; ui.sheet = { t: 'time', k: el.dataset.k }; render(); break;
      case 'chgGo': { const k = el.dataset.k; const l = find(k); if (!l) break; const sel = document.getElementById('chg-sub'); const id = sel ? sel.value : ''; if (!id || id === l.subjectId) { ui.sheet = null; render(); break; } if (l.status) { ui.sheet = { t: 'chgYes', k, id }; render(); break; } applyClassChange(k, id); ui.sheet = null; toast('Moved to ' + pickName(subj(id))); done(); break; }
      case 'chgBack': ui.sheet = { t: 'change', k: el.dataset.k }; render(); break;
      case 'chgDo': { const k = el.dataset.k; applyClassChange(k, el.dataset.id); ui.sheet = null; toast('Moved to ' + pickName(subj(el.dataset.id)), true); done(); break; }
      case 'dayPick': { ui.day = v; ui.tab = 'today'; ui.streak = false; ui.fab = false; done(); break; }
      case 'dayStep': ui.day = v === '0' ? todayFn() : L.addDays(ui.day, +v); render(); break;
      case 'month': { const [y, m] = ui.calMonth.split('-').map(Number); const d = new Date(y, m - 1 + +v, 1); ui.calMonth = `${d.getFullYear()}-${L.pad(d.getMonth() + 1)}`; ui.calSel = `${ui.calMonth}-01`; render(); break; }
      case 'calSel': ui.calSel = el.dataset.d; ui.calMonth = el.dataset.d.slice(0, 7); render(); break;
      case 'calFilter': ui.calFilter = v; render(); break;
      case 'calView': ui.calView = v; render(); break;
      case 'ttDay': ui.ttDay = +v; render(); break;
      case 'tools': ui.tools = v; ui.cmpMsg = ''; render(); break;
      case 'cmpParse': { const r = CMP.parsePayload(ui.cmpText); if (!r.ok) { ui.cmpMsg = r.reason === 'version' ? 'That link is from a newer SmartAttend. Ask them to update it.' : r.reason === 'empty' ? 'Paste the link they sent first.' : 'That link is incomplete. Ask them to send it again.'; render(); break; } ui.cmpPending = r.peer; ui.cmpMsg = ''; render(); break; }
      case 'cmpAccept': { const p = ui.cmpPending; if (!p) break; CMP.putPeer({ ...p, dir: 'in' }); ui.cmpPending = null; ui.cmpText = ''; if (location.hash) history.replaceState(null, '', location.pathname + location.search); render(); toast('Comparing with ' + p.name); break; }
      case 'cmpDismiss': { ui.cmpPending = null; ui.cmpText = ''; if (location.hash) history.replaceState(null, '', location.pathname + location.search); render(); break; }
      case 'cmpCopy': { const link = cmpLink(); markSent(); const done = () => toast('Link copied'); if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(done).catch(() => { ui.cmpMsg = link; render(); }); else { ui.cmpMsg = link; render(); } break; }
      case 'cmpShare': { const link = cmpLink(); if (!canShare()) break; navigator.share({ title: 'Compare attendance on SmartAttend', text: 'My attendance snapshot', url: link }).then(() => { markSent(); render(); }, () => {}); break; }
      case 'cmpQr': ui.cmpQr = !ui.cmpQr; render(); break;
      case 'gpaMode': ui.gpaMode = +v; render(); break;
      case 'calManual': { if (v === '1') { const sv = ui.calc.manual; ui.calc.manual = false; const x = calcBase(); ui.calc.manual = sv; ui.calc.a = x.a; ui.calc.c = x.c; } ui.calc.manual = v === '1'; render(); break; }
      case 'openSubj': ui.subj = el.dataset.id; ui.tab = 'subjects'; rerender(); break;
      case 'tglNotify': { if (notifOn()) { localStorage.setItem('smartattend.notify', 'off'); setNotifFlag(false); clearPending(); stopChecks(); toast('Reminders off'); done(); } else { askNotify(); } break; }
      case 'closeSubj': ui.subj = null; ui.confirm = null; rerender(); break;
      case 'delSubj': { const sb = subj(el.dataset.id); ui.sheet = { t: 'confirm', title: 'Delete this subject?', msg: (sb ? sb.name : 'This subject') + ' and all of its lectures and attendance records are removed.', act: 'delSubj', id: el.dataset.id }; ui.fab = false; render(); break; }
      case 'confirmYes': { const sh = ui.sheet; if (!sh || sh.t !== 'confirm') break; const a = sh.act, id = sh.id, back = sh.back; if (a === 'syncSignOutYes') { ui.sheet = null; sync.signOut().then(() => { toast('Signed out'); render(); }); break; } if (a === 'syncDelete') { ui.sheet = null; sync.removeRemote().then(r => { toast(r.ok ? SYNC_COPY.deleted : r.reason === 'quota' ? 'Paused: free limit reached' : r.reason === 'offline' ? 'No connection' : 'Not deleted'); render(); }); break; } if (a === 'restore') { ui.sheet = null; await applyRestore(sh.payload); break; } if (a === 'sampleLoad') { switchSample(true); break; } if (a === 'sampleClear') { switchSample(false,true); break; } if (a === 'delSubj') { state.subjects = state.subjects.filter(s => s.id !== id); state.slots = state.slots.filter(s => s.subjectId !== id); Object.keys(state.records).forEach(k => { if (state.records[k].subjectId === id) delete state.records[k]; }); ui.subj = null; ui.sheet = null; toast('Subject deleted'); done(); break; } if (a === 'delSlot') { ui.sheet = null; L.deleteSlot(state, id, todayFn()); toast('Removed from today onward'); done(); break; } if (a === 'delCourse') { ui.sheet = null; state.gpa.courses = state.gpa.courses.filter(c => c.id !== id); done(); break; } if (a === 'delPrev') { ui.sheet = null; state.gpa.prev = state.gpa.prev.filter(x => x.id !== id); done(); break; } break; }
      case 'confirmNo': { const sh = ui.sheet; ui.sheet = (sh && sh.back) ? sh.back : null; render(); break; }
      case 'delSlot': { const sl = state.slots.find(x => x.id === el.dataset.id); if (!sl) break; ui.sheet = { t: 'confirm', title: 'Delete this lecture?', msg: subjName(sl.subjectId) + ', ' + t12(sl.start) + ' to ' + t12(sl.end) + ' on ' + DAYS_LONG[sl.dow] + 's, is removed from today onward.', act: 'delSlot', id: sl.id }; ui.fab = false; render(); break; }
      case 'sheet': if (el.dataset.t === 'day') { const d = el.dataset.d; ui.sheet = { t: 'day', d, draft: dayEntries(d), photoOnly: el.dataset.po === '1' }; ui.fab = false; render(); break; } ui.sheet = { t: el.dataset.t, id: el.dataset.id, sid: el.dataset.sid, d: el.dataset.d, dow: el.dataset.dow !== undefined ? +el.dataset.dow : undefined }; ui.fab = false; render(); break;
      case 'ddAdd': { const sh = ui.sheet; const t = L.nextTimesFrom(state, sh.d, sh.draft.length); sh.draft.push({ subjectId: el.dataset.id, ...t }); render(); break; }
      case 'ddMark': { const sh = ui.sheet; const e = sh.draft[+el.dataset.i]; if (!e) break; e.mark = entMark(sh.d, e) === el.dataset.s ? null : el.dataset.s; render(); break; }
      case 'ddDel': ui.sheet.draft.splice(+el.dataset.i, 1); render(); break;
      case 'ddPick': { const sh = ui.sheet; if (!sh || sh.t !== 'day') break; const i = +el.dataset.i; const e = sh.draft[i]; if (!e) break;
        // already open on this row: a second tap closes it, the way a menu behaves
        if (ui.pick && ui.pick.i === i) { ui.pick = null; render(); break; }
        const box = el.closest('.sa-drafts'); if (!box) break;
        // Measured against the drafts container, so the box lands exactly under the field and
        // travels with it when the sheet scrolls.
        const br = box.getBoundingClientRect(); const fr = el.getBoundingClientRect();
        const dlgEl = el.closest('dialog');
        const dr = dlgEl ? dlgEl.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
        // The box may never leave the visible part of the sheet, or the screen: its height is
        // capped to the room on the side it opens, and it scrolls inside itself when the list
        // is longer. The side is the one with more room, so it is never half cut off.
        const topLimit = Math.max(dr.top, 0) + 8;
        const botLimit = Math.min(dr.bottom, window.innerHeight) - 8;
        // His call, 20 Dec: show the whole list when there is room for it, and only scroll when
        // the list genuinely cannot fit. Rows are a fixed 62px, two lines at most.
        const rows = subjects().length + (e.code ? 1 : 0);
        const contentH = rows * 62 + 10;
        const below = botLimit - fr.bottom - 6;
        const above = fr.top - topLimit - 6;
        const openUp = below < contentH && above > below;
        const maxH = Math.max(96, Math.min(contentH, openUp ? above : below));
        ui.pick = { i, entry: e, width: fr.width, openUp, maxH,
          top: fr.bottom - br.top + box.scrollTop + 6,
          bottom: br.bottom - fr.top + 6,
          left: fr.left - br.left + box.scrollLeft };
        render(); break; }
      case 'delAlias': { const id = el.dataset.id, v = el.dataset.v; L.removeAlias(state, id, v); save(); toast('Shortcut removed'); render(); break; }
      case 'subjPhotoAdd': { const list = (ui.sheet && ui.sheet.list) || []; let n = 0; for (const x of list) { const dup = subjects().some(s => (x.code && normCode(s.code) === normCode(x.code)) || normCode(s.name) === normCode(x.name)); if (dup) continue; const s2 = { id: L.uid(), name: x.name, shortName: '', code: x.code || '', faculty: '', credits: +x.credits || 0, ...marksOfRow(x), sem: state.sem }; state.subjects.push(s2); if (!gpaRowFor(s2.name)) state.gpa.courses.push(planRowFor(s2.name, s2)); n++; } ui.sheet = null; toast(n ? `Added ${n} subject${n === 1 ? '' : 's'}` : 'Those subjects are already here'); done(); break; }
      case 'startSkip': { startOpen = false; try { sessionStorage.removeItem('sa.firstopen'); } catch (e) {} render(); setTimeout(showJourneyIntro, 600); break; }
      case 'syncSignOut': { ui.sheet = { t: 'confirm', title: 'Sign out?', msg: SYNC_COPY.signOutAsk, act: 'syncSignOutYes' }; ui.fab = false; render(); break; }
      case 'syncDelete': { ui.sheet = { t: 'confirm', title: 'Delete the copy in your account?', msg: 'Your records on this phone stay. The copy in your Google account is removed and cannot be brought back.', act: 'syncDelete' }; ui.fab = false; render(); break; }
      case 'syncNow': { const g0 = sync.get(); sync.syncNow({ resume: g0.reason === 'deleted' || g0.reason === 'deletedElsewhere' }).then(r => { toast(r.ok ? 'Synced' : r.reason === 'quota' ? 'Paused: free limit reached' : r.reason === 'size' ? 'Too big to sync' : 'Not synced'); render(); }); break; }
      case 'nudgeOff': { try { localStorage.setItem(NUDGE_KEY, '1'); } catch (e) {} render(); break; }
      case 'pickSubj': { const sh = ui.sheet; const p = ui.pick; if (!sh || sh.t !== 'day' || !p) break; const e = p.entry; e.subjectId = el.dataset.id; if (e.code) { (state.codeMap = state.codeMap || {})[normCode(e.code)] = e.subjectId; L.addAlias(state, e.subjectId, e.code); } if (sh.err === 'unset' && sh.draft.filter(x => !x.subjectId).length === 0) sh.err = ''; ui.pick = null; save(); render(); break; }
      case 'pickNew': { const sh = ui.sheet; const p = ui.pick; if (!sh || sh.t !== 'day' || !p) break; const e = p.entry; const nm = (e.code || '').trim().replace(/\s+/g, ' '); if (!nm) { ui.pick = null; render(); break; } let sb = subjects().find(x => (x.name || '').trim().toLowerCase() === nm.toLowerCase()); if (!sb) { sb = { id: L.uid(), name: nm, shortName: '', code: '', faculty: '', credits: 0, sem: state.sem }; state.subjects.push(sb); } e.subjectId = sb.id; (state.codeMap = state.codeMap || {})[normCode(e.code)] = sb.id; if (sh.err === 'unset' && sh.draft.filter(x => !x.subjectId).length === 0) sh.err = ''; ui.pick = null; save(); toast('Added ' + sb.name); render(); break; }
      case 'ddCopy': { const e = L.entriesFrom(state, el.dataset.d); if (!e.length) { toast('No lectures on that day to copy'); break; } ui.sheet.draft = e; render(); break; }
      case 'ddWeekly': { const d = ui.sheet.d; ui.sheet.draft = state.slots.filter(sl => L.slotActive(sl, d)).sort((a, b) => a.start.localeCompare(b.start)).map(sl => ({ subjectId: sl.subjectId, start: sl.start, end: sl.end, room: sl.room })); if (!ui.sheet.draft.length) toast('Weekly timetable is empty for that day'); render(); break; }
      case 'ddPhotoDel': { const b = ui.sheet; if (!b || b.t !== 'day') break; b.photo = null; b.ocrKey = ''; b.ocr = null; b.ocrRun = (b.ocrRun || 0) + 1; const pd = b.pd || (b.pd = {}), od = b.od || (b.od = {}); pd[b.d] = null; od[b.d] = null; ui.sheet = b; render(); toast('Photo removed'); break; }
      case 'ddReset': { const d = ui.sheet.d; L.clearDayPlan(state, d); ui.sheet = null; ui.day = d; toast(state.useWeekly ? 'Back to the weekly timetable' : 'Plan removed'); done(); break; }
      case 'install': if (deferred) { const d = deferred; deferred = null; d.prompt(); d.userChoice.then(c => { toast(c.outcome === 'accepted' ? 'Installing...' : 'No problem. Install any time from Settings.'); render(); }).catch(() => {}); } else { ui.tab = 'settings'; render(); setTimeout(() => { const h = root.querySelector('#install-how'); if (h) { h.scrollIntoView({ block: 'center' }); h.classList.add('flash'); } }, 50); } break;
      case 'installHide': state.installHide = true; done(); break;
      case 'qrDownload': { const svg = root.querySelector('.sa-qr'); if (svg) download('smartattend-qr.svg', new XMLSerializer().serializeToString(svg).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640" '), 'image/svg+xml'); break; }
      case 'closeSheet': ui.sheet = null; render(); break;
      case 'wipe': if (ui.confirm === 'wipe') { state = L.newUserState(); ui.confirm = null; ui.tab = 'today'; toast('All data erased'); done(); } else { ui.confirm = 'wipe'; render(); } break;
      case 'addCourse': state.gpa.courses.push(blankCourse()); done(); break;
      case 'delCourse': { const c = state.gpa.courses.find(x => x.id === el.dataset.id); if (!c) break; const tot = L.courseTotal(c); const max = L.courseMax(c); ui.sheet = { t: 'confirm', title: 'Delete this row?', msg: ((c.name || '').trim() || 'This row') + ' is removed from the plan.' + (tot > 0 ? ' It has marks typed in: ' + tot + (max ? ' of ' + max : '') + '.' : ''), act: 'delCourse', id: c.id }; ui.fab = false; render(); break; }
      case 'importCourses': state.gpa.courses = subjects().map(s => ({ ...blankCourse(), name: s.name, credits: +s.credits || 3, maxInternal: +s.maxInternal || 40, maxExternal: +s.maxExternal || 60, expInternal: 0, expExternal: 0 })); done(); break;
      case 'saveScenario': { const cs = state.gpa.courses; if (!cs.length) { toast('Add a subject first'); break; } const nm = `Scenario ${state.gpa.scenarios.length + 1}`; if (ui.gpaMode === 1) { const r = L.sgpaExpected(cs, state.grades); state.gpa.scenarios.push({ id: L.uid(), name: nm, mode: 1, v: r.value || 0 }); } else { const r = L.sgpaRange(cs, state.grades); state.gpa.scenarios.push({ id: L.uid(), name: nm, mode: 2, low: r.low.value || 0, high: r.high.value || 0 }); } done(); break; }
      case 'delScenario': state.gpa.scenarios = state.gpa.scenarios.filter(s => s.id !== el.dataset.id); done(); break;
      case 'delPrev': { const pv = state.gpa.prev.find(x => x.id === el.dataset.id); if (!pv) break; ui.sheet = { t: 'confirm', title: 'Delete this semester?', msg: (pv.name || 'This semester') + ', SGPA ' + (+pv.sgpa || 0).toFixed(2) + ' and ' + pv.credits + ' credits, is removed from your CGPA.', act: 'delPrev', id: pv.id }; ui.fab = false; render(); break; }
      case 'exportJson': { const payload = await backupPayload(); download('smartattend-backup.json', JSON.stringify(payload, null, 2), 'application/json'); break; }
      case 'exportCsv': download('smartattend-attendance.csv', L.toCSV(state), 'text/csv'); break;
      case 'showBackup': ui.backupText = !ui.backupText; render(); break;
      case 'restoreText': { const ta = root.querySelector('#restore-text'); const txt = ta ? ta.value.trim() : ''; if (!txt) { toast('Paste backup text first'); break; } let o = null; try { o = JSON.parse(txt); } catch (err) { toast('That is not a valid backup'); break; } if (o && o.addSubjectsOnly === true) { ui.confirm = null; toast(addSubjectsFrom(o)); done(); break; } if (!L.isBackup(o)) { toast('That is not a valid backup'); break; } const have = Object.keys(state.records).length; if (!have && !state.slots.length && !Object.keys(state.days).length) { await applyRestore(o); break; } const inc = Object.keys(o.records).length; ui.sheet = { t: 'confirm', act: 'restore', payload: o, title: 'Replace your data?', msg: `This device has ${have} marked lecture${have === 1 ? '' : 's'}. The backup has ${inc}. Restoring replaces everything here.` }; render(); break; }
    }
  }
  function onInput(e) {
    // A start time with no end fills the end 55 minutes later, in every form that takes both.
    // The end field is required, so this has to happen as he types, not when he saves.
    { const el = e.target, f = el && el.form;
      if (f && (f.dataset.form === 'slot' || f.dataset.form === 'extra') && el.name === 'start' && el.value) {
        const end = f.querySelector('[name="end"]');
        if (end && (!end.value || end.value <= el.value)) end.value = L.endFrom(el.value);
      } }
    const el = e.target;
    const k = el.dataset && el.dataset.in; if (!k) return;
    if (sampleMode && ['restoreFile','timetablePhoto','dayPhotoStart','dayPhoto'].includes(k)) { el.value = ''; toast('Switch to Real data to use your own files'); return; }
    if (k === 'tourStart') { if (!el.value) return; state.dayStart = el.value; const rows = []; todaysLecs().forEach(l => rows.push({ id: l.slotId, subjectId: l.subjectId, room: l.room, ...L.nextTimes(rows, L.DEFAULT_LEN, el.value) })); if (rows.length) { L.setDayPlan(state, todayFn(), rows); rows.forEach(r => { const rec = state.records[L.recKey(todayFn(), r.id)]; if (rec) { rec.start = r.start; rec.end = r.end; } }); } save(); render(); return; }
    if (k === 'setupText') { ui.setupText = el.value; const box = root.querySelector('#setup-found'); if (box) { const t = document.createElement('template'); t.innerHTML = foundHtml(); box.replaceWith(t.content); } return; }
    if (k === 'subjPhoto') { if (e.type === 'input') return; const file = el.files && el.files[0]; if (!file) return; el.value = '';
      // reject before anything is decoded, and say so instead of starting a read that cannot work
      if (photoTooBig(file)) { toast(PHOTO_TOO_BIG, false, true); return; }
      toast('Reading the photo');
      readSubjectsPhoto(file, () => toast('Still reading. You can paste the list instead.'), () => { }).then(r => {
        const list = (r && r.rows) || [];
        const table = !!(r && r.table);
        const clean = photoRowsClean(list);
        if (list.length && (table || clean)) { ui.sheet = { t: 'subjPhoto', list, msg: table ? '' : PHOTO_NOTABLE }; ui.fab = false; render(); return; }
        ui.addMany = true; ui.setup = 'add'; ui.setupText = '';
        ui.setupMsg = list.length ? PHOTO_NOTABLE : PHOTO_NONE; render(); window.scrollTo(0, 0);
      })
        .catch(() => toast('Could not read that photo'));
      return; }
    if (k === 'sheetFile') { if (e.type === 'input') return; const file = el.files && el.files[0]; if (!file) return; el.value = '';
      if (photoTooBig(file)) { toast(FILE_TOO_BIG, false, true); return; }
      ui.setupMsg = 'Reading the file'; render();
      sheetFromFile(file).then(text => { const rows = sheetRows(text); if (!rows.length) { ui.setupMsg = 'No subject rows in that file. It needs a course code, a subject name and credits.'; render(); return; }
        ui.setupText = [ui.setupText.trim(), sheetText(rows)].filter(Boolean).join('\n');
        ui.setupMsg = `${rows.length} subject${rows.length === 1 ? '' : 's'} read from ${file.name}. Check the table below.`; render(); })
        .catch(() => { ui.setupMsg = 'Could not read that file. A CSV works, and so does an XLSX with the three columns.'; render(); });
      return; }
    if (k.indexOf('sheetCell:') === 0) {
      // The table is a view of the same lines the paste box holds, so a fix here and a fix there are
      // the same fix. Nothing redraws while a cell has focus; the redraw waits for the blur.
      const parts = k.split(':'); const i = Number(parts[1]); const field = parts[2];
      const rows = sheetRows(ui.setupText);
      if (rows[i]) { rows[i][field] = el.value; ui.setupText = sheetText(rows); }
      if (e.type === 'change') render();
      return; }
    if (k === 'subjectPhoto') { if (e.type === 'input') return; const file = el.files && el.files[0]; if (!file) return; el.value = ''; const run = ui.setupRun = (ui.setupRun || 0) + 1; const live = () => run === ui.setupRun && ui.setup === 'add'; ui.setupMsg = 'Reading the photo. The first time needs internet.'; render();
      readSubjectsPhoto(file, () => { if (!live()) return; ui.setupMsg = 'Still reading the photo. Paste the list below, or upload a CSV, if it does not finish.'; render(); }, (why) => { if (!live()) return; ui.setupMsg = why === 'timeout' ? PHOTO_STOPPED : PHOTO_NONE; render(); }).then(r => { if (!live()) return; if (r === null) return; const list = (r.table || photoRowsClean(r.rows)) ? r.rows : []; if (list.length) { const withMarks = list.some(x => x.maxMarks || x.maxInternal || x.maxExternal) && !ui.setupText.trim(); const lines = withMarks ? ['Code, Subject, Credits, Full marks, Internal out of, External out of'].concat(list.map(x => [x.code, x.name, x.credits || '', x.maxMarks || '', x.maxInternal || '', x.maxExternal || ''].join(', '))).join('\n') : list.map(x => [x.code, x.name].filter(Boolean).join(' ') + (x.credits ? ` (${x.credits})` : '')).join('\n'); ui.setupText = [ui.setupText.trim(), lines].filter(Boolean).join('\n'); const box = root.querySelector('#setup-text'); if (box) { box.blur(); box.value = ui.setupText; } } ui.setupMsg = list.length ? (r.table ? 'Check the lines below. Photos are read on your phone and can get letters wrong.' : PHOTO_NOTABLE) : (r.rows && r.rows.length ? PHOTO_NOTABLE : PHOTO_NONE); render(); })
        .catch(() => { if (!live()) return; ui.setupMsg = 'Could not read that photo. Type or paste the subjects below.'; render(); });
      return; }
    if (k === 'cmpText') { ui.cmpText = el.value; ui.cmpMsg = ''; return; }
    if (k === 'cmpName') { ui.cmpName = el.value; return; }
    if (k === 'siteUrl') { state.siteUrl = el.value.trim(); save(); const w = root.querySelector('.sa-qr-wrap'); const l = siteLink(); if (w) w.innerHTML = l ? qrSvg(l) : '<div class="sa-qr-empty">Open the live site to see the QR code.</div>'; const ll = root.querySelector('.sa-linkline'); if (ll) ll.textContent = l; return; }
    if (k === 'dmy') { const b = el.closest('.sa-datebox'); const t = b && b.querySelector('.sa-datetxt'); if (t && el.value) t.textContent = dmy(el.value); return; }
    if (k === 'dayDate') { if (!el.value || !ui.sheet || ui.sheet.d === el.value) return; const o = ui.sheet; const pd = o.pd || {}, od = o.od || {}; const nd = el.value; ui.sheet = { t: 'day', d: nd, draft: dayEntries(nd), pd, od, photoOnly: o.photoOnly, photo: (nd in pd) ? pd[nd] : undefined, ocr: od[nd] || null }; render(); return; }
    if (k.startsWith('dd:')) { const [, i, key] = k.split(':'); const e = ui.sheet && ui.sheet.draft[+i]; if (!e) return;
      if (key === 'subjectId' && el.value === '__new') { const nm = (e.code || '').trim().replace(/\s+/g, ' '); if (!nm) { render(); return; }
        let sb = subjects().find(x => (x.name || '').trim().toLowerCase() === nm.toLowerCase());
        if (!sb) { sb = { id: L.uid(), name: nm, shortName: '', code: '', faculty: '', credits: 0, sem: state.sem }; state.subjects.push(sb); }
        e.subjectId = sb.id; (state.codeMap = state.codeMap || {})[normCode(e.code)] = sb.id; save(); toast('Added ' + sb.name); render(); return; }
      if (key === 'subjectId' && el.value && ui.sheet.err === 'unset' && ui.sheet.draft.filter(x => x !== e && !x.subjectId).length === 0) ui.sheet.err = '';
      if (key === 'subjectId' && el.value) { e.subjectId = el.value; if (e.code) { (state.codeMap = state.codeMap || {})[normCode(e.code)] = el.value; L.addAlias(state, el.value, e.code); save(); } render(); return; }
      e[key] = el.value; if (key === 'start' && el.value && (!e.end || e.end <= el.value)) { e.end = L.endFrom(el.value); const box = root.querySelector(`[data-in="dd:${i}:end"]`); if (box) box.value = e.end; } if (ui.sheet.err === 'time' || ui.sheet.err === 'timeEmpty') { ui.sheet.err = ''; ui.sheet.errRow = -1; const m = root.querySelector('dialog [data-err]'); if (m) m.remove(); root.querySelectorAll('dialog .sa-need').forEach(x => { x.classList.remove('sa-need'); x.removeAttribute('aria-invalid'); }); } return; }
    if (k === 'dayPhotoStart') { const f = el.files && el.files[0]; if (!f) return; const d0 = el.dataset.d || tomorrow(); processPhoto(f).then(u => { ui.sheet = { t: 'day', d: d0, draft: dayEntries(d0), photo: u }; ui.fab = false; render(); startOcr(f, ui.sheet); }).catch(e => toast(e && e.code === 'photo-too-big' ? PHOTO_TOO_BIG : 'Could not read that photo', false, e && e.code === 'photo-too-big')); return; }
    if (k === 'timetablePhoto') { const f = el.files && el.files[0]; if (!f) return; processPhoto(f).then(u => { const d = tomorrow(); ui.sheet = { t: 'day', d, draft: dayEntries(d), photo: u }; render(); startOcr(f, ui.sheet); }).catch(e => toast(e && e.code === 'photo-too-big' ? PHOTO_TOO_BIG : 'Could not read that photo', false, e && e.code === 'photo-too-big')); return; }
    if (k === 'dayPhoto') { if (e.type === 'input') return; const f = el.files && el.files[0]; if (!f) return; processPhoto(f).then(u => { if (ui.sheet && ui.sheet.t === 'day') { ui.sheet.photo = u; const pd = ui.sheet.pd || (ui.sheet.pd = {}); pd[ui.sheet.d] = u; render(); startOcr(f, ui.sheet); } }).catch(e => toast(e && e.code === 'photo-too-big' ? PHOTO_TOO_BIG : 'Could not read that photo', false, e && e.code === 'photo-too-big')); return; }
    if (k === 'target') { state.target = Math.max(40, Math.min(90, +el.value)); save(); const sl = el.closest('.sa-slider'); sl.style.setProperty('--p', (state.target - 40) / 50); const tv = root.querySelector('.tgv'); if (tv) tv.innerHTML = `${state.target}<small>%</small>`; const o = root.querySelector('#calc-out'); if (o) o.innerHTML = calcOut(); return; }
    if (k.startsWith('calc.')) { const key = k.slice(5); ui.calc[key] = el.value; if (key === 'subj') { render(); return; } const o = root.querySelector('#calc-out'); if (!o) return; if (key === 'remain' || key === 'p' || key === 'q') { const tmp = document.createElement('div'); tmp.innerHTML = calcOut(); ['#sim-note', '#ach-note'].forEach(sel => { const live = o.querySelector(sel); const fresh = tmp.querySelector(sel); if (live && fresh) live.innerHTML = fresh.innerHTML; }); return; } o.innerHTML = calcOut(); return; }
    if (k === 'marksSubj') { ui.marksSubj = el.value; render(); return; }
    if (k.startsWith('course:')) { const [, id, key] = k.split(':'); const c = state.gpa.courses.find(x => x.id === id); if (!c) return; c[key] = key === 'name' ? el.value : (el.value === '' ? '' : +el.value); save(); const o = root.querySelector('#gpa-out'); if (o) o.innerHTML = gpaResults(); if (ui.gpaMode === 1) { const row = el.closest('.sa-row'); const pv = row && row.querySelector('.gpa-prev'); if (pv) { const tot = L.courseTotal(c); const mx = L.courseMax(c); if (tot > 0 && mx > 0) { const gr = L.gradeFor(state.grades, L.coursePercent(c, tot)); pv.innerHTML = `<span class="sa-chip">${tot} / ${mx} \u00b7 ${gr.label} \u00b7 ${gr.point}</span>`; } else pv.innerHTML = ''; } } return; }
    if (k === 'restoreFile') { const f = el.files && el.files[0]; if (!f) return; const rd = new FileReader(); el.value = ''; rd.onload = async () => { try { const o = JSON.parse(rd.result); if (o && o.addSubjectsOnly === true) { toast(addSubjectsFrom(o)); save(); render(); return; } if (!L.isBackup(o)) throw new Error('not a backup'); const have = Object.keys(state.records).length; if (!have && !state.slots.length && !Object.keys(state.days).length) { await applyRestore(o); return; }
      const inc = Object.keys(o.records).length; ui.sheet = { t: 'confirm', act: 'restore', payload: o, title: 'Replace your data?', msg: `This device has ${have} marked lecture${have === 1 ? '' : 's'}. The backup has ${inc}. Restoring replaces everything here.` }; render(); } catch (err) { toast('That file is not a valid backup'); } }; rd.readAsText(f); }
  }
  async function applyRestore(o) {
    state = L.migrate(o); const np = await restorePhotos(o);
    toast(np ? `Backup restored, ${np} photo${np > 1 ? 's' : ''}` : 'Backup restored'); save(); render();
  }
  // A file marked addSubjectsOnly only adds the subjects it lists. Nothing that is already saved is changed or removed.
  function addSubjectsFrom(o) {
    const have = state.subjects.filter(s => s.sem === state.sem); let n = 0;
    (Array.isArray(o.subjects) ? o.subjects : []).forEach(x => {
      const name = String(x && x.name || '').trim(); if (!name) return;
      const dup = have.some(s => (x.code && normCode(s.code) === normCode(x.code)) || normCode(s.name) === normCode(name));
      if (dup) return;
      const sb = { id: L.uid(), name, shortName: String(x.shortName || ''), code: String(x.code || ''), faculty: String(x.faculty || ''), credits: +x.credits || 0, sem: state.sem };
      if (+x.maxInternal > 0) sb.maxInternal = +x.maxInternal;
      if (+x.maxExternal > 0) sb.maxExternal = +x.maxExternal;
      state.subjects.push(sb); have.push(sb); n++;
    });
    return n ? `Added ${n} subject${n === 1 ? '' : 's'}` : 'Those subjects are already there';
  }
  function focusErr() { requestAnimationFrame(() => { const e = root.querySelector('dialog [data-err]'); if (e) e.scrollIntoView({ block: 'center', behavior: 'smooth' }); }); }
  // A photo read when no subject is saved yet creates the subjects it names, so the sheet can be saved.
  function autoSubjectsFromRows(rows) {
    const made = [];
    rows.forEach(row => {
      if (row.subjectId) return;
      const raw = String(row.code || '').trim();
      const cls = state.profile === 'other' ? null : L.SEM4_SUBJECTS.find(x => x[2] === classCodeFor(raw));
      const code = cls ? cls[2] : ((raw.match(/^\d{2,3}/) || [])[0] || raw);
      let sb = state.subjects.find(x => normCode(x.code) === normCode(code) && x.sem === state.sem);
      if (!sb) {
        const name = cls ? cls[0] : (raw.replace(/^\d{2,3}\s*/, '').replace(/^[-.:\s]+/, '').trim() || ('Subject ' + code));
        sb = { id: L.uid(), name, shortName: cls ? cls[1] : '', code, faculty: '', credits: cls ? cls[3] : 0, sem: state.sem };
        if (cls) { sb.maxInternal = cls[4]; sb.maxExternal = cls[5]; sb.maxMarks = cls[6]; }
        state.subjects.push(sb); made.push(name);
        if (!gpaRowFor(name)) state.gpa.courses.push(planRowFor(name, sb));
      }
      row.subjectId = sb.id; row.how = 'made';
    });
    return made;
  }
  // The report file is made by the browser's own print-to-PDF: the pages are laid out in
  // print-report.html at A4, the live state is handed in, and the print sheet turns it into a PDF.
  // The hidden frame keeps the app on screen behind the sheet. If a browser refuses to print a
  // frame, the same page opens in a tab and prints itself.
  let reportFrame = null;
  async function exportReport(kind) {
    const card = kind === 'summary' ? 'summary' : 'teacher';
    try { sessionStorage.setItem('sa-print', JSON.stringify({ ...state, today: L.ymd(new Date()) })); }
    catch (err) { toast('Could not prepare the report'); return; }
    if (reportFrame) reportFrame.remove();
    const frame = document.createElement('iframe');
    reportFrame = frame;
    frame.setAttribute('aria-hidden', 'true');
    frame.setAttribute('title', 'Report pages');
    frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:210mm;height:297mm;border:0;visibility:hidden';
    frame.src = `print-report.html?card=${card}`;
    document.body.append(frame);
    const ok = await new Promise(res => {
      const t0 = Date.now();
      const tick = () => {
        const d = frame.contentDocument;
        if (d && d.documentElement && d.documentElement.dataset.ready === '1') return res(true);
        if (Date.now() - t0 > 12000) return res(false);
        setTimeout(tick, 120);
      };
      tick();
    });
    if (!ok) { frame.remove(); reportFrame = null; toast('The report did not load. Try again.'); return; }
    try { await frame.contentDocument.fonts.ready; } catch (err) {}
    await new Promise(r => setTimeout(r, 200));
    let opened = false;
    try { frame.contentWindow.focus(); frame.contentWindow.print(); opened = true; } catch (err) { opened = false; }
    if (!opened) { frame.remove(); reportFrame = null; window.open(`print-report.html?card=${card}&auto=1`, '_blank'); }
    ui.repState = 'ready';
    render();
  }

  function startOcr(file, sh) {
    const key = file.name + '|' + file.size + '|' + file.lastModified; if (sh.ocrKey === key && sh.ocr && sh.ocr.state === 'reading') return; sh.ocrKey = key; const run = sh.ocrRun = (sh.ocrRun || 0) + 1;
    sh.ocr = { state: 'reading', pct: 0 }; const atD = sh.d; (sh.od || (sh.od = {}))[atD] = sh.ocr; render();
    readPhoto(file, subjects(), state.codeMap || {}, (st, p) => { if (ui.sheet === sh && sh.ocr && sh.ocr.state === 'reading') { const pct = Math.round(p * 100); if (pct !== sh.ocr.pct) { sh.ocr.pct = pct; render(); } } }).then(r => {
      if (ui.sheet !== sh || sh.ocrRun !== run) return;
      if (!r.rows.length) { sh.ocr = { state: 'done', msg: 'No lectures found in this photo. Add them by hand.' }; (sh.od || (sh.od = {}))[sh.d] = sh.ocr; render(); return; }
      const madeSubs = subjects().length ? [] : autoSubjectsFromRows(r.rows);
      if (r.date && r.date !== sh.d) { const pd = sh.pd || (sh.pd = {}); if (atD in pd) { pd[r.date] = pd[atD]; delete pd[atD]; } sh.d = r.date; }
      sh.draft = r.rows.map(x => ({ subjectId: x.subjectId, start: x.start, end: x.end, code: x.code }));
      const un = r.rows.filter(x => !x.subjectId).length;
      sh.ocr = { state: 'done', msg: `Read ${r.rows.length} lecture${r.rows.length === 1 ? '' : 's'}${r.date ? ' for ' + shortDate(r.date) : ', no date found'}.${madeSubs.length ? ' Added ' + madeSubs.length + ' subject' + (madeSubs.length === 1 ? '' : 's') + ' from the sheet.' : ''}${un ? ' Pick the subject for ' + un + ' marked below.' : ''}${r.unreadable ? ' ' + r.unreadable + ' could not be read.' : ''} Check everything, then save.` }; (sh.od || (sh.od = {}))[sh.d] = sh.ocr;
      render();
    }).catch(() => { if (ui.sheet === sh) { sh.ocr = { state: 'done', msg: 'Could not read this photo. Reading needs internet the first time. Add lectures by hand.' }; (sh.od || (sh.od = {}))[sh.d] = sh.ocr; render(); } });
  }
  function onSubmit(e) {
    const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault();
    const fd = new FormData(f); const g = k => (fd.get(k) ?? '').toString().trim(); const kind = f.dataset.form; const today = todayFn();
    if (kind === 'day') { const sh = ui.sheet; const d = sh.d; const nUnset = sh.draft.filter(e => !e.subjectId).length; if (nUnset) { sh.err = 'unset'; render(); focusErr(); return; } const miss = sh.draft.findIndex(e => !e.start || !e.end); if (miss > -1) { sh.err = 'timeEmpty'; sh.errRow = miss; render(); focusErr(); return; } const bad = sh.draft.find(e => !e.subjectId || !e.start || !e.end || e.end <= e.start); if (bad) { sh.err = 'time'; render(); focusErr(); return; } const dupe = sh.draft.find((e, i) => e.subjectId && sh.draft.findIndex(x => x.subjectId === e.subjectId && x.start === e.start && x.end === e.end) !== i); if (dupe) { sh.err = 'dupe'; sh.errDupe = dupe; render(); focusErr(); return; } sh.err = '';
      const rows = sh.draft.map(({ id, subjectId, start, end, room }) => room ? { id, subjectId, start, end, room } : { id, subjectId, start, end });
      const prop = state.useWeekly && d >= today && rows.length > 0;
      if (prop) { L.propagateDayPlan(state, d, rows); L.clearDayPlan(state, d); }
      else if (rows.length) L.setDayPlan(state, d, rows); else L.clearDayPlan(state, d);
      { const lecs = L.lecturesOn(state, d); sh.draft.forEach(e => { if (e.mark === undefined) return; const l = lecs.find(x => x.subjectId === e.subjectId && x.start === e.start && x.end === e.end); if (l) L.setStatus(state, l, e.mark); }); }
      { const pd = sh.pd || {}; const ks = Object.keys(pd); if (ks.length) { ks.forEach(k => { const v = pd[k]; if (typeof v === 'string') { pcache[k] = v; photos.put(k, v).catch(() => {}); L.setDayPhoto(state, k, true); } else { pcache[k] = null; photos.del(k).catch(() => {}); L.setDayPhoto(state, k, false); } }); } else if (typeof sh.photo === 'string') { pcache[d] = sh.photo; photos.put(d, sh.photo).catch(() => {}); L.setDayPhoto(state, d, true); } else if (sh.photo === null) { pcache[d] = null; photos.del(d).catch(() => {}); L.setDayPhoto(state, d, false); } }
      if (state.tour === 'day' && d === todayFn() && rows.length) state.tour = 'mark';
      ui.sheet = null; ui.day = d; ui.tab = 'today'; toast(prop ? `Updated from ${shortDate(d).replace(/^\S+ /, '')}` : `Saved ${shortDate(d)}`); }
    if (kind === 'subject') { const o = { name: g('name'), shortName: g('shortName'), code: g('code'), faculty: g('faculty'), credits: +g('credits') || 0, sem: g('sem') || state.sem }; const formErr = m => { let e = f.querySelector('[data-err]'); if (!e) { e = document.createElement('p'); e.className = 'sa-note bad'; e.setAttribute('role', 'alert'); e.dataset.err = '1'; f.querySelector('.sa-pa').before(e); } e.textContent = m; }; if (!o.name) { const ni = f.querySelector('[name=name]'); if (ni) { ni.value = ''; ni.focus(); } formErr('Enter a subject name. Spaces alone are not a name.'); return; } const same = state.subjects.filter(x => x.sem === o.sem && x.id !== f.dataset.id); if (same.some(x => (x.name || '').trim().toLowerCase() === o.name.toLowerCase())) { formErr('A subject named "' + o.name + '" already exists in this semester.'); return; } if (o.code && same.some(x => (x.code || '').trim().toLowerCase() === o.code.toLowerCase())) { formErr('The code "' + o.code + '" is already used by another subject in this semester.'); return; } const oldS = f.dataset.id ? subj(f.dataset.id) : null; const oldName = oldS ? oldS.name : ''; const extraAlias = (g('newAlias') || '').trim(); let madeS = oldS; if (oldS) Object.assign(oldS, o); else { madeS = { id: L.uid(), ...o }; state.subjects.push(madeS); } if (extraAlias) { const sid = oldS ? oldS.id : state.subjects[state.subjects.length - 1].id; L.addAlias(state, sid, extraAlias); } if (oldS) { if (normName(oldName) !== normName(o.name)) { const row = gpaRowFor(oldName); if (row) row.name = o.name; } } else if (!gpaRowFor(o.name)) { state.gpa.courses.push(planRowFor(o.name, madeS)); } ui.sheet = null; }
    if (kind === 'slot') { const o = { subjectId: g('subjectId'), dow: +g('dow'), start: g('start'), end: g('end'), room: g('room'), faculty: g('faculty') }; if (o.start && !o.end) o.end = L.endFrom(o.start); if (!o.subjectId || !o.start || !o.end) return; if (o.end <= o.start) { toast('End time must be after start time'); return; } { const hit = overlapSlot(o.dow, o.start, o.end, f.dataset.id, today); if (hit) { let e = f.querySelector('[data-err]'); if (!e) { e = document.createElement('p'); e.className = 'sa-note bad'; e.setAttribute('role', 'alert'); e.dataset.err = '1'; f.querySelector('.sa-pa').before(e); } e.textContent = 'This clashes with ' + subjName(hit.subjectId) + ', ' + t12(hit.start) + ' to ' + t12(hit.end) + ', on ' + DAYS_LONG[o.dow] + '. Change the time or day. Overlapping lectures can\'t be added.'; return; } } if (f.dataset.id) L.editSlot(state, f.dataset.id, o, today); else state.slots.push({ id: L.uid(), ...o, from: today, to: null }); ui.ttDay = o.dow; ui.sheet = null; }
    if (kind === 'chgtime') { const key = f.dataset.id; const l = find(key); const formErr = m => { let e = f.querySelector('[data-err]'); if (!e) { e = document.createElement('p'); e.className = 'sa-note bad'; e.setAttribute('role', 'alert'); e.dataset.err = '1'; f.querySelector('.sa-pa').before(e); } e.textContent = m; }; if (!l) { ui.sheet = null; save(); render(); return; } const sid = g('subjectId'); const start = g('start'), end = g('end') || L.endFrom(start); if (!sid || !subj(sid)) { formErr('Pick a subject.'); return; } if (!start || !end) return; if (end <= start) { formErr('End time must be after start time.'); return; } const hit = timeClash(l.date, key, start, end); if (hit) { formErr('This clashes with ' + subjName(hit.subjectId) + ', ' + t12(hit.start) + ' to ' + t12(hit.end) + ', on ' + shortDate(l.date) + '. Change the time or the day. Overlapping lectures can\'t be added.'); return; } const movedSub = sid !== l.subjectId; const movedTime = start !== l.start || end !== (l.end || ''); applyTimeChange(key, sid, start, end); ui.sheet = null; toast(movedSub && movedTime ? 'Changed to ' + pickName(subj(sid)) + ', ' + t12(start) + ' to ' + t12(end) : movedSub ? 'Moved to ' + pickName(subj(sid)) : movedTime ? 'Time changed to ' + t12(start) + ' to ' + t12(end) : 'Nothing changed'); }
    if (kind === 'dup') { const days = DAYS.map((_, i) => i).filter(i => fd.get('d' + i)); if (!days.length) { toast('Pick at least one day'); return; } { const src = state.slots.find(x => x.id === f.dataset.id); const clash = src && days.map(i => ({ i, hit: overlapSlot(i, src.start, src.end, null, today) })).find(c => c.hit); if (clash) { toast('Clash: ' + subjName(clash.hit.subjectId) + ' on ' + DAYS_LONG[clash.i] + '. Not added.'); return; } } L.duplicateSlot(state, f.dataset.id, days, today); ui.sheet = null; toast(`Added to ${days.length} day${days.length > 1 ? 's' : ''}`); }
    if (kind === 'extra') { const date = g('date'); const sid = g('subjectId'); if (!date || !sid) return; const st = g('start'), en = g('end') || L.endFrom(st); if (L.lecturesOn(state, date).some(l => l.subjectId === sid && (l.start || '') === st && (l.end || '') === en)) { let e = f.querySelector('[data-err]'); if (!e) { e = document.createElement('p'); e.className = 'sa-note bad'; e.setAttribute('role', 'alert'); e.dataset.err = '1'; f.querySelector('.sa-pa').before(e); } e.textContent = subjName(sid) + ', ' + t12(st) + (en ? ' to ' + t12(en) : '') + ', is already on ' + shortDate(date) + '.'; return; } state.records[`${date}|x${L.uid()}`] = { date, slotId: null, subjectId: sid, start: st, end: en, room: '', status: g('status') }; ui.sheet = null; ui.calSel = date; }
    if (kind === 'holiday') { const date = g('date'); const subs = subjects(); let n = 0; L.lecturesOn(state, date).filter(l => subs.some(s => s.id === l.subjectId)).forEach(l => { L.setStatus(state, l, 'holiday'); n++; }); ui.sheet = null; toast(n ? `${n} lecture${n > 1 ? 's' : ''} marked holiday` : 'No lectures on that date'); }
    if (kind === 'rule') { const slabs = []; for (let i = 0; i < 20; i++) { const a = g('from' + i), b = g('marks' + i); if (a !== '' && b !== '') slabs.push({ from: +a, marks: +b }); } const rule = { max: +g('max') || 0, minElig: +g('minElig') || 0, slabs }; const s = f.dataset.sid ? subj(f.dataset.sid) : null; if (s) s.rule = fd.get('useDefault') ? null : rule; else state.rule = rule; ui.sheet = null; }
    if (kind === 'prev') { state.gpa.prev.push({ id: L.uid(), name: g('name'), sgpa: +g('sgpa'), credits: +g('credits') }); ui.sheet = null; }
    if (kind === 'settings') { state.target = Math.max(40, Math.min(90, +g('target') || 75)); state.semEnd = g('semEnd'); state.dayStart = g('dayStart') || dayStart(); state.grades = state.grades.map((x, i) => ({ label: g('gl' + i) || x.label, point: +g('gp' + i), min: +g('gm' + i) })); const ns = g('newSem'); if (ns) { const s = { id: L.uid(), name: ns }; state.semesters.push(s); state.sem = s.id; } else state.sem = g('sem') || state.sem; toast('Settings saved'); }
    save(); render();
  }
  (function () { let tm = null, sx = 0, sy = 0; const clear = () => { clearTimeout(tm); tm = null; };
    const copy = (el) => { const l = siteLink(); const done = () => { clearTimeout(el._t); let p = el.querySelector('.sa-copied'); if (!p) { p = document.createElement('span'); p.className = 'sa-copied'; p.textContent = 'Copied'; el.appendChild(p); } el._t = setTimeout(() => p.remove(), 1400); if (navigator.vibrate) try { navigator.vibrate(12); } catch (_) {} }; const fb = () => { const ta = document.createElement('textarea'); ta.value = l; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (_) {} ta.remove(); }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(l).then(done, fb); else fb(); };
    root.addEventListener('pointerdown', e => { const el = e.target.closest('[data-hold="copyLink"]'); if (!el) return; sx = e.clientX; sy = e.clientY; clear(); tm = setTimeout(() => { tm = null; copy(el); }, 500); });
    root.addEventListener('pointermove', e => { if (tm && (Math.abs(e.clientX - sx) > 10 || Math.abs(e.clientY - sy) > 10)) clear(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => root.addEventListener(t, clear));
    root.addEventListener('contextmenu', e => { if (e.target.closest('[data-hold="copyLink"]')) e.preventDefault(); });
    // Keep a focused field (and its answer) above the on-screen keyboard, and hide the + button while typing.
    root.addEventListener('focusin', e => { const f = e.target.closest && e.target.closest('input,select,textarea'); if (!f || !matchMedia('(max-width: 899px)').matches) return; root.classList.add('sa-kb'); setTimeout(() => { if (document.activeElement === f || f.contains(document.activeElement)) f.scrollIntoView({ block: 'center' }); }, 320); });
    root.addEventListener('focusout', e => { const f = e.target.closest && e.target.closest('input,select,textarea'); if (f) root.classList.remove('sa-kb'); });
    if (window.visualViewport) window.visualViewport.addEventListener('resize', () => { const a = document.activeElement; if (a && root.contains(a) && a.closest && a.closest('input,select,textarea') && matchMedia('(max-width: 899px)').matches) setTimeout(() => a.scrollIntoView({ block: 'center' }), 60); });
  })();
  // Android Chrome drops the click when a press is held past about half a second. Treat a still press that ends on the same control as a tap.
  { let t = null, lastClick = 0; const hit = n => n && n.closest && n.closest('button, summary, [data-act]');
    document.addEventListener('click', () => { lastClick = Date.now(); }, true);
    document.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch' || !e.isPrimary) { t = null; return; } const el = hit(e.target); t = el && !el.closest('[data-hold]') ? { el, x: e.clientX, y: e.clientY } : null; }, true);
    document.addEventListener('pointermove', e => { if (t && Math.hypot(e.clientX - t.x, e.clientY - t.y) > 10) t = null; }, true);
    document.addEventListener('pointercancel', () => { t = null; }, true);
    document.addEventListener('pointerup', e => { if (!t || e.pointerType !== 'touch') return; const s = t; t = null; const el = hit(e.target); if (el !== s.el || el.disabled) return; const up = Date.now(); setTimeout(() => { if (lastClick < up && document.contains(el)) el.click(); }, 120); }, true);
  }
  root.addEventListener('click', onClick); root.addEventListener('input', onInput); root.addEventListener('change', e => { if (e.target.matches('select[data-in], input[type=file][data-in]')) onInput(e); }); root.addEventListener('submit', onSubmit);
  window.addEventListener('resize', () => placePills());
  if (opts.sharedFile && !sampleMode) processPhoto(opts.sharedFile).then(u => { ui.tab = 'timetable'; ui.sheet = { t: 'day', d: tomorrow(), draft: dayEntries(tomorrow()), photo: u }; render(); startOcr(opts.sharedFile, ui.sheet); }).catch(e => toast(e && e.code === 'photo-too-big' ? PHOTO_TOO_BIG : 'Could not read the shared photo', false, e && e.code === 'photo-too-big'));
  const seeded = seedPlanFromSubjects(); const filled = fillMarks(); if (seeded || filled) save();
  // Opened from an installed app to finish signing in: land on Settings with the card in view.
  if (/[?&]signin=1/.test(location.search) && !needsSetup()) {
    ui.tab = 'settings';
    render();
    setTimeout(() => { const el = root.querySelector('[data-act="syncSignIn"]'); if (el) el.scrollIntoView({ block: 'center' }); }, 400);
  }
  { const sp = new URLSearchParams(location.search).get('subject'); if (sp && state.subjects.some(s => s.id === sp)) { ui.subj = sp; ui.tab = 'subjects'; } }
  // A comparison link carries the friend's snapshot in the fragment, which never leaves the phone.
  // Nothing is stored until they tap Compare.
  { const h = location.hash || ''; if (/cmp=/.test(h)) { const r = CMP.parsePayload(h); if (r.ok) { ui.cmpPending = r.peer; ui.tab = 'tools'; ui.tools = 'compare'; } else if (r.reason === 'version') { ui.tab = 'tools'; ui.tools = 'compare'; ui.cmpMsg = 'That link is from a newer SmartAttend. Ask them to update it.'; } } }
  document.addEventListener('visibilitychange', () => { if (document.hidden) checkReminders(); });
  try { navigator.serviceWorker.addEventListener('message', e => { const id = e.data && e.data.subject; if (id && state.subjects.some(s => s.id === id)) { ui.subj = id; ui.tab = 'subjects'; render(); } }); } catch (e) {}
  // The installed app and a browser tab share storage: take the other one's save instead of overwriting it.
  window.addEventListener('storage', e => { if (e.key !== 'smartattend.v1' || sampleMode) return; state = readRealState(); ui.undo = null; if (!ui.sheet) render(); });
  // A phone keeps the app open overnight: move "today" forward when it comes back.
  let seenDay = todayFn();
  document.addEventListener('visibilitychange', () => { const now = todayFn(); if (document.hidden || now === seenDay) return; if (ui.day === seenDay) ui.day = now; if (ui.calSel === seenDay) { ui.calSel = now; ui.calMonth = now.slice(0, 7); } ui.ttDay = L.dow(now); ui.undo = null; seenDay = now; if (!ui.sheet) render(); });
  setNotifFlag(notifOn());
  setTimeout(checkReminders, 1200);
  // ---- one-time Share Your Journey intro -------------------------------------------
  // His call, 20 Dec 7:23pm: the intro he picked from the five options, built to match the
  // renders. It shows once per device, only to someone who already has numbers recorded, and
  // either choice retires it for good. It is appended after the first paint so it can never
  // hold the app up, and its motion is CSS only.
  const INTRO_KEY = 'smartattend.intro.v1';
  function journeyFigures() {
    const recs = Object.values(state.records || {});
    const ordered = [...recs].sort((a, b) => (a.date === b.date ? String(a.start || '').localeCompare(String(b.start || '')) : a.date.localeCompare(b.date)));
    let classes = 0, run = 0, best = 0;
    const days = new Set();
    for (const r of ordered) {
      if (r.status === 'present') { classes += 1; days.add(r.date); run += 1; if (run > best) best = run; }
      else if (r.status === 'absent') run = 0;
    }
    return { classes, days: days.size, best };
  }
  function showJourneyIntro() {
    let seen = null;
    try { seen = localStorage.getItem(INTRO_KEY); } catch (e) { return; }
    if (seen || state.tour || needsSetup() || startOpen || ui.splash || ui.sheet || sampleMode) return;
    if (document.querySelector('.sa-nudge') || document.querySelector('.sa-setup')) return;
    const f = journeyFigures();
    if (!f.classes) return;
    const mark = () => { try { localStorage.setItem(INTRO_KEY, '1'); } catch (e) {} };
    const el = document.createElement('div');
    el.className = 'sa sa-intro';
    el.setAttribute('data-theme', state.theme === 'night' ? 'night' : 'light');
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'sa-intro-h');
    el.innerHTML = `
      <div class="sa-intro-scrim"></div>
      <div class="sa-intro-card">
        <p class="sa-intro-eyebrow">Your numbers</p>
        <h2 class="sa-intro-h" id="sa-intro-h">${f.classes} ${f.classes === 1 ? 'class' : 'classes'} is already a story</h2>
        <div class="sa-intro-strip">
          <div><b>${f.classes}</b><span>Classes</span></div>
          <div><b>${f.days}</b><span>Days</span></div>
          <div><b>${f.best}</b><span>Best streak</span></div>
        </div>
        <p class="sa-intro-line">Turn them into a card for your story, status or snap.</p>
        <button type="button" class="sa-intro-go">See my card</button>
        <button type="button" class="sa-intro-not">Not now</button>
      </div>`;
    document.body.append(el);
    el.querySelector('.sa-intro-card').setAttribute('tabindex', '-1');
    requestAnimationFrame(() => el.classList.add('on'));
    const go = el.querySelector('.sa-intro-go');
    const not = el.querySelector('.sa-intro-not');
    const close = () => { mark(); el.classList.remove('on'); setTimeout(() => el.remove(), 240); };
    go.addEventListener('click', () => { mark(); el.remove(); openJourneyLazy({ state, subjects: subjects(), today: todayFn() }); });
    not.addEventListener('click', close);
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    el.querySelector('.sa-intro-card').focus({ preventScroll: true });
  }
  setTimeout(showJourneyIntro, 600);

  render();
  if (unreadable) toast('Saved data could not be read. A copy was kept on this device.');
  return { state: () => state, ui, render };
                                                                                                                                                                                                                                                                                                                                                                                                                                                       }
