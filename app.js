import * as L from './logic.js';
import { qrcode } from './qr.js';
import { normCode, readPhoto, classCodeFor } from './ocr.js';
import { SITE_URL } from './config.js';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAYS_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICON = {
  today: '<path d="M4 5h16v14H4zM4 9h16M8 3v4M16 3v4M8 14l2.5 2.5L16 12"/>', calendar: '<path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5M8 14h2M12 14h2M16 14h.01M8 17h2"/>',
  book: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M12 12h2M16 12h.01M8 16h2M12 16h2M16 16h.01"/>', gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>', moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  note: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5h6M9 12.5l2 2 4-4"/>', plus: '<path d="M12 5v14M5 12h14"/>', chevL: '<path d="M15 5l-7 7 7 7"/>', chevR: '<path d="M9 5l7 7-7 7"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  image: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
  download: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', share: '<path d="M12 15V4M8 8l4-4 4 4M6 12v7h12v-7"/>',
  qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2M18 14h2M14 18h2M18 18h2M14 20h.01"/>',
  logo: '<path d="M4 13l5 5L20 6"/>',
  trash: '<path d="M4 7h16"/><path d="M9.5 7V5.2A1.2 1.2 0 0 1 10.7 4h2.6a1.2 1.2 0 0 1 1.2 1.2V7"/><path d="M6.6 7l.7 12.1A1.9 1.9 0 0 0 9.2 21h5.6a1.9 1.9 0 0 0 1.9-1.9L17.4 7"/><path d="M10.4 11v6M13.6 11v6"/>'
};
const ic = (n, w = 22) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;
/* logo preview variant F: oxblood in light, peach in dark. Swap these two files to change the marks. */
const MARK_SRC = { paper: 'icons/mark-oxblood.svg', night: 'icons/mark-dark.svg' };
const mkImg = (src, sz, cls) => '<img class="sa-mark-img ' + cls + '" src="' + src + '" width="' + sz + '" height="' + sz + '" alt="" decoding="sync" style="width:' + sz + 'px;height:' + sz + 'px">';
const mkMark = (sz, th) => mkImg(MARK_SRC[th] || MARK_SRC.paper, sz, 'sa-mark-on');
const MARK_HDR = mkImg(MARK_SRC.paper, 32, 'sa-mark-light') + mkImg(MARK_SRC.night, 32, 'sa-mark-dark');
const MARK_SPLASH = th => mkMark(72, th);
const tick = '<span class="tick"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>';
const cross = '<span class="cross"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></span>';
const n1 = L.fmtPct;
const fmtInf = v => (v === Infinity ? 'Not reachable' : String(v));
const t12 = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${L.pad(m)} ${h < 12 ? 'am' : 'pm'}`; };
const dmy = d => !d ? '' : d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4);
const longDate = d => `${DAYS[L.dow(d)]}, ${dmy(d)}`;
const shortDate = d => dmy(d);

// Shrink a picked or shared photo so it stays small enough to keep on the device.
export function processPhoto(file, max = 1400) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file); const img = new Image();
    img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); resolve(c.toDataURL('image/jpeg', 0.8)); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')); };
    img.src = url;
  });
}
const memPhotos = () => { const m = new Map(); return { get: async d => m.get(d) || null, put: async (d, u) => { m.set(d, u); }, del: async d => { m.delete(d); } }; };

export function mount(root, storage, opts = {}) {
  root.style.setProperty('--sa-wave-img', `url("data:image/svg+xml;base64,${btoa("<svg xmlns='http://www.w3.org/2000/svg' width='20' height='10' viewBox='0 0 20 10'><path d='M-10 5 Q-5 0 0 5 T10 5 T20 5 T30 5' fill='none' stroke='black' stroke-width='4' stroke-linecap='butt'/></svg>")}")`);
  const todayFn = opts.today ? () => opts.today : () => L.ymd(new Date());
  let state;
  try { const raw = storage.load(); state = raw ? L.migrate(JSON.parse(raw)) : L.newUserState(); } catch (e) { state = L.newUserState(); }
  const ui = { tab: opts.tab || 'today', day: todayFn(), calMonth: todayFn().slice(0, 7), calSel: todayFn(), calView: 'grid', calFilter: 'all', ttDay: L.dow(todayFn()), tools: 'attendance', gpaMode: 1, subj: null, sheet: null, fab: false, more: null, confirm: null, calc: { subj: 'all', manual: false, a: 30, c: 40, p: 3, q: 1, remain: '' }, marksSubj: 'all', toast: '', backupText: false, sec: { grades: false, rule: false, backup: false, data: false }, splash: !opts.noSplash };
  const photos = opts.photos || memPhotos(); const pcache = {}; const loadPhoto = d => { if (d in pcache) return; pcache[d] = null; photos.get(d).then(u => { if (u) { pcache[d] = u; render(); } }).catch(() => {}); };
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

  const save = () => { try { storage.save(JSON.stringify(state)); } catch (e) { toast('Could not save in this browser'); } };
  const hideToast = () => { clearTimeout(toast.t); const d = root.querySelector('.sa-toast'); if (!d || d.classList.contains('is-out')) { ui.toast = ''; return; } d.classList.add('is-out'); clearTimeout(toast.o); toast.o = setTimeout(() => { ui.toast = ''; paintToast(); }, 200); };
  const toast = msg => { clearTimeout(toast.t); clearTimeout(toast.o); const live = root.querySelector('.sa-toast'); if (msg === ui.toast && live && !live.classList.contains('is-out')) { toast.t = setTimeout(hideToast, 2600); return; } ui.toast = msg; paintToast(); toast.t = setTimeout(hideToast, 2600); };
  const paintToast = () => { const old = root.querySelector('.sa-toast'); const host = root.querySelector('.sa'); if (!ui.toast || !host) { if (old) old.remove(); return; } if (old && old.dataset.msg === ui.toast && !old.classList.contains('is-out')) return; if (old) old.remove(); const d = document.createElement('div'); d.className = 'sa-toast'; d.setAttribute('role', 'status'); d.dataset.msg = ui.toast; d.textContent = ui.toast; host.appendChild(d); };
  const subjects = () => state.subjects.filter(s => s.sem === state.sem);
  // Subjects feed the Plan tab: one plan row per subject name, matched loosely so a rename does not duplicate.
  const normName = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const gpaRowFor = name => (state.gpa.courses || []).find(c => normName(c.name) === normName(name));
  const planRowFor = name => ({ id: L.uid(), name, credits: '', maxInternal: '', maxExternal: '', expInternal: 0, expExternal: 0 });
  const seedPlanFromSubjects = () => { if (!state.gpa || state.gpa.seedSubjects) return false; state.gpa.seedSubjects = 1; subjects().forEach(s => { const n = String((s && s.name) || '').trim(); if (!n || gpaRowFor(n)) return; state.gpa.courses.push(planRowFor(n)); }); return true; };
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
  const semName = () => (state.semesters.find(s => s.id === state.sem) || {}).name || 'Semester';

  /* ---------- share card ---------- */
  const SHARE_STYLES = {
    colorful: { bg: '#F4EFE6', ink: '#2B1D14', soft: 'rgba(43,29,20,.58)', line: 'rgba(43,29,20,.16)', num: '#4A2F23', panel: '#E9DFCE', mark: ['#5E1F22', '#F4EFE6', '#F2A93B', '#1FB5A6'] },
    mono: { bg: '#FBF8F2', ink: '#2B1D14', soft: 'rgba(43,29,20,.55)', line: 'rgba(43,29,20,.2)', num: '#2B1D14', panel: '#EDE6D6', mark: ['#2B1D14', '#FBF8F2', '#FBF8F2', '#FBF8F2'] },
    duo: { bg: '#4A2F23', ink: '#F8F2E8', soft: 'rgba(248,242,232,.66)', line: 'rgba(248,242,232,.22)', num: '#F8F2E8', panel: 'rgba(248,242,232,.13)', mark: ['#0F5E57', '#F8F2E8', '#F2A93B', '#F8F2E8'] }
  };
  const SHARE_SIZES = { story: [1080, 1920], post: [1080, 1350], square: [1080, 1080] };
  const SHARE_ACCENTS = [['teal', '#1FB5A6'], ['oxblood', '#4A2F23'], ['amber', '#C08A2D'], ['green', '#5C7A57'], ['red', '#B2402D']];
  const SHARE_TYPES = [['journey', 'Journey', 'MY ATTENDANCE JOURNEY'], ['practice', 'Daily practice', 'MY DAILY PRACTICE'], ['chart', 'Chart', 'MY ATTENDANCE CHART']];
  const SHARE_LEADS = {
    journey: [['pct', 'Overall %'], ['attended', 'Lectures attended'], ['skip', 'Can skip']],
    practice: [['streak', 'Day streak'], ['days', 'Days logged'], ['attended', 'Lectures attended']],
    chart: [['pct', 'Overall %'], ['below', 'Below target'], ['best', 'Best subject']]
  };
  const SHARE_LEAD_DEF = { journey: 'pct', practice: 'streak', chart: 'pct' };
  function shareState() {
    const sh = ui.share || (ui.share = {});
    sh.type = sh.type || 'journey'; sh.style = sh.style || 'colorful'; sh.size = sh.size || 'square';
    sh.accent = sh.accent || 'teal'; sh.until = sh.until || todayFn(); sh.name = sh.name || '';
    sh.lead = sh.lead || {}; sh.show = sh.show || { sem: 1, date: 1, foot: 1 };
    if (!sh.lead[sh.type]) sh.lead[sh.type] = SHARE_LEAD_DEF[sh.type];
    return sh;
  }
  function shareData() {
    const sh = shareState();
    const until = sh.until || todayFn();
    const subs = subjects();
    const recs = L.allRecords(state, subs).filter(r => r.date <= until);
    const t = L.tally(recs);
    const a = t.attended, c = t.conducted;
    const per = subs.map(s => { const tt = L.tally(recs.filter(r => r.subjectId === s.id)); return { name: s.name, a: tt.attended, c: tt.conducted, p: tt.conducted ? tt.attended / tt.conducted * 100 : null }; });
    const below = per.filter(x => x.p != null && x.p < state.target - 1e-9).length;
    const best = per.filter(x => x.p != null).sort((x, y) => y.p - x.p)[0] || null;
    const days = [...new Set(recs.map(r => r.date))].sort();
    const byDay = days.map(d => { const rs = recs.filter(r => r.date === d); return { d, s: rs.some(r => r.status === 'absent') ? 'absent' : rs.some(r => r.status === 'present') ? 'present' : 'none' }; });
    let streak = 0; for (let i = byDay.length - 1; i >= 0; i--) { if (byDay[i].s === 'present') streak++; else break; }
    let bestRun = 0, run = 0; byDay.forEach(x => { if (x.s === 'present') { run++; bestRun = Math.max(bestRun, run); } else run = 0; });
    const last14 = []; for (let i = 13; i >= 0; i--) { const d = L.addDays(until, -i); const hit = byDay.find(x => x.d === d); last14.push({ d, s: hit ? hit.s : 'none' }); }
    const mk = until.slice(0, 7); const mt = L.tally(recs.filter(r => (r.date || '').slice(0, 7) === mk));
    return { a, c, pct: c ? a / c * 100 : null, below, best, per, subs: subs.length, target: state.target, sem: semName(), day: until,
      days: byDay.length, streak, bestRun, last14, monthPct: mt.conducted ? mt.attended / mt.conducted * 100 : null,
      skip: L.safeToSkip(a, c, state.target / 100), need: L.mustAttend(a, c, state.target / 100) };
  }
  const shareDate = d => { const [y, m, dd] = d.split('-'); return `${+dd} ${MONTHS[+m - 1].slice(0, 3).toUpperCase()} ${y}`; };
  function drawMark(g, x, y, size, tile, fg, d1, d2) {
    const k = size / 256, rr = 56;
    g.save(); g.translate(x, y); g.scale(k, k);
    g.fillStyle = tile; g.beginPath();
    g.moveTo(rr, 0); g.lineTo(256 - rr, 0); g.quadraticCurveTo(256, 0, 256, rr);
    g.lineTo(256, 256 - rr); g.quadraticCurveTo(256, 256, 256 - rr, 256);
    g.lineTo(rr, 256); g.quadraticCurveTo(0, 256, 0, 256 - rr);
    g.lineTo(0, rr); g.quadraticCurveTo(0, 0, rr, 0); g.closePath(); g.fill();
    g.lineCap = 'round'; g.strokeStyle = fg;
    g.lineWidth = 36; g.stroke(new Path2D('M128 32 A96 96 0 1 1 50.33 71.57'));
    g.lineWidth = 24; g.beginPath(); g.moveTo(168, 86); g.lineTo(88, 170); g.stroke();
    g.fillStyle = d1; g.beginPath(); g.arc(102, 100, 24, 0, Math.PI * 2); g.fill();
    g.fillStyle = d2; g.beginPath(); g.arc(154, 156, 24, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  function rrect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }
  function fitText(g, text, maxW) {
    if (g.measureText(text).width <= maxW) return text;
    let t = text; while (t.length > 1 && g.measureText(t + '\u2026').width > maxW) t = t.slice(0, -1);
    return t + '\u2026';
  }
  function drawShare(cv, d, sh) {
    const [W, H] = SHARE_SIZES[sh.size] || SHARE_SIZES.post;
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const S0 = SHARE_STYLES[sh.style] || SHARE_STYLES.colorful;
    const acc = (SHARE_ACCENTS.find(x => x[0] === sh.accent) || SHARE_ACCENTS[0])[1];
    const mono = sh.style === 'mono';
    const S = Object.assign({}, S0, { accent: mono ? S0.ink : acc, mark: mono ? S0.mark : [S0.mark[0], S0.mark[1], S0.mark[2], acc] });
    const uiF = '"Instrument Sans", "Avenir Next", system-ui, sans-serif', ser = '"Source Serif 4", Georgia, serif';
    const pad = Math.round(W * 0.072), sq = sh.size === 'square';
    const track = px => { try { g.letterSpacing = px + 'px'; } catch (e) {} };
    g.fillStyle = S.bg; g.fillRect(0, 0, W, H);
    g.textBaseline = 'alphabetic';
    const eyebrow = Math.round(W * 0.0235), small = Math.round(W * 0.026), mid = Math.round(W * 0.038);
    const markS = Math.round(W * 0.072);
    drawMark(g, pad, pad, markS, S.mark[0], S.mark[1], S.mark[2], S.mark[3]);
    const hMid = Math.round(pad + markS / 2);
    const title = (SHARE_TYPES.find(t => t[0] === sh.type) || SHARE_TYPES[0])[2];
    g.textBaseline = 'middle'; track(Math.round(W * 0.004));
    g.font = `600 ${eyebrow}px ${uiF}`; g.fillStyle = S.soft; g.textAlign = 'left';
    g.fillText(title, pad + markS + Math.round(W * 0.021), hMid);
    if (sh.show.date) { g.textAlign = 'right'; g.fillText(shareDate(d.day), W - pad, hMid); }
    track(0); g.textBaseline = 'alphabetic';
    const headY = Math.round(pad + markS + W * 0.036);
    const hair = Math.max(1, Math.round(W * 0.0018));
    g.strokeStyle = S.line; g.lineWidth = hair;
    g.beginPath(); g.moveTo(pad, headY); g.lineTo(W - pad, headY); g.stroke();
    const type = sh.type;
    const lead = (sh.lead && sh.lead[type]) || SHARE_LEAD_DEF[type];
    const big = Math.round(W * (sq ? 0.20 : 0.25));
    const chartBig = Math.round(W * (sq ? 0.15 : 0.17));
    const gapA = Math.round(mid * 2.4), gapB = Math.round(mid * 1.5);
    const labSize = Math.round(W * 0.0195), valSize = Math.round(W * 0.040);
    const stripH = type === 'chart' ? 0 : Math.round(labSize * 2.2 + valSize * 1.3);
    const bandX = Math.round(W * 0.05), bandY = Math.round(W * 0.06), bandR = Math.round(W * 0.026);
    const footY = H - pad;
    const gapC = Math.round(mid * 1.6);
    const gapCeff = type === 'chart' ? 0 : gapC;
    const regionTop = Math.round(headY + W * 0.038);
    const regionBottom = Math.round(footY - small * 2.6);
    const regionH = regionBottom - regionTop;
    const heroH = Math.round((type === 'chart' ? chartBig : big) * 0.74);
    const squareS = Math.round(W * 0.062);
    const barH = Math.round(W * (sq ? 0.012 : 0.014));
    const minPad = Math.round(W * 0.04);
    const gapA2 = type === 'chart' ? Math.round(mid * 1.6) : gapA;
    let rowsN = Math.min(6, Math.max(1, d.per.filter(x => x.c > 0).length));
    const availBars = Math.round(regionH * 0.72) - (heroH + gapA2 + mid + gapB + stripH + gapC) - 2 * minPad;
    let barStep = Math.max(barH + Math.round(W * 0.012), Math.min(Math.round(W * 0.030), Math.round(availBars / Math.max(1, rowsN))));
    let barsH = (rowsN - 1) * barStep + barH;
    let extraH = type === 'practice' ? gapB + squareS : type === 'chart' ? gapB + barsH : 0;
    let bodyH = heroH + gapA2 + (type === 'chart' ? 0 : mid) + extraH;
    let contentH = bodyH + stripH;
    let padFit = Math.min(Math.round(W * 0.105), Math.max(bandY, Math.round((regionH * 0.70 - contentH - gapCeff) / 2)));
    while (type === 'chart' && rowsN > 3 && contentH + gapCeff + 2 * minPad > regionH) {
      rowsN--; barsH = (rowsN - 1) * barStep + barH; extraH = gapB + barsH;
      bodyH = heroH + gapA2 + (type === 'chart' ? 0 : mid) + extraH; contentH = bodyH + stripH;
      padFit = Math.min(Math.round(W * 0.105), Math.max(bandY, Math.round((regionH * 0.70 - contentH - gapCeff) / 2)));
    }
    padFit = Math.max(minPad, Math.min(padFit, Math.round((regionH - contentH - gapCeff) / 2)));
    const bandH = contentH + gapCeff + padFit * 2;
    const bandTop = Math.round(regionTop + Math.max(0, (regionH - bandH) / 2));
    rrect(g, pad, bandTop, W - pad * 2, bandH, bandR);
    g.fillStyle = S.panel; g.fill();
    const x0 = pad + bandX, x1 = W - pad - bandX;
    const stripTop = bandTop + padFit + bodyH + gapC;
    let y = bandTop + padFit;
    if (type === 'chart') {
      let main, cap;
      if (lead === 'below') { main = String(d.below); cap = d.below === 1 ? 'subject below target' : 'subjects below target'; }
      else if (lead === 'best') { main = d.best ? n1(d.best.p) + '%' : '\u2014'; cap = d.best ? d.best.name : 'No lectures yet'; }
      else { main = d.pct == null ? '\u2014' : n1(d.pct) + '%'; cap = sh.show.sem ? d.sem + ' \u00b7 overall' : 'overall'; }
      g.font = `600 ${chartBig}px ${ser}`; g.fillStyle = S.num; g.textAlign = 'left';
      g.fillText(main, x0, y + chartBig * 0.74);
      y += heroH + gapA2;
      g.font = `500 ${mid}px ${uiF}`; g.fillStyle = S.soft; g.fillText(cap, x0, y);
    } else if (type === 'practice') {
      const main = lead === 'days' ? String(d.days) : lead === 'attended' ? String(d.a) : String(d.streak);
      const cap = lead === 'days' ? (d.days === 1 ? 'day logged' : 'days logged') : lead === 'attended' ? 'lectures attended' : (d.streak === 1 ? 'day in a row' : 'days in a row');
      g.font = `600 ${big}px ${ser}`; g.fillStyle = S.num; g.textAlign = 'left';
      g.fillText(main, x0, y + big * 0.74);
      y += heroH + gapA;
      g.font = `500 ${mid}px ${uiF}`; g.fillStyle = S.soft; g.fillText(cap, x0, y);
    } else {
      const empty = d.pct == null;
      let main, cap;
      if (lead === 'attended') { main = String(d.a); cap = 'lectures attended' + (sh.show.sem ? ' \u00b7 ' + d.sem : ''); }
      else if (lead === 'skip') { main = empty ? '\u2014' : String(d.skip); cap = d.skip === 1 ? 'lecture you can skip' : 'lectures you can skip'; }
      else { main = empty ? '\u2014' : n1(d.pct) + '%'; cap = empty ? 'Mark a few lectures first' : (sh.show.sem ? d.sem + ' \u00b7 ' : '') + d.a + ' of ' + d.c + ' lectures attended'; }
      const hs = empty ? Math.round(big * 0.42) : big;
      g.font = `600 ${hs}px ${ser}`; g.fillStyle = S.num; g.textAlign = 'left';
      g.fillText(main, x0, y + big * 0.74);
      y += heroH + gapA;
      g.font = `500 ${mid}px ${uiF}`; g.fillStyle = S.soft; g.fillText(cap, x0, y);
    }
    if (type === 'practice') {
      const n = d.last14.length, gapS = Math.round(W * 0.008);
      const sw = (x1 - x0 - gapS * (n - 1)) / n;
      const yy = y + gapB + Math.round(mid * 0.4);
      d.last14.forEach((day, i) => {
        const x = x0 + i * (sw + gapS);
        rrect(g, x, yy, sw, sw, Math.round(sw * 0.28));
        g.fillStyle = day.s === 'present' ? S.accent : day.s === 'absent' ? S.line : (mono ? 'rgba(43,29,20,.05)' : sh.style === 'duo' ? 'rgba(248,242,232,.07)' : 'rgba(43,29,20,.06)');
        g.fill();
      });
    }
    if (type === 'chart') {
      const rows = d.per.filter(x => x.c > 0).sort((a, b) => a.p - b.p).slice(0, rowsN);
      const pctW = Math.round(W * 0.085);
      const labW = Math.round((x1 - x0) * 0.37);
      const trackX = x0 + labW + Math.round(W * 0.012);
      const trackW = x1 - trackX - pctW;
      const fsz = Math.round(W * 0.019);
      rows.forEach((r, i) => {
        const yy = y + gapB + i * barStep;
        g.font = `500 ${fsz}px ${uiF}`; g.fillStyle = S.soft; g.textAlign = 'left';
        g.fillText(fitText(g, r.name, labW), x0, yy + barH);
        g.fillStyle = mono ? 'rgba(43,29,20,.08)' : sh.style === 'duo' ? 'rgba(248,242,232,.10)' : 'rgba(43,29,20,.08)';
        rrect(g, trackX, yy, trackW, barH, barH / 2); g.fill();
        const w = Math.max(barH, trackW * Math.min(1, r.p / 100));
        g.globalAlpha = r.p >= d.target ? 1 : .45;
        g.fillStyle = S.accent; rrect(g, trackX, yy, w, barH, barH / 2); g.fill();
        g.globalAlpha = 1;
        const tx = trackX + trackW * (d.target / 100);
        g.fillStyle = S.ink; g.globalAlpha = .28;
        g.fillRect(Math.round(tx), yy - Math.round(barH * 0.35), Math.max(2, Math.round(W * 0.0022)), barH + Math.round(barH * 0.7));
        g.globalAlpha = 1;
        g.font = `600 ${fsz}px ${uiF}`; g.fillStyle = S.ink; g.textAlign = 'right';
        g.fillText(n1(r.p) + '%', x1, yy + barH);
      });
    }
    if (type !== 'chart') {
    g.strokeStyle = S.line; g.lineWidth = hair;
    g.beginPath(); g.moveTo(x0, stripTop); g.lineTo(x1, stripTop); g.stroke();
    }
    const cells = type === 'journey'
      ? [['SUBJECTS', String(d.subs)], ['BELOW TARGET', String(d.below)], ['CAN SKIP', String(d.skip)], ['TARGET', d.target + '%']]
      : type === 'practice'
        ? [['DAYS LOGGED', String(d.days)], ['BEST STREAK', String(d.bestRun)], ['THIS MONTH', d.monthPct == null ? '\u2014' : n1(d.monthPct) + '%']]
        : [['SUBJECTS', String(d.subs)], ['BELOW TARGET', String(d.below)], ['TARGET', d.target + '%']];
    const colW = (x1 - x0) / Math.max(1, cells.length);
    if (type !== 'chart') cells.forEach(([lab, val], i) => {
      const x = x0 + colW * i;
      track(Math.round(W * 0.003));
      let fs2 = labSize; g.font = `600 ${fs2}px ${uiF}`;
      while (g.measureText(lab).width > colW - W * 0.018 && fs2 > 10) { fs2 -= 1; g.font = `600 ${fs2}px ${uiF}`; }
      g.fillStyle = S.soft; g.textAlign = 'left';
      g.fillText(lab, x, stripTop + labSize * 2.2);
      track(0);
      let fv = valSize; g.font = `600 ${fv}px ${ser}`;
      while (g.measureText(val).width > colW - W * 0.03 && fv > 14) { fv -= 1; g.font = `600 ${fv}px ${ser}`; }
      g.fillStyle = S.ink; g.textAlign = 'left';
      g.fillText(val, x, stripTop + labSize * 2.2 + valSize * 1.3);
    });
    g.font = `500 ${small}px ${uiF}`; g.fillStyle = S.soft; g.textAlign = 'left';
    if (sh.show.foot) {
      drawMark(g, pad, footY - small * 0.98, small * 0.9, S.mark[0], S.mark[1], S.mark[2], S.mark[3]);
      g.fillText('Tracked with SmartAttend', pad + small * 1.35, footY);
    }
    if (sh.name) { g.textAlign = 'right'; g.fillStyle = S.ink; g.font = `600 ${small}px ${uiF}`; g.fillText(fitText(g, sh.name, W * 0.5), W - pad, footY); }
  }
  function shareCanvas() { const sh = shareState(); return root.querySelector('canvas.sa-share-canvas[data-type="' + sh.type + '"]'); }
  function paintShare() {
    const sh = shareState(); const d = shareData();
    root.querySelectorAll('canvas.sa-share-canvas').forEach(cv => {
      drawShare(cv, d, Object.assign({}, sh, { type: cv.dataset.type || 'journey' }));
    });
    if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (root.querySelector('canvas.sa-share-canvas')) paintShare(); });
  }
  function shareFileName() { const d = shareData(); const t = shareState().type; return `smartattend-${t}-${(d.sem || 'semester').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${d.day}.png`; }
  function shareBlob() {
    const cv = shareCanvas(); if (!cv) return Promise.resolve(null);
    return new Promise(res => cv.toBlob(b => res(b), 'image/png'));
  }
  async function shareSave() {
    const b = await shareBlob(); if (!b) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = shareFileName();
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Image saved');
  }
  async function shareSend() {
    const b = await shareBlob(); if (!b) return;
    const f = new File([b], shareFileName(), { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      try { await navigator.share({ files: [f], title: 'My attendance', text: 'My attendance, tracked with SmartAttend.' }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    await shareSave();
  }
  const SH_SIZE_ICONS = {
    story: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7.5" y="2.5" width="9" height="19" rx="1.6"/></svg>',
    post: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3.5" width="14" height="17" rx="1.8"/></svg>',
    square: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="1.8"/></svg>'
  };
  function shareSheetHtml() {
    const sh = shareState();
    const sizes = [['story', 'Story', '9:16'], ['post', 'Portrait', '4:5'], ['square', 'Square', '1:1']];
    const styles = [['colorful', 'Colorful'], ['mono', 'Mono'], ['duo', 'Duo']];
    const leads = SHARE_LEADS[sh.type] || [];
    const cur = sh.lead[sh.type];
    return `<h2>Share your card</h2>
      <p class="small muted">Nothing leaves your phone unless you share it.</p>
      <div class="sa-car" data-car>${SHARE_TYPES.map(([v, label]) => `<div class="sa-car-slide" data-slide="${v}" data-active="${v === sh.type}"><canvas class="sa-share-canvas" data-type="${v}" width="1080" height="1350" role="img" aria-label="${label} card preview"></canvas><span class="sa-car-name">${label}</span></div>`).join('')}</div>
      <div class="sa-dots" role="tablist" aria-label="Card type">${SHARE_TYPES.map(([v, label]) => `<button type="button" class="sa-dot2${v === sh.type ? ' on' : ''}" data-act="shareType" data-v="${v}" role="tab" aria-selected="${v === sh.type}" aria-label="${label}"></button>`).join('')}</div>
      <div class="sa-label">Style</div>
      <div class="sa-tiles">${styles.map(([v, l]) => `<button type="button" class="sa-tile sa-tile-${v}" data-act="shareStyle" data-v="${v}" aria-pressed="${sh.style === v}"><span class="aa"><i>Aa</i><b></b></span><em>${l}</em></button>`).join('')}</div>
      <div class="sa-dotrow" role="group" aria-label="Accent colour">${SHARE_ACCENTS.map(([v, c]) => `<button type="button" class="sa-acc" data-act="shareAccent" data-v="${v}" style="--c:${c}" aria-label="Accent ${v}" aria-pressed="${sh.accent === v}"></button>`).join('')}</div>
      <div class="sa-label">Size</div>
      <div class="sa-tiles">${sizes.map(([v, l, r]) => `<button type="button" class="sa-tile sa-tile-size" data-act="shareSize" data-v="${v}" aria-pressed="${sh.size === v}">${SH_SIZE_ICONS[v]}<em>${l}</em><b>${r}</b></button>`).join('')}</div>
      <div class="sa-cfg">
        <label class="sa-cfg-row"><span>Leads with</span><select data-in="shareLead" aria-label="Number the card leads with">${leads.map(([v, l]) => `<option value="${v}" ${cur === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="sa-cfg-row"><span>Up to</span><input type="date" data-share="until" value="${sh.until}" aria-label="Count lectures up to this date"></label>
        <label class="sa-cfg-row"><span>Your name</span><input type="text" data-share="name" value="${esc(sh.name)}" placeholder="Optional" maxlength="24" aria-label="Name on the card"></label>
        <div class="sa-cfg-row"><span>Shows</span><div class="sa-cfg-chips">${[['sem', 'Semester'], ['date', 'Date'], ['foot', 'Footer']].map(([k, l]) => `<button type="button" class="sa-cfg-chip" data-act="shareShow" data-v="${k}" aria-pressed="${!!sh.show[k]}">${l}</button>`).join('')}</div></div>
      </div>
      <div class="sa-actrow sa-actrow-3"><button type="button" class="sa-btn" data-act="shareSave">Save</button><button type="button" class="sa-btn primary" data-act="shareSend">Share</button><button type="button" class="sa-btn" data-act="shareStory">Story</button></div>`;
  }
  function syncShareUi() {
    const sh = shareState();
    root.querySelectorAll('[data-act="shareStyle"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === sh.style)));
    root.querySelectorAll('[data-act="shareSize"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === sh.size)));
    root.querySelectorAll('[data-act="shareAccent"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === sh.accent)));
    root.querySelectorAll('[data-act="shareShow"]').forEach(b => b.setAttribute('aria-pressed', String(!!sh.show[b.dataset.v])));
    root.querySelectorAll('.sa-dot2').forEach(b => { const on = b.dataset.v === sh.type; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
    root.querySelectorAll('.sa-car-slide').forEach(s => { s.dataset.active = String(s.dataset.slide === sh.type); });
    const sel = root.querySelector('select[data-in="shareLead"]');
    if (sel) { const leads = SHARE_LEADS[sh.type] || []; sel.innerHTML = leads.map(([v, l]) => `<option value="${v}" ${sh.lead[sh.type] === v ? 'selected' : ''}>${l}</option>`).join(''); }
    paintShare();
  }
  function wireShareSheet(dlg) {
    const car = dlg.querySelector('.sa-car'); if (!car) return;
    const slides = [...car.querySelectorAll('.sa-car-slide')];
    const pick = () => {
      const mid = car.scrollLeft + car.clientWidth / 2;
      let best = 0, bd = Infinity;
      slides.forEach((s, i) => { const c = s.offsetLeft + s.offsetWidth / 2; const d2 = Math.abs(c - mid); if (d2 < bd) { bd = d2; best = i; } });
      const t = slides[best] && slides[best].dataset.slide;
      if (t && shareState().type !== t) { shareState().type = t; syncShareUi(); }
    };
    car.addEventListener('scroll', () => { clearTimeout(car._st); car._st = setTimeout(pick, 100); }, { passive: true });
    const cur = slides.find(s => s.dataset.slide === shareState().type);
    if (cur) car.scrollLeft = Math.max(0, cur.offsetLeft - (car.clientWidth - cur.offsetWidth) / 2);
  }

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
  const subjectOptions = (sel, allLabel) => `${allLabel ? `<option value="all" ${sel === 'all' ? 'selected' : ''}>${allLabel}</option>` : ''}${subjects().map(s => `<option value="${s.id}" ${s.id === sel ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}`;
  const empty = (title, body, btn) => `<div class="sa-empty"><h2>${title}</h2><p class="muted">${body}</p>${btn || ''}</div>`;
  const timeBlock = l => `<div class="sa-time num">${t12(l.start)}<small>${l.end ? 'to ' + t12(l.end) : ''}</small></div>`;

  function lecRow(l) {
    const s = subj(l.subjectId); const open = ui.more === l.key;
    return `<div class="sa-row" data-key="${esc(l.key)}">
      <div class="sa-row-top"><div class="sa-row-title">${esc(s ? s.name : '')}<div class="sa-row-sub">${s && s.code ? esc(s.code) + ' \u00b7 ' : ''}${l.room ? esc(l.room) + ' \u00b7 ' : ''}${l.extra ? 'Extra lecture' : (state.days[l.date] && state.days[l.date].slots && String(l.slotId).startsWith('d') ? 'Day plan' : 'Scheduled')}</div></div>${timeBlock(l)}</div>
      <div class="sa-pa"><button type="button" class="sa-btn ${l.status === 'present' ? 'on-present' : ''}" data-act="mark" data-s="present" data-k="${esc(l.key)}" aria-pressed="${l.status === 'present'}">${tick}Present</button>
        <button type="button" class="sa-btn ${l.status === 'absent' ? 'on-absent' : ''}" data-act="mark" data-s="absent" data-k="${esc(l.key)}" aria-pressed="${l.status === 'absent'}">${cross}Absent</button></div>
      <div class="sa-state-note">${statusChip(l.status)}<button type="button" class="sa-link" data-act="more" data-k="${esc(l.key)}" aria-expanded="${open}">${open ? 'Fewer options' : 'Cancelled, holiday or clear'}</button></div>
      ${open ? `<div class="sa-more"><button type="button" class="sa-btn sm" data-act="mark" data-s="cancelled" data-k="${esc(l.key)}">Cancelled</button><button type="button" class="sa-btn sm" data-act="mark" data-s="holiday" data-k="${esc(l.key)}">Holiday</button><button type="button" class="sa-btn sm ghost" data-act="mark" data-s="clear" data-k="${esc(l.key)}">Clear mark</button></div>` : ''}
    </div>`;
  }
  function subjectRow(s) {
    const t = statsOf(s); const p = L.pct(t.attended, t.conducted); const st = standing(t.attended, t.conducted);
    return `<div class="sa-row" style="view-transition-name:subj-${s.id}"><button type="button" class="sa-tap" data-act="openSubj" data-id="${s.id}">
      <div class="sa-row-top subj"><div class="sa-row-title">${esc(s.name)}<div class="sa-row-sub">${esc(s.code || '')}${s.code ? ' \u00b7 ' : ''}${s.credits} credits${s.faculty ? ' \u00b7 ' + esc(s.faculty) : ''}</div></div><div class="sa-time num">${n1(p)}<span class="sa-pc">%</span><small>${t.attended} of ${t.conducted}</small></div><span class="sa-cue">${ic('chevR', 20)}</span></div>
      ${wave(p, 'sm', true)}<div>${st.chip}</div></button></div>`;
  }
  const recControls = k => ['present', 'absent', 'cancelled', 'holiday'].map(x => `<button class="sa-btn sm" data-act="mark" data-s="${x}" data-k="${esc(k)}" aria-pressed="${state.records[k] && state.records[k].status === x}" ${state.records[k] && state.records[k].status === x ? 'style="background:var(--accent);color:var(--on-accent);border-color:transparent"' : ''}>${x[0].toUpperCase() + x.slice(1)}</button>`).join('') + `<button class="sa-btn sm ghost" data-act="mark" data-s="clear" data-k="${esc(k)}">Clear</button>`;

  /* ---------- subject reminders ---------- */
  const subjectRisk = () => subjects().map(s => { const t = statsOf(s); return { s, t, p: L.pct(t.attended, t.conducted) }; }).filter(x => x.p !== null);
  const atRisk = () => subjectRisk().filter(x => x.p < state.target - 1e-9).sort((a, b) => a.p - b.p);
  /* ---------- reminders as a notification ---------- */
  const NOTIF_KEY = 'smartattend.notify';
  const notifOn = () => { try { return localStorage.getItem(NOTIF_KEY) === 'on' && 'Notification' in window && Notification.permission === 'granted'; } catch (e) { return false; } };
  async function askNotify() {
    if (!('Notification' in window)) { toast('This browser cannot show notifications'); return; }
    let p = 'denied';
    try { p = await Notification.requestPermission(); } catch (e) {}
    if (p === 'granted') { localStorage.setItem(NOTIF_KEY, 'on'); toast('Reminders on'); registerChecks(); checkReminders(); }
    else { localStorage.setItem(NOTIF_KEY, 'off'); toast('Reminders off. You can turn them on here any time.'); }
    render();
  }
  async function registerChecks() {
    try { const reg = await navigator.serviceWorker.ready; if (reg && 'periodicSync' in reg) { let st = { state: 'granted' }; try { st = await navigator.permissions.query({ name: 'periodic-background-sync' }); } catch (e) {} if (st.state === 'granted') await reg.periodicSync.register('attendance-check', { minInterval: 12 * 60 * 60 * 1000 }); } } catch (e) {}
  }
  const dayNum = (d) => { const q = String(d).split('-').map(Number); return Math.floor(Date.UTC(q[0], q[1] - 1, q[2]) / 86400000); };
  const RISK_OFFSETS = [0, 2, 6];
  async function riskStore() { try { const c = await caches.open('sa-notify'); const r = await c.match('risk'); return r ? await r.json() : {}; } catch (e) { return {}; } }
  async function saveRisk(st) { try { const c = await caches.open('sa-notify'); await c.put('risk', new Response(JSON.stringify(st), { headers: { 'content-type': 'application/json' } })); } catch (e) {} }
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
    try { const c = await caches.open('sa-notify'); await c.put('pending', new Response(JSON.stringify({ day, items: due }), { headers: { 'content-type': 'application/json' } })); } catch (e) {}
    return { day, due, risk };
  }
  async function checkReminders() {
    const r = await planReminders();
    const due = r.due, risk = r.risk;
    if (!notifOn() || !due.length) return;
    if (!document.hidden) return; // never while he is looking at the app
    if (new Date().getHours() < 10) return; // 10am, his call
    for (const it of due.slice(0, 2)) {
      risk[it.id].sent.push(it.off);
      try { const reg = await navigator.serviceWorker.ready; await reg.showNotification(it.title, { body: it.body, tag: 'sa-' + it.id, data: { url: './?subject=' + it.id, subject: it.id } }); }
      catch (e) { try { new Notification(it.title, { body: it.body }); } catch (e2) {} }
    }
    await saveRisk(risk);
  }
  /* ---------- views ---------- */
  function vToday() {
    const t = overall(); const p = L.pct(t.attended, t.conducted);
    const subs = subjects(); const day = ui.day; const isToday = day === todayFn();
    const lecs = L.lecturesOn(state, day).filter(l => subs.some(s => s.id === l.subjectId));
    if (!subs.length) return `<div class="sa-view">${empty('Start with your subjects', (state.useWeekly ? 'Add subjects, then your weekly timetable. Data stays on this device.' : 'Add subjects, then mark attendance. Data stays on this device.'), `<div class="sa-wrapchips"><button class="sa-btn primary sm" data-act="sheet" data-t="subject">Add a subject</button><label class="sa-btn sm">${ic('image', 18)}Timetable photo<input class="sa-file" type="file" accept="image/*" data-in="timetablePhoto"></label></div>`)}</div>`;
    let upNext = '';
    if (!lecs.length) { for (let i = 1; i < 8; i++) { const d = L.addDays(day, i); const x = L.lecturesOn(state, d).filter(l => subs.some(s => s.id === l.subjectId)); if (x.length) { upNext = `<div class="sa-section"><div class="sa-h"><h2>Up next</h2><span class="small muted">${shortDate(d)}</span></div><div class="sa-rows">${x.map(l => `<div class="sa-row"><div class="sa-row-top"><div class="sa-row-title">${esc(subjName(l.subjectId))}<div class="sa-row-sub">${l.room ? esc(l.room) : 'Scheduled'}</div></div>${timeBlock(l)}</div></div>`).join('')}</div></div>`; break; } } }
    const verdict = (() => { if (t.conducted === 0) return '<span>No data yet</span>'; if (p >= state.target - 1e-9) return `<span>Safe to skip</span><b>${L.safeToSkip(t.attended, t.conducted, T())}</b>`; return `<span>Attend next</span><b>${fmtInf(L.mustAttend(t.attended, t.conducted, T()))}</b>`; })();
    const left = `<section class="sa-card sa-hero ${p !== null && p >= state.target ? 'sa-gradborder' : ''}" aria-label="Overall attendance">
      <div class="sa-hero-top"><div><div class="micro">Overall attendance</div><div class="sa-big num">${n1(p)}<small>%</small></div></div><div class="sa-verdict"><span class="micro">Target ${state.target}%</span>${verdict}</div></div>
      ${wave(p, '', true)}
      <div class="sa-facts"><div class="sa-fact"><span class="micro">Conducted</span><b>${t.conducted}</b></div><div class="sa-fact"><span class="micro">Attended</span><b>${t.attended}</b></div><div class="sa-fact"><span class="micro">Missed</span><b>${t.missed}</b></div></div></section>`;
    const right = `<section class="sa-section"><div class="sa-h"><h2>${isToday ? 'Today' : longDate(day)}</h2><div class="sa-top-actions"><button class="sa-icon-btn" data-act="dayStep" data-v="-1" aria-label="Previous day">${ic('chevL', 20)}</button>${isToday ? '' : '<button class="sa-link" data-act="dayStep" data-v="0">Today</button>'}<button class="sa-icon-btn" data-act="dayStep" data-v="1" aria-label="Next day">${ic('chevR', 20)}</button></div></div>
      ${(() => { const dp = state.days[day]; const planSet = !!(dp && (dp.slots || dp.photo)); return planSet ? '' : `<div class="sa-wrapchips" style="margin-bottom:var(--s4)"><button type="button" class="sa-btn sm primary" data-act="sheet" data-t="day" data-d="${day}">${ic('edit', 18)}Plan this day</button><label class="sa-btn sm">${ic('image', 18)}Timetable photo<input class="sa-file" type="file" accept="image/*" data-in="dayPhotoStart" data-d="${day}"></label></div>`; })()}
      <div class="sa-rows">${lecs.length ? `<div class="sa-pa" style="padding:var(--s3) 0"><button type="button" class="sa-btn${lecs.every(l => l.status === 'present') ? ' on-present' : ''}" data-act="markAll" data-s="present" data-d="${day}" aria-pressed="${lecs.every(l => l.status === 'present')}">${tick}All present</button><button type="button" class="sa-btn${lecs.every(l => l.status === 'absent') ? ' on-absent' : ''}" data-act="markAll" data-s="absent" data-d="${day}" aria-pressed="${lecs.every(l => l.status === 'absent')}">${cross}All absent</button></div>` + lecs.map(lecRow).join('') : `<div class="sa-row"><p class="muted">Nothing scheduled ${isToday ? 'today' : 'on ' + longDate(day)}.</p></div>`}</div></section>${upNext}`;
    const banner = (!opts.hosted && !standalone() && !state.installHide && (deferred || isIOS || opts.showInstall)) ? `<div class="sa-banner"><div><b>Install SmartAttend</b><span class="small muted">Works offline from your home screen.</span></div><div class="sa-wrapchips"><button type="button" class="sa-btn sm primary" data-act="install">Install</button><button type="button" class="sa-icon-btn" data-act="installHide" aria-label="Dismiss">${ic('x', 18)}</button></div></div>` : '';
    return `<div class="sa-view">${banner}<div class="micro" style="margin-bottom:var(--s2)">Till ${longDate(todayFn())}</div><div class="sa-two-col sa-today-cols"><div class="sa-tl">${left}</div><div class="sa-tr">${right}</div></div></div>`;
  }

  function monthCells(ym) {
    const [y, m] = ym.split('-').map(Number); const first = `${ym}-01`; const lead = L.dow(first); const dim = new Date(y, m, 0).getDate();
    const cells = []; for (let i = -lead; i < Math.ceil((lead + dim) / 7) * 7 - lead; i++) cells.push(L.addDays(first, i)); return cells;
  }
  const calLecs = d => { const subs = subjects(); return L.lecturesOn(state, d).filter(l => subs.some(s => s.id === l.subjectId) && (ui.calFilter === 'all' || l.subjectId === ui.calFilter)); };
  const dayDots = d => calLecs(d).slice(0, 6).map(l => `<span class="sa-dot ${l.status === 'present' ? '' : l.status === 'absent' ? 'a' : l.status ? 'g' : 'n'}"></span>`).join('');
  function vCalendar() {
    const subs = subjects(); if (!subs.length) return `<div class="sa-view">${empty('No subjects yet', 'Add subjects and lectures to fill your calendar.', '<button class="sa-btn primary" data-act="sheet" data-t="subject">Add a subject</button>')}</div>`;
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
        <div class="sa-section"><div class="sa-h"><h2>${DAYS[L.dow(sel)]}, ${dmy(sel)}</h2><button class="sa-link" data-act="sheet" data-t="extra" data-d="${sel}">Add lecture</button></div><div class="sa-rows">${lecs.length ? lecs.map(lecRow).join('') : '<div class="sa-row"><p class="muted">No lectures on this day.</p></div>'}</div></div></div>`;
    } else {
      const recs = Object.entries(state.records).filter(([, r]) => subs.some(s => s.id === r.subjectId) && (ui.calFilter === 'all' || r.subjectId === ui.calFilter)).sort((a, b) => (b[1].date + (b[1].start || '')).localeCompare(a[1].date + (a[1].start || '')));
      const byMonth = {}; recs.forEach(([k, r]) => { (byMonth[r.date.slice(0, 7)] ||= []).push([k, r]); });
      body = `<div class="sa-section">${recs.length ? Object.entries(byMonth).map(([mo, list]) => { const tt = L.tally(list.map(x => x[1])); return `<div class="sa-h" style="margin-top:var(--s5)"><h2>${MONTHS[+mo.slice(5) - 1]} ${mo.slice(0, 4)}</h2><span class="small muted tab-num">${tt.attended} of ${tt.conducted} attended</span></div><div class="sa-rows">${list.map(([k, r]) => `<div class="sa-row"><div class="sa-row-top"><div class="sa-row-title">${esc(subjName(r.subjectId))}<div class="sa-row-sub">${shortDate(r.date)} \u00b7 ${t12(r.start)}</div></div>${statusChip(r.status)}</div><div class="sa-more">${recControls(k)}</div></div>`).join('')}</div>`; }).join('') : '<p class="muted">No marked lectures yet.</p>'}</div>`;
    }
    return `<div class="sa-view"><div class="sa-h"><h2 style="font-size:28px">Calendar</h2>${seg('calView', [['grid', 'Month'], ['agenda', 'History']], ui.calView)}</div>${filters}<p class="small muted tab-num" style="margin-top:var(--s2)">${MONTHS[m - 1]}: ${mt.attended} present, ${mt.missed} absent${mt.cancelled + mt.holiday ? `, ${mt.cancelled + mt.holiday} cancelled or holiday` : ''}.</p>${body}</div>`;
  }

  function vSubjects() {
    if (ui.subj) return vSubjectDetail();
    const subs = subjects();
    return `<div class="sa-view"><div class="sa-h"><h2 style="font-size:28px">Subjects</h2><button class="sa-btn primary sm" data-act="sheet" data-t="subject">${ic('plus', 18)}Add subject</button></div>
      <p class="small muted" style="margin-bottom:var(--s4)">${esc(semName())} \u00b7 ${subs.length} subjects \u00b7 ${subs.reduce((a, s) => a + (+s.credits || 0), 0)} credits</p>
      ${subs.length ? `<div class="sa-rows">${subs.map(subjectRow).join('')}</div>` : empty('No subjects in this semester', 'Add subjects with their code, credits and faculty.', '<button class="sa-btn primary" data-act="sheet" data-t="subject">Add a subject</button>')}${subs.length ? `<button type="button" class="sa-btn primary sm block sa-share-btn" data-act="shareOpen">${ic('share', 18)}Share your journey</button>` : ''}</div>`;
  }
  function vSubjectDetail() {
    const s = subj(ui.subj); if (!s) { ui.subj = null; return vSubjects(); }
    const t = statsOf(s); const p = L.pct(t.attended, t.conducted); const st = standing(t.attended, t.conducted);
    const recs = Object.entries(state.records).filter(([, r]) => r.subjectId === s.id).sort((a, b) => (b[1].date + (b[1].start || '')).localeCompare(a[1].date + (a[1].start || '')));
    const mk = L.marksFor(ruleOf(s), p);
    return `<div class="sa-view" style="view-transition-name:subj-${s.id}"><button class="sa-link" data-act="closeSubj" style="margin-left:-4px">${ic('chevL', 18)} All subjects</button>
      <div class="sa-h" style="margin-top:var(--s2)"><div><h2 style="font-size:28px;letter-spacing:-.02em">${esc(s.name)}</h2><p class="small muted">${esc(s.code || '')}${s.code ? ' \u00b7 ' : ''}${s.credits} credits${s.faculty ? ' \u00b7 ' + esc(s.faculty) : ''}</p></div></div>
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
    if (!subs.length) return `<div class="sa-view">${empty('Add subjects first', (state.useWeekly ? 'A timetable assigns your subjects to weekly time slots.' : 'Add subjects first, then plan your days.'), `<div class="sa-wrapchips"><button class="sa-btn primary sm" data-act="sheet" data-t="subject">Add a subject</button><label class="sa-btn sm">${ic('image', 18)}Timetable photo<input class="sa-file" type="file" accept="image/*" data-in="timetablePhoto"></label></div>`)}</div>`;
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
  function tAttendance() {
    const c = ui.calc;
    return `<div class="sa-card"><div class="sa-form"><div class="sa-two"><div class="sa-field"><label for="cs">Subject</label><select id="cs" class="sa-input" data-in="calc.subj">${subjectOptions(c.subj, 'All subjects')}</select></div>
      <div class="sa-field"><label>Numbers</label>${seg('calManual', [[0, 'My data'], [1, 'Type']], c.manual ? 1 : 0)}</div></div>
      ${c.manual ? `<div class="sa-two"><div class="sa-field"><label for="ma">Attended</label><input id="ma" class="sa-input" type="number" min="0" inputmode="numeric" data-in="calc.a" value="${esc(c.a)}"></div><div class="sa-field"><label for="mc">Conducted</label><input id="mc" class="sa-input" type="number" min="0" inputmode="numeric" data-in="calc.c" value="${esc(c.c)}"></div></div>` : ''}
      <div class="sa-field"><label for="tg">Target attendance</label><div class="sa-big-input"><span class="sa-big num tgv">${state.target}<small>%</small></span></div>
        <div class="sa-slider" style="--p:${(state.target - 40) / 50}"><i></i><b></b><input id="tg" type="range" min="40" max="90" step="5" value="${state.target}" data-in="target" aria-label="Target attendance percent"></div></div>
      <div id="calc-out">${calcOut()}</div></div></div>`;
  }
  function tMarks() {
    const subs = subjects(); if (!subs.length) return empty('Add subjects first', 'Marks are worked out per subject.', '<button class="sa-btn primary" data-act="sheet" data-t="subject">Add a subject</button>');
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
    let pv = ''; if (m1) { const tot = (+c.expInternal || 0) + (+c.expExternal || 0); const mx = (+c.maxInternal || 0) + (+c.maxExternal || 0); if (tot > 0 && mx > 0) { const gr = L.gradeFor(g, L.coursePercent(c, tot)); pv = `<span class="sa-chip">${tot} / ${mx} \u00b7 ${gr.label} \u00b7 ${gr.point}</span>`; } }
    return `<div class="sa-row"><div class="sa-row-top"><div class="sa-field" style="flex:1;min-width:0"><label>Subject</label><input class="sa-input" data-in="course:${c.id}:name" value="${esc(c.name)}" placeholder="Subject name"></div><div class="sa-field" style="width:84px;flex:none"><label>Credits</label><input class="sa-input" type="number" min="0" step="0.5" inputmode="decimal" data-in="course:${c.id}:credits" value="${esc(c.credits)}"></div></div>
      <div class="sa-two">${m1 ? num('expInternal', 'Internal') + num('maxInternal', 'Internal out of') + num('expExternal', 'External') + num('maxExternal', 'External out of') : num('minInternal', 'Internal low') + num('maxExpInternal', 'Internal high') + num('minExternal', 'External low') + num('maxExpExternal', 'External high')}</div>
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
    const body = ui.tools === 'attendance' ? tAttendance() : ui.tools === 'marks' ? tMarks() : tGpa();
    return `<div class="sa-view"><div class="sa-h"><h2 style="font-size:28px">Plan</h2></div><div style="margin-bottom:var(--s4)">${seg('tools', [['attendance', 'Attendance'], ['marks', 'Marks'], ['gpa', 'GPA']], ui.tools, 'current', 'full')}</div>${body}</div>`;
  }

  function vSettings() {
    const sec = (key, title, hint, inner) => `<details class="sa-collapse" ${ui.sec[key] ? 'open' : ''}><summary data-act="sec" data-v="${key}"><span class="sa-collapse-t"><b>${title}</b><span class="small muted">${hint}</span></span><span class="sa-collapse-chev">${ic('chevR', 18)}</span></summary><div class="sa-collapse-body">${inner}</div></details>`;
    return `<div class="sa-view"><div class="sa-h"><h2 style="font-size:28px">Settings</h2></div>
      ${installCard()}<div style="height:24px"></div>
      <div class="sa-card sa-toggle-card"><div class="sa-toggle-txt"><b>Use weekly timetable</b><span class="small muted">${state.useWeekly ? 'On. Every day fills from your weekly timetable. A day you plan yourself still wins.' : 'Off. Days stay empty until you plan them.'}</span></div><button type="button" class="sa-switch" role="switch" aria-checked="${!!state.useWeekly}" aria-label="Use weekly timetable" data-act="tglWeekly"><i></i></button></div><div style="height:16px"></div>
      <div class="sa-card sa-toggle-card"><div class="sa-toggle-txt"><b>Attendance reminders</b><span class="small muted">${notifOn() ? 'On. If a subject is below ' + state.target + '%, you hear about it on day 1, day 3 and day 7 of being low, then it goes quiet until the number moves again. Android decides when the daily check runs, so it can land late or skip a day.' : 'Off. Turn on and SmartAttend tells you when a subject drops below ' + state.target + '%, on day 1, day 3 and day 7 of it being low, with the number of lectures that fix it.'}</span></div><button type="button" class="sa-switch" role="switch" aria-checked="${notifOn()}" aria-label="Attendance reminders" data-act="tglNotify"><i></i></button></div><div style="height:16px"></div>
      <div class="sa-card"><form class="sa-form" data-form="settings">
        <div class="sa-two">${field('Min attendance %', input('target', state.target, 'type="number" min="40" max="90" inputmode="numeric"'))}${field('Semester ends', `<div class="sa-datebox"><div class="sa-input sa-datetxt" aria-hidden="true">${dmy(state.semEnd) || 'dd/mm/yyyy'}</div>${input('semEnd', state.semEnd, 'type="date" data-in="dmy" aria-label="Semester ends"')}</div>`)}</div>
        ${field('Current semester', `<select class="sa-input" name="sem">${state.semesters.map(s => `<option value="${s.id}" ${s.id === state.sem ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>`)}
        ${field('Add a semester', input('newSem', '', `placeholder="${esc(nextSemName())}" autocomplete="off"`))}
        ${sec('grades', 'Grading system', 'Grade points and minimum marks', `<div><div class="sa-rows sa-grades"><div class="sa-three sa-thead" style="padding:0 0 var(--s2);border-bottom:1px solid var(--line-strong)"><span class="micro">Grade</span><span class="micro">Points</span><span class="micro">Min marks (%)</span></div>${state.grades.map((g, i) => `<div class="sa-three" style="padding:var(--s1) 0"><input class="sa-input" name="gl${i}" value="${esc(g.label)}" aria-label="Grade"><input class="sa-input" name="gp${i}" value="${g.point}" type="number" step="0.5" inputmode="decimal" aria-label="Grade points"><input class="sa-input" name="gm${i}" value="${g.min}" type="number" inputmode="decimal" aria-label="Minimum percent"></div>`).join('')}</div><p class="small muted" style="margin-top:var(--s2)">Grade, points, minimum percent of total marks.</p>`)}
        <button class="sa-btn primary block" type="submit">Save settings</button></form></div>
      ${sec('rule', 'Attendance to marks rule', 'Max ' + state.rule.max + ' marks \u00b7 minimum ' + state.rule.minElig + '%', `<p class="small muted" style="margin-bottom:var(--s3)">${state.rule.slabs.length} slabs. Individual subjects can override it in Plan.</p><button class="sa-btn sm" data-act="sheet" data-t="rule" data-sid="">${ic('edit', 18)}Edit rule</button>`)}
      ${sec('backup', 'Backup and restore', 'Download, export or restore your data', `<div class="sa-form">
        <p class="small muted">Your data lives only in this browser. Download a backup to move it or keep it safe. The backup file carries your timetable photos; the text version does not.</p>
        <div class="sa-wrapchips"><button class="sa-btn" data-act="exportJson">Download backup</button><button class="sa-btn" data-act="exportCsv">Export attendance CSV</button><button class="sa-btn ghost" data-act="showBackup">${ui.backupText ? 'Hide' : 'Show'} backup text</button></div>
        ${ui.backupText ? `<textarea class="sa-input" readonly aria-label="Backup text">${esc(JSON.stringify(state))}</textarea>` : ''}
        <div class="sa-field"><label for="restore-file">Restore from a backup file</label><input id="restore-file" class="sa-input" style="padding-top:var(--s3)" type="file" accept="application/json,.json" data-in="restoreFile"></div>
        <div class="sa-field"><label for="restore-text">Or paste backup text</label><textarea id="restore-text" class="sa-input" placeholder="Paste backup JSON here"></textarea></div>
        <button class="sa-btn" data-act="restoreText">${ui.confirm === 'restore' ? 'Tap again to replace all data' : 'Restore from pasted text'}</button></div>`)}
      ${sec('data', 'Erase data', 'Erase everything on this device', `<div class="sa-wrapchips"><button class="sa-btn danger" data-act="wipe">${ui.confirm === 'wipe' ? 'Tap again to erase everything' : 'Erase all data'}</button></div>`)}</div>`;
  }

  /* sheets */
  function sheetHtml() {
    const sh = ui.sheet; if (!sh) return '';
    const close = '<button type="button" class="sa-btn ghost" data-act="closeSheet">Cancel</button>';
    if (sh.t === 'confirm') return `<dialog class="sa-sheet sa-confirm" aria-label="Confirm"><div class="grab"></div><h2>${esc(sh.title)}</h2><p class="sa-confirm-msg">${esc(sh.msg)}</p><div class="sa-confirm-btns"><button type="button" class="sa-btn" data-act="confirmNo">Cancel</button><button type="button" class="sa-btn dangerfill" data-act="confirmYes">Delete</button></div></dialog>`;
    let inner = '';
    if (sh.t === 'share') { inner = shareSheetHtml(); return `<dialog class="sa-sheet sa-share" aria-label="Share your journey"><div class="grab"></div>${inner}<button type="button" class="sa-btn ghost" data-act="closeSheet">Close</button></dialog>`; }
    if (sh.t === 'subject') { const s = sh.id ? subj(sh.id) : { name: '', code: '', faculty: '', credits: 3 };
      inner = `<h2>${sh.id ? 'Edit subject' : 'Add subject'}</h2><form class="sa-form" data-form="subject" data-id="${sh.id || ''}">${field('Name', input('name', s.name, 'required autocomplete="off"'))}${field('Short name (optional, filters only)', input('shortName', s.shortName === undefined ? (filterName(s) === s.name ? '' : filterName(s)) : s.shortName, 'autocomplete="off"'))}<div class="sa-two">${field('Code', input('code', s.code))}${field('Credits', input('credits', s.credits, 'type="number" min="0" step="0.5" inputmode="decimal"'))}</div>${field('Faculty (optional)', input('faculty', s.faculty))}${field('Semester', `<select class="sa-input" name="sem">${state.semesters.map(x => `<option value="${x.id}" ${x.id === (s.sem || state.sem) ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`)}<div class="sa-pa"><button class="sa-btn primary" type="submit">Save</button>${close}</div></form>`; }
    if (sh.t === 'slot') { const sl = sh.id ? state.slots.find(x => x.id === sh.id) : { subjectId: subjects()[0] && subjects()[0].id, dow: sh.dow ?? ui.ttDay, start: '09:00', end: '10:00', room: '', faculty: '' };
      inner = `<h2>${sh.id ? 'Edit lecture' : 'Add repeating lecture'}</h2><form class="sa-form" data-form="slot" data-id="${sh.id || ''}">${field('Subject', `<select class="sa-input" name="subjectId">${subjectOptions(sl.subjectId)}</select>`)}${field('Day', `<select class="sa-input" name="dow">${DAYS_LONG.map((d, i) => `<option value="${i}" ${sl.dow === i ? 'selected' : ''}>${d}</option>`).join('')}</select>`)}<div class="sa-two">${field('Starts', input('start', sl.start, 'type="time" required'))}${field('Ends', input('end', sl.end, 'type="time" required'))}</div><div class="sa-two">${field('Room (optional)', input('room', sl.room))}${field('Faculty (optional)', input('faculty', sl.faculty))}</div><p class="small muted">Applies from today. Earlier attendance stays as marked.</p><div class="sa-pa"><button class="sa-btn primary" type="submit">Save</button>${close}</div></form>`; }
    if (sh.t === 'dup') { const sl = state.slots.find(x => x.id === sh.id);
      inner = `<h2>Duplicate to other days</h2><form class="sa-form" data-form="dup" data-id="${sh.id}"><p class="muted">${esc(subjName(sl.subjectId))}, ${t12(sl.start)} to ${t12(sl.end)}</p><div class="sa-wrapchips">${DAYS.map((d, i) => `<label class="sa-check"><input type="checkbox" name="d${i}" ${i === sl.dow ? 'disabled' : ''}>${d}</label>`).join('')}</div><div class="sa-pa"><button class="sa-btn primary" type="submit">Duplicate</button>${close}</div></form>`; }
    if (sh.t === 'extra') { const first = sh.sid || (subjects()[0] || {}).id; const d = sh.d || todayFn();
      inner = `<h2>Add a lecture record</h2><form class="sa-form" data-form="extra">${field('Subject', `<select class="sa-input" name="subjectId">${subjectOptions(first)}</select>`)}${field('Date', `<div class="sa-datebox"><div class="sa-input sa-datetxt" aria-hidden="true">${dmy(d)}</div>${input('date', d, 'type="date" required data-in="dmy" aria-label="Date"')}</div>`)}<div class="sa-two">${field('Starts', input('start', '09:00', 'type="time"'))}${field('Ends', input('end', '10:00', 'type="time"'))}</div>${field('Status', `<select class="sa-input" name="status"><option value="present">Present</option><option value="absent">Absent</option><option value="cancelled">Cancelled</option><option value="holiday">Holiday</option></select>`)}<div class="sa-pa"><button class="sa-btn primary" type="submit">Add</button>${close}</div></form>`; }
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
      const draftBits = `<div class="sa-drafts">${sh.draft.length ? sh.draft.map((e, i) => `<div class="sa-draft"><select class="sa-input${e.subjectId ? '' : ' sa-unset'}" data-in="dd:${i}:subjectId" aria-label="Subject">${e.subjectId ? '' : `<option value="" selected disabled>Choose subject${e.code ? ' for ' + esc(e.code) : ''}</option>`}${subjectOptions(e.subjectId)}${e.code ? '<option value="__new">Add as a new subject</option>' : ''}</select><input class="sa-input" type="time" value="${e.start}" data-in="dd:${i}:start" aria-label="Starts" required><input class="sa-input" type="time" value="${e.end}" data-in="dd:${i}:end" aria-label="Ends" required><button type="button" class="sa-icon-btn" data-act="ddDel" data-i="${i}" aria-label="Remove lecture">${ic('x', 16)}</button>${(() => { const m = entMark(sh.d, e); return `<div class="sa-pa2" role="group" aria-label="Attendance"><button type="button" data-act="ddMark" data-i="${i}" data-s="present" class="${m === 'present' ? 'onp' : ''}" aria-pressed="${m === 'present'}" aria-label="Present">P</button><button type="button" data-act="ddMark" data-i="${i}" data-s="absent" class="${m === 'absent' ? 'ona' : ''}" aria-pressed="${m === 'absent'}" aria-label="Absent">A</button></div>`; })()}</div>`).join('') : `<p class="small muted">${sh.photoOnly ? 'The lectures read from the photo show here.' : 'Tap a subject or copy another day.'}</p>`}</div>`;
      const errBits = (() => { const u = sh.draft.filter(e => !e.subjectId).length; return sh.err === 'unset' && u ? `<p class="sa-note bad" role="alert" data-err="1">Pick a subject for ${u === 1 ? '1 lecture' : u + ' lectures'} to save. They are marked above.</p>` : sh.err === 'time' ? '<p class="sa-note bad" role="alert" data-err="1">Each lecture needs an end time after its start.</p>' : sh.err === 'dupe' && sh.errDupe ? `<p class="sa-note bad" role="alert" data-err="1">${esc(subjName(sh.errDupe.subjectId))}, ${t12(sh.errDupe.start)} to ${t12(sh.errDupe.end)}, is in this plan twice. Remove one of them.</p>` : ''; })();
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
    return `<dialog class="sa-sheet" aria-label="Form"><div class="grab"></div>${inner}</dialog>`;
  }

  /* ---------- shell ---------- */
  const TABS = [['today', 'Today', 'today'], ['timetable', 'Timetable', 'clock'], ['subjects', 'Subjects', 'book'], ['calendar', 'Calendar', 'calendar'], ['tools', 'Plan', 'calc']];
  function theme() { return state.theme === 'auto' ? (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'paper') : state.theme; }
  function view() { return { today: vToday, calendar: vCalendar, subjects: vSubjects, timetable: vTimetable, tools: vTools, settings: vSettings }[ui.tab](); }
  // Android paints the status bar and the navigation bar from theme-color, so both are kept on
  // the app's own canvas colour for the theme in use: Canvas in light, night canvas in dark.
  function paintChrome(th) {
    const night = th === 'night';
    document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.setAttribute('content', night ? '#121417' : '#F4EFE6'));
    const h = document.documentElement; if (h) h.style.backgroundColor = night ? '#121417' : '';
    if (document.body) document.body.style.backgroundColor = night ? '#121417' : '';
  }
  function render() {
    const keepScroll = window.scrollY; const th = theme(); paintChrome(th);
    const fab = ui.tab === 'settings' ? '' : `<div class="sa-fab-wrap ${ui.fab ? 'open' : ''}"><div class="sa-fab-scrim" data-act="fab" aria-hidden="true"></div><div class="sa-fab-menu" ${ui.fab ? '' : 'inert'}><button data-act="sheet" data-t="subject">${ic('book', 18)}Add subject</button><button data-act="sheet" data-t="extra" data-d="${todayFn()}">${ic('note', 18)}Add lecture record</button><button data-act="sheet" data-t="holiday">${ic('sun', 18)}Mark holiday</button></div><button class="sa-fab" data-act="fab" aria-expanded="${ui.fab}" aria-label="Add">${ic('plus', 26)}</button></div>`;
    const nextHtml = `<div class="sa ${opts.hosted ? 'hosted' : ''}" data-theme="${th}"><div class="sa-shell"><nav class="sa-nav" data-pill="nav" aria-label="Main">${TABS.map(([k, l, i]) => `<button data-act="tab" data-v="${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${ic(i)}<span>${l}</span></button>`).join('')}<span class="pill"></span></nav>
      <main class="sa-main"><header class="sa-top"><div class="sa-brand"><span class="sa-logo">${MARK_HDR}</span>SmartAttend</div><div class="sa-top-actions"><button class="sa-icon-btn" data-act="theme" aria-label="Switch to ${th === 'night' ? 'warm paper' : 'night'} theme"><span class="sa-swap">${ic(th === 'night' ? 'sun' : 'moon', 20)}</span></button><button class="sa-icon-btn" data-act="tab" data-v="settings" aria-label="Settings">${ic('gear', 20)}</button></div></header>${view()}${opts.hosted ? fab : ''}</main>${opts.hosted ? '' : fab}${sheetHtml()}${ui.splash ? `<div class="sa-splash">${MARK_SPLASH(th)}</div>` : ''}</div></div>`;
    const sig = [ui.tab, ui.subj || '', th, ui.sheet ? [ui.sheet.t, ui.sheet.id || '', ui.sheet.d || '', ui.sheet.sid || ''].join('~') : '', opts.hosted ? 1 : 0].join('|');
    let morphed = false;
    if (root.firstElementChild && !ui.splash && sig === lastSig) {
      morphed = true;
      const tpl = document.createElement('template'); tpl.innerHTML = nextHtml; morphKids(root, tpl.content);
    } else root.innerHTML = nextHtml;
    lastSig = sig;
    ui.splash = false;
    const spEl = root.querySelector('.sa-splash');
    if (spEl) { const dropSplash = () => { if (spEl.isConnected) spEl.remove(); }; spEl.addEventListener('animationend', dropSplash, { once: true }); setTimeout(dropSplash, 2400); }
    if (!morphed) root.style.setProperty('--wphase', ((document.timeline.currentTime / 1000) % 1.6).toFixed(3) + 's');
    window.scrollTo(0, ui.tab !== lastTab ? 0 : keepScroll); lastTab = ui.tab;
    placePills(); if (ui.toast) paintToast();
    const dlg = root.querySelector('dialog.sa-sheet');
    document.documentElement.classList.toggle('sa-locked', !!dlg);
    if (dlg && !morphed) enableSheetDrag(dlg);
    if (dlg && dlg.classList.contains('sa-share')) { paintShare(); if (!morphed) wireShareSheet(dlg); }
    if (dlg && !morphed) { try { dlg.showModal(); } catch (e) { dlg.setAttribute('open', ''); } dlg.addEventListener('cancel', ev => { ev.preventDefault(); ui.sheet = null; render(); }); dlg.addEventListener('click', ev => { if (ev.target === dlg) { ui.sheet = null; render(); } }); const f = dlg.querySelector('input:not([type=checkbox]),select'); if (f && matchMedia('(pointer:fine)').matches) f.focus(); }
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

  /* ---------- actions ---------- */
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
  const blankCourse = () => ({ id: L.uid(), name: '', credits: 3, maxInternal: 40, maxExternal: 60, expInternal: 30, expExternal: 40, minInternal: 24, minExternal: 24, maxExpInternal: 36, maxExpExternal: 54 });

  async function onClick(e) {
    const sb = e.target.closest('button[type=submit]'); if (sb && sb.form && sb.form.matches('[data-form]')) { e.preventDefault(); const f = sb.form; if (!f.checkValidity()) { f.reportValidity(); return; } onSubmit({ target: f, preventDefault() {} }); return; }
    const el = e.target.closest('[data-act]'); if (!el) { if (ui.fab && !e.target.closest('.sa-fab-wrap')) setFab(false); return; }
    const a = el.dataset.act, v = el.dataset.v;
    const done = () => { save(); render(); };
    switch (a) {
      case 'tipShow': { ui.tipOpen = ui.tipOpen === el.dataset.k ? null : el.dataset.k; render(); break; }
      case 'tipOk': { ui.tipOpen = null; let t = {}; try { t = JSON.parse(localStorage.getItem('smartattend.tips') || '{}'); } catch (_) {} t[v] = 1; try { localStorage.setItem('smartattend.tips', JSON.stringify(t)); } catch (_) {} render(); break; }
      case 'tab': ui.tab = v; ui.subj = null; ui.fab = false; ui.confirm = null; render(); break;
      case 'shareOpen': ui.share = ui.share || { style: 'colorful', size: 'square', type: 'journey' }; ui.share.name = ''; ui.sheet = { t: 'share' }; render(); break;
      case 'shareStyle': shareState().style = v; syncShareUi(); break;
      case 'shareSize': shareState().size = v; syncShareUi(); break;
      case 'shareAccent': shareState().accent = v; syncShareUi(); break;
      case 'shareShow': { const sh2 = shareState(); sh2.show[v] = sh2.show[v] ? 0 : 1; syncShareUi(); break; }
      case 'shareType': { const sh3 = shareState(); sh3.type = v; syncShareUi(); const car = root.querySelector('.sa-car'); const sl = car && car.querySelector('.sa-car-slide[data-slide="' + v + '"]'); if (sl) car.scrollTo({ left: Math.max(0, sl.offsetLeft - (car.clientWidth - sl.offsetWidth) / 2), behavior: 'smooth' }); break; }
      case 'shareSave': shareSave(); break;
      case 'shareSend': shareSend(); break;
      case 'shareStory': { const sh4 = shareState(); sh4.size = 'story'; syncShareUi(); shareSend(); break; }
      case 'tglWeekly': state.useWeekly = !state.useWeekly; done(); break;
      case 'sec': e.preventDefault(); ui.sec[v] = !ui.sec[v]; render(); break;
      case 'theme': {
        state.theme = theme() === 'night' ? 'paper' : 'night'; save();
        const app = root.querySelector('.sa');
        if (!app) { render(); break; }
        const th = theme(); app.dataset.theme = th; paintChrome(th);
        const btn = app.querySelector('[data-act=theme]');
        if (btn) { btn.setAttribute('aria-label', `Switch to ${th === 'night' ? 'warm paper' : 'night'} theme`); const sw = btn.querySelector('.sa-swap'); if (sw) sw.innerHTML = ic(th === 'night' ? 'sun' : 'moon', 20); }
        break;
      }
      case 'fab': setFab(!ui.fab); break;
      case 'mark': { const l = find(el.dataset.k); if (!l) break; const s = el.dataset.s; L.setStatus(state, l, s === 'clear' ? null : (l.status === s && (s === 'present' || s === 'absent') ? null : s)); ui.more = null; done(); break; }
      case 'markAll': { const d = el.dataset.d, s = el.dataset.s; const ls = L.lecturesOn(state, d).filter(l => subjects().some(x => x.id === l.subjectId)); ls.forEach(l => L.setStatus(state, l, s)); ui.more = null; toast(ls.length ? `${ls.length} lecture${ls.length > 1 ? 's' : ''} marked ${s}` : 'Nothing to mark'); done(); break; }
      case 'more': ui.more = ui.more === el.dataset.k ? null : el.dataset.k; render(); break;
      case 'dayStep': ui.day = v === '0' ? todayFn() : L.addDays(ui.day, +v); render(); break;
      case 'month': { const [y, m] = ui.calMonth.split('-').map(Number); const d = new Date(y, m - 1 + +v, 1); ui.calMonth = `${d.getFullYear()}-${L.pad(d.getMonth() + 1)}`; ui.calSel = `${ui.calMonth}-01`; render(); break; }
      case 'calSel': ui.calSel = el.dataset.d; ui.calMonth = el.dataset.d.slice(0, 7); render(); break;
      case 'calFilter': ui.calFilter = v; render(); break;
      case 'calView': ui.calView = v; render(); break;
      case 'ttDay': ui.ttDay = +v; render(); break;
      case 'tools': ui.tools = v; render(); break;
      case 'gpaMode': ui.gpaMode = +v; render(); break;
      case 'calManual': { if (v === '1') { const sv = ui.calc.manual; ui.calc.manual = false; const x = calcBase(); ui.calc.manual = sv; ui.calc.a = x.a; ui.calc.c = x.c; } ui.calc.manual = v === '1'; render(); break; }
      case 'openSubj': ui.subj = el.dataset.id; ui.tab = 'subjects'; rerender(); break;
      case 'tglNotify': { if (notifOn()) { localStorage.setItem('smartattend.notify', 'off'); toast('Reminders off'); done(); } else { askNotify(); } break; }
      case 'closeSubj': ui.subj = null; ui.confirm = null; rerender(); break;
      case 'delSubj': { const sb = subj(el.dataset.id); ui.sheet = { t: 'confirm', title: 'Delete this subject?', msg: (sb ? sb.name : 'This subject') + ' and all of its lectures and attendance records are removed.', act: 'delSubj', id: el.dataset.id }; ui.fab = false; render(); break; }
      case 'confirmYes': { const sh = ui.sheet; if (!sh || sh.t !== 'confirm') break; const a = sh.act, id = sh.id, back = sh.back; if (a === 'delSubj') { state.subjects = state.subjects.filter(s => s.id !== id); state.slots = state.slots.filter(s => s.subjectId !== id); Object.keys(state.records).forEach(k => { if (state.records[k].subjectId === id) delete state.records[k]; }); ui.subj = null; ui.sheet = null; toast('Subject deleted'); done(); break; } if (a === 'delSlot') { ui.sheet = null; L.deleteSlot(state, id, todayFn()); toast('Removed from today onward'); done(); break; } if (a === 'delCourse') { ui.sheet = null; state.gpa.courses = state.gpa.courses.filter(c => c.id !== id); done(); break; } if (a === 'delPrev') { ui.sheet = null; state.gpa.prev = state.gpa.prev.filter(x => x.id !== id); done(); break; } break; }
      case 'confirmNo': { const sh = ui.sheet; ui.sheet = (sh && sh.back) ? sh.back : null; render(); break; }
      case 'delSlot': { const sl = state.slots.find(x => x.id === el.dataset.id); if (!sl) break; ui.sheet = { t: 'confirm', title: 'Delete this lecture?', msg: subjName(sl.subjectId) + ', ' + t12(sl.start) + ' to ' + t12(sl.end) + ' on ' + DAYS_LONG[sl.dow] + 's, is removed from today onward.', act: 'delSlot', id: sl.id }; ui.fab = false; render(); break; }
      case 'sheet': if (el.dataset.t === 'day') { const d = el.dataset.d; ui.sheet = { t: 'day', d, draft: dayEntries(d), photoOnly: el.dataset.po === '1' }; ui.fab = false; render(); break; } ui.sheet = { t: el.dataset.t, id: el.dataset.id, sid: el.dataset.sid, d: el.dataset.d, dow: el.dataset.dow !== undefined ? +el.dataset.dow : undefined }; ui.fab = false; render(); break;
      case 'ddAdd': { const sh = ui.sheet; const t = L.nextTimes(sh.draft); sh.draft.push({ subjectId: el.dataset.id, ...t }); render(); break; }
      case 'ddMark': { const sh = ui.sheet; const e = sh.draft[+el.dataset.i]; if (!e) break; e.mark = entMark(sh.d, e) === el.dataset.s ? null : el.dataset.s; render(); break; }
      case 'ddDel': ui.sheet.draft.splice(+el.dataset.i, 1); render(); break;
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
      case 'delCourse': { const c = state.gpa.courses.find(x => x.id === el.dataset.id); if (!c) break; const tot = (+c.expInternal || 0) + (+c.expExternal || 0); const max = (+c.maxInternal || 0) + (+c.maxExternal || 0); ui.sheet = { t: 'confirm', title: 'Delete this row?', msg: ((c.name || '').trim() || 'This row') + ' is removed from the plan.' + (tot > 0 ? ' It has marks typed in: ' + tot + (max ? ' of ' + max : '') + '.' : ''), act: 'delCourse', id: c.id }; ui.fab = false; render(); break; }
      case 'importCourses': state.gpa.courses = subjects().map(s => ({ ...blankCourse(), name: s.name, credits: +s.credits || 3, maxInternal: +s.maxInternal || 40, maxExternal: +s.maxExternal || 60, expInternal: 0, expExternal: 0 })); done(); break;
      case 'saveScenario': { const cs = state.gpa.courses; if (!cs.length) { toast('Add a subject first'); break; } const nm = `Scenario ${state.gpa.scenarios.length + 1}`; if (ui.gpaMode === 1) { const r = L.sgpaExpected(cs, state.grades); state.gpa.scenarios.push({ id: L.uid(), name: nm, mode: 1, v: r.value || 0 }); } else { const r = L.sgpaRange(cs, state.grades); state.gpa.scenarios.push({ id: L.uid(), name: nm, mode: 2, low: r.low.value || 0, high: r.high.value || 0 }); } done(); break; }
      case 'delScenario': state.gpa.scenarios = state.gpa.scenarios.filter(s => s.id !== el.dataset.id); done(); break;
      case 'delPrev': { const pv = state.gpa.prev.find(x => x.id === el.dataset.id); if (!pv) break; ui.sheet = { t: 'confirm', title: 'Delete this semester?', msg: (pv.name || 'This semester') + ', SGPA ' + (+pv.sgpa || 0).toFixed(2) + ' and ' + pv.credits + ' credits, is removed from your CGPA.', act: 'delPrev', id: pv.id }; ui.fab = false; render(); break; }
      case 'exportJson': { const payload = await backupPayload(); download('smartattend-backup.json', JSON.stringify(payload, null, 2), 'application/json'); break; }
      case 'exportCsv': download('smartattend-attendance.csv', L.toCSV(state), 'text/csv'); break;
      case 'showBackup': ui.backupText = !ui.backupText; render(); break;
      case 'restoreText': { const ta = root.querySelector('#restore-text'); const txt = ta ? ta.value.trim() : ''; if (ui.confirm !== 'restore') { if (!txt) { toast('Paste backup text first'); break; } ui.confirm = 'restore'; ui._rt = txt; render(); const t2 = root.querySelector('#restore-text'); if (t2) t2.value = txt; break; } try { const o = JSON.parse(ui._rt || txt); if (o && o.addSubjectsOnly === true) { ui.confirm = null; toast(addSubjectsFrom(o)); done(); break; } state = L.migrate(o); const np = await restorePhotos(o); ui.confirm = null; toast(np ? `Backup restored, ${np} photo${np > 1 ? 's' : ''}` : 'Backup restored'); done(); } catch (err) { ui.confirm = null; toast('That is not a valid backup'); render(); } break; }
    }
  }
  function onInput(e) {
    const el = e.target;
    const sk = el.dataset && el.dataset.share;
    if (sk) { const sh = shareState(); if (sk === 'name') sh.name = el.value.slice(0, 24); else if (sk === 'until') { if (!el.value) return; sh.until = el.value; } paintShare(); return; }
    if (el.dataset && el.dataset.in === 'shareLead') { const sh = shareState(); sh.lead[sh.type] = el.value; paintShare(); return; }
    const k = el.dataset && el.dataset.in; if (!k) return;
    if (k === 'siteUrl') { state.siteUrl = el.value.trim(); save(); const w = root.querySelector('.sa-qr-wrap'); const l = siteLink(); if (w) w.innerHTML = l ? qrSvg(l) : '<div class="sa-qr-empty">Open the live site to see the QR code.</div>'; const ll = root.querySelector('.sa-linkline'); if (ll) ll.textContent = l; return; }
    if (k === 'dmy') { const b = el.closest('.sa-datebox'); const t = b && b.querySelector('.sa-datetxt'); if (t && el.value) t.textContent = dmy(el.value); return; }
    if (k === 'dayDate') { if (!el.value || !ui.sheet || ui.sheet.d === el.value) return; const o = ui.sheet; const pd = o.pd || {}, od = o.od || {}; const nd = el.value; ui.sheet = { t: 'day', d: nd, draft: dayEntries(nd), pd, od, photoOnly: o.photoOnly, photo: (nd in pd) ? pd[nd] : undefined, ocr: od[nd] || null }; render(); return; }
    if (k.startsWith('dd:')) { const [, i, key] = k.split(':'); const e = ui.sheet && ui.sheet.draft[+i]; if (!e) return;
      if (key === 'subjectId' && el.value === '__new') { const nm = (e.code || '').trim().replace(/\s+/g, ' '); if (!nm) { render(); return; }
        let sb = subjects().find(x => (x.name || '').trim().toLowerCase() === nm.toLowerCase());
        if (!sb) { sb = { id: L.uid(), name: nm, shortName: '', code: '', faculty: '', credits: 0, sem: state.sem }; state.subjects.push(sb); }
        e.subjectId = sb.id; (state.codeMap = state.codeMap || {})[normCode(e.code)] = sb.id; save(); toast('Added ' + sb.name); render(); return; }
      if (key === 'subjectId' && el.value && ui.sheet.err === 'unset' && ui.sheet.draft.filter(x => x !== e && !x.subjectId).length === 0) ui.sheet.err = '';
      if (key === 'subjectId' && el.value) { e.subjectId = el.value; if (e.code) { (state.codeMap = state.codeMap || {})[normCode(e.code)] = el.value; save(); } render(); return; }
      e[key] = el.value; if (ui.sheet.err === 'time') { ui.sheet.err = ''; const m = root.querySelector('dialog [data-err]'); if (m) m.remove(); } return; }
    if (k === 'dayPhotoStart') { const f = el.files && el.files[0]; if (!f) return; const d0 = el.dataset.d || tomorrow(); processPhoto(f).then(u => { ui.sheet = { t: 'day', d: d0, draft: dayEntries(d0), photo: u }; ui.fab = false; render(); startOcr(f, ui.sheet); }).catch(() => toast('Could not read that photo')); return; }
    if (k === 'timetablePhoto') { const f = el.files && el.files[0]; if (!f) return; processPhoto(f).then(u => { const d = tomorrow(); ui.sheet = { t: 'day', d, draft: dayEntries(d), photo: u }; render(); startOcr(f, ui.sheet); }).catch(() => toast('Could not read that photo')); return; }
    if (k === 'dayPhoto') { if (e.type === 'input') return; const f = el.files && el.files[0]; if (!f) return; processPhoto(f).then(u => { if (ui.sheet && ui.sheet.t === 'day') { ui.sheet.photo = u; const pd = ui.sheet.pd || (ui.sheet.pd = {}); pd[ui.sheet.d] = u; render(); startOcr(f, ui.sheet); } }).catch(() => toast('Could not read that photo')); return; }
    if (k === 'target') { state.target = Math.max(40, Math.min(90, +el.value)); save(); const sl = el.closest('.sa-slider'); sl.style.setProperty('--p', (state.target - 40) / 50); const tv = root.querySelector('.tgv'); if (tv) tv.innerHTML = `${state.target}<small>%</small>`; const o = root.querySelector('#calc-out'); if (o) o.innerHTML = calcOut(); return; }
    if (k.startsWith('calc.')) { const key = k.slice(5); ui.calc[key] = el.value; if (key === 'subj') { render(); return; } const o = root.querySelector('#calc-out'); if (!o) return; if (key === 'remain' || key === 'p' || key === 'q') { const tmp = document.createElement('div'); tmp.innerHTML = calcOut(); ['#sim-note', '#ach-note'].forEach(sel => { const live = o.querySelector(sel); const fresh = tmp.querySelector(sel); if (live && fresh) live.innerHTML = fresh.innerHTML; }); return; } o.innerHTML = calcOut(); return; }
    if (k === 'marksSubj') { ui.marksSubj = el.value; render(); return; }
    if (k.startsWith('course:')) { const [, id, key] = k.split(':'); const c = state.gpa.courses.find(x => x.id === id); if (!c) return; c[key] = key === 'name' ? el.value : (el.value === '' ? '' : +el.value); save(); const o = root.querySelector('#gpa-out'); if (o) o.innerHTML = gpaResults(); if (ui.gpaMode === 1) { const row = el.closest('.sa-row'); const pv = row && row.querySelector('.gpa-prev'); if (pv) { const tot = (+c.expInternal || 0) + (+c.expExternal || 0); const mx = (+c.maxInternal || 0) + (+c.maxExternal || 0); if (tot > 0 && mx > 0) { const gr = L.gradeFor(state.grades, L.coursePercent(c, tot)); pv.innerHTML = `<span class="sa-chip">${tot} / ${mx} \u00b7 ${gr.label} \u00b7 ${gr.point}</span>`; } else pv.innerHTML = ''; } } return; }
    if (k === 'restoreFile') { const f = el.files && el.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = async () => { try { const o = JSON.parse(rd.result); if (o && o.addSubjectsOnly === true) { toast(addSubjectsFrom(o)); save(); render(); return; } state = L.migrate(o); const np = await restorePhotos(o); toast(np ? `Backup restored, ${np} photo${np > 1 ? 's' : ''}` : 'Backup restored'); save(); render(); } catch (err) { toast('That file is not a valid backup'); } }; rd.readAsText(f); }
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
      const cls = L.SEM4_SUBJECTS.find(x => x[2] === classCodeFor(raw));
      const code = cls ? cls[2] : ((raw.match(/^\d{2,3}/) || [])[0] || raw);
      let sb = state.subjects.find(x => normCode(x.code) === normCode(code) && x.sem === state.sem);
      if (!sb) {
        const name = cls ? cls[0] : (raw.replace(/^\d{2,3}\s*/, '').replace(/^[-.:\s]+/, '').trim() || ('Subject ' + code));
        sb = { id: L.uid(), name, shortName: cls ? cls[1] : '', code, faculty: '', credits: cls ? cls[3] : 0, sem: state.sem };
        if (cls) { sb.maxInternal = cls[4]; sb.maxExternal = cls[5]; }
        state.subjects.push(sb); made.push(name);
        if (!gpaRowFor(name)) state.gpa.courses.push(planRowFor(name));
      }
      row.subjectId = sb.id; row.how = 'made';
    });
    return made;
  }
  function startOcr(file, sh) {
    const key = file.name + '|' + file.size + '|' + file.lastModified; if (sh.ocrKey === key && sh.ocr && sh.ocr.state === 'reading') return; sh.ocrKey = key; const run = sh.ocrRun = (sh.ocrRun || 0) + 1;
    sh.ocr = { state: 'reading', pct: 0 }; const atD = sh.d; (sh.od || (sh.od = {}))[atD] = sh.ocr; render();
    readPhoto(file, subjects(), state.codeMap || {}, (st, p) => { if (ui.sheet === sh && sh.ocr && sh.ocr.state === 'reading') { const pct = Math.round(p * 100); if (pct !== sh.ocr.pct) { sh.ocr.pct = pct; render(); } } }).then(r => {
      if (ui.sheet !== sh || sh.ocrRun !== run) return;
      if (!r.rows.length) { sh.ocr = { state: 'done', msg: 'No lectures found in this photo. Add them by hand.' }; (sh.od || (sh.od = {}))[sh.d] = sh.ocr; render(); return; }
      const madeSubs = state.subjects.length ? [] : autoSubjectsFromRows(r.rows);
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
    if (kind === 'day') { const sh = ui.sheet; const d = sh.d; const nUnset = sh.draft.filter(e => !e.subjectId).length; if (nUnset) { sh.err = 'unset'; render(); focusErr(); return; } const bad = sh.draft.find(e => !e.subjectId || !e.start || !e.end || e.end <= e.start); if (bad) { sh.err = 'time'; render(); focusErr(); return; } const dupe = sh.draft.find((e, i) => e.subjectId && sh.draft.findIndex(x => x.subjectId === e.subjectId && x.start === e.start && x.end === e.end) !== i); if (dupe) { sh.err = 'dupe'; sh.errDupe = dupe; render(); focusErr(); return; } sh.err = '';
      const rows = sh.draft.map(({ id, subjectId, start, end, room }) => room ? { id, subjectId, start, end, room } : { id, subjectId, start, end });
      const prop = state.useWeekly && d >= today && rows.length > 0;
      if (prop) { L.propagateDayPlan(state, d, rows); L.clearDayPlan(state, d); }
      else if (rows.length) L.setDayPlan(state, d, rows); else L.clearDayPlan(state, d);
      { const lecs = L.lecturesOn(state, d); sh.draft.forEach(e => { if (e.mark === undefined) return; const l = lecs.find(x => x.subjectId === e.subjectId && x.start === e.start && x.end === e.end); if (l) L.setStatus(state, l, e.mark); }); }
      { const pd = sh.pd || {}; const ks = Object.keys(pd); if (ks.length) { ks.forEach(k => { const v = pd[k]; if (typeof v === 'string') { pcache[k] = v; photos.put(k, v).catch(() => {}); L.setDayPhoto(state, k, true); } else { pcache[k] = null; photos.del(k).catch(() => {}); L.setDayPhoto(state, k, false); } }); } else if (typeof sh.photo === 'string') { pcache[d] = sh.photo; photos.put(d, sh.photo).catch(() => {}); L.setDayPhoto(state, d, true); } else if (sh.photo === null) { pcache[d] = null; photos.del(d).catch(() => {}); L.setDayPhoto(state, d, false); } }
      ui.sheet = null; ui.day = d; ui.tab = 'today'; toast(prop ? `Updated from ${shortDate(d).replace(/^\S+ /, '')}` : `Saved ${shortDate(d)}`); }
    if (kind === 'subject') { const o = { name: g('name'), shortName: g('shortName'), code: g('code'), faculty: g('faculty'), credits: +g('credits') || 0, sem: g('sem') || state.sem }; const formErr = m => { let e = f.querySelector('[data-err]'); if (!e) { e = document.createElement('p'); e.className = 'sa-note bad'; e.setAttribute('role', 'alert'); e.dataset.err = '1'; f.querySelector('.sa-pa').before(e); } e.textContent = m; }; if (!o.name) { const ni = f.querySelector('[name=name]'); if (ni) { ni.value = ''; ni.focus(); } formErr('Enter a subject name. Spaces alone are not a name.'); return; } const same = state.subjects.filter(x => x.sem === o.sem && x.id !== f.dataset.id); if (same.some(x => (x.name || '').trim().toLowerCase() === o.name.toLowerCase())) { formErr('A subject named "' + o.name + '" already exists in this semester.'); return; } if (o.code && same.some(x => (x.code || '').trim().toLowerCase() === o.code.toLowerCase())) { formErr('The code "' + o.code + '" is already used by another subject in this semester.'); return; } const oldS = f.dataset.id ? subj(f.dataset.id) : null; const oldName = oldS ? oldS.name : ''; if (oldS) Object.assign(oldS, o); else state.subjects.push({ id: L.uid(), ...o }); if (oldS) { if (normName(oldName) !== normName(o.name)) { const row = gpaRowFor(oldName); if (row) row.name = o.name; } } else if (!gpaRowFor(o.name)) { state.gpa.courses.push(planRowFor(o.name)); } ui.sheet = null; }
    if (kind === 'slot') { const o = { subjectId: g('subjectId'), dow: +g('dow'), start: g('start'), end: g('end'), room: g('room'), faculty: g('faculty') }; if (!o.subjectId || !o.start || !o.end) return; if (o.end <= o.start) { toast('End time must be after start time'); return; } { const hit = overlapSlot(o.dow, o.start, o.end, f.dataset.id, today); if (hit) { let e = f.querySelector('[data-err]'); if (!e) { e = document.createElement('p'); e.className = 'sa-note bad'; e.setAttribute('role', 'alert'); e.dataset.err = '1'; f.querySelector('.sa-pa').before(e); } e.textContent = 'This clashes with ' + subjName(hit.subjectId) + ', ' + t12(hit.start) + ' to ' + t12(hit.end) + ', on ' + DAYS_LONG[o.dow] + '. Change the time or day. Overlapping lectures can\'t be added.'; return; } } if (f.dataset.id) L.editSlot(state, f.dataset.id, o, today); else state.slots.push({ id: L.uid(), ...o, from: today, to: null }); ui.ttDay = o.dow; ui.sheet = null; }
    if (kind === 'dup') { const days = DAYS.map((_, i) => i).filter(i => fd.get('d' + i)); if (!days.length) { toast('Pick at least one day'); return; } { const src = state.slots.find(x => x.id === f.dataset.id); const clash = src && days.map(i => ({ i, hit: overlapSlot(i, src.start, src.end, null, today) })).find(c => c.hit); if (clash) { toast('Clash: ' + subjName(clash.hit.subjectId) + ' on ' + DAYS_LONG[clash.i] + '. Not added.'); return; } } L.duplicateSlot(state, f.dataset.id, days, today); ui.sheet = null; toast(`Added to ${days.length} day${days.length > 1 ? 's' : ''}`); }
    if (kind === 'extra') { const date = g('date'); const sid = g('subjectId'); if (!date || !sid) return; const st = g('start'), en = g('end'); if (L.lecturesOn(state, date).some(l => l.subjectId === sid && (l.start || '') === st && (l.end || '') === en)) { let e = f.querySelector('[data-err]'); if (!e) { e = document.createElement('p'); e.className = 'sa-note bad'; e.setAttribute('role', 'alert'); e.dataset.err = '1'; f.querySelector('.sa-pa').before(e); } e.textContent = subjName(sid) + ', ' + t12(st) + (en ? ' to ' + t12(en) : '') + ', is already on ' + shortDate(date) + '.'; return; } state.records[`${date}|x${L.uid()}`] = { date, slotId: null, subjectId: sid, start: st, end: en, room: '', status: g('status') }; ui.sheet = null; ui.calSel = date; }
    if (kind === 'holiday') { const date = g('date'); const subs = subjects(); let n = 0; L.lecturesOn(state, date).filter(l => subs.some(s => s.id === l.subjectId)).forEach(l => { L.setStatus(state, l, 'holiday'); n++; }); ui.sheet = null; toast(n ? `${n} lecture${n > 1 ? 's' : ''} marked holiday` : 'No lectures on that date'); }
    if (kind === 'rule') { const slabs = []; for (let i = 0; i < 20; i++) { const a = g('from' + i), b = g('marks' + i); if (a !== '' && b !== '') slabs.push({ from: +a, marks: +b }); } const rule = { max: +g('max') || 0, minElig: +g('minElig') || 0, slabs }; const s = f.dataset.sid ? subj(f.dataset.sid) : null; if (s) s.rule = fd.get('useDefault') ? null : rule; else state.rule = rule; ui.sheet = null; }
    if (kind === 'prev') { state.gpa.prev.push({ id: L.uid(), name: g('name'), sgpa: +g('sgpa'), credits: +g('credits') }); ui.sheet = null; }
    if (kind === 'settings') { state.target = Math.max(40, Math.min(90, +g('target') || 75)); state.semEnd = g('semEnd'); state.grades = state.grades.map((x, i) => ({ label: g('gl' + i) || x.label, point: +g('gp' + i), min: +g('gm' + i) })); const ns = g('newSem'); if (ns) { const s = { id: L.uid(), name: ns }; state.semesters.push(s); state.sem = s.id; } else state.sem = g('sem') || state.sem; toast('Settings saved'); }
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
  if (opts.sharedFile) processPhoto(opts.sharedFile).then(u => { ui.tab = 'timetable'; ui.sheet = { t: 'day', d: tomorrow(), draft: dayEntries(tomorrow()), photo: u }; render(); startOcr(opts.sharedFile, ui.sheet); }).catch(() => toast('Could not read the shared photo'));
  if (seedPlanFromSubjects()) save();
  { const sp = new URLSearchParams(location.search).get('subject'); if (sp && state.subjects.some(s => s.id === sp)) { ui.subj = sp; ui.tab = 'subjects'; } }
  document.addEventListener('visibilitychange', () => { if (document.hidden) checkReminders(); });
  try { navigator.serviceWorker.addEventListener('message', e => { const id = e.data && e.data.subject; if (id && state.subjects.some(s => s.id === id)) { ui.subj = id; ui.tab = 'subjects'; render(); } }); } catch (e) {}
  setTimeout(checkReminders, 1200);
  render();
  return { state: () => state, ui, render };
                                                                                                                                                                                                                                                                                                                                                                                                                                                       }
