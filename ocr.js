// Reads a timetable photo on the device. The photo never leaves the phone.
// Tesseract.js (Apache-2.0): the small library files live in ./ocr/. Everything loads only when a photo is read.

const CONF = { '(': '0', ')': '0', O: '0', o: '0', D: '0', l: '1', I: '1', '|': '1', '%': '5', S: '5', s: '5', B: '8' };
const fixDigits = s => s.split('').map(c => CONF[c] ?? c).join('');

export const normCode = c => (c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

// Times are stored 24-hour. Sheets print either form:
// 24-hour (13:20) when any hour on the sheet is over 12, otherwise 12-hour, where 8 to 11 are
// morning and 12 and 1 to 7 are afternoon unless the line says am or pm.
const pad2 = n => String(n).padStart(2, '0');
function to24(h, m, mode, pm, am) {
  h = +h; m = +m;
  if (!(m >= 0 && m < 60)) return null;
  if (mode === 'h24') { if (!(h >= 0 && h <= 23)) return null; return pad2(h) + ':' + pad2(m); }
  if (!(h >= 1 && h <= 12)) return null;
  if (pm) { if (h < 12) h += 12; }
  else if (am) { if (h === 12) h = 0; }
  else if (h >= 1 && h <= 7) h += 12;
  return pad2(h) + ':' + pad2(m);
}

const RANGE = /(\d{1,2})\s*[:.;]\s*([0-9OoDlI(%|SsB]{2})\s*(?:to|t0|[-\u2013\u2014])?\s*0?\s*(\d{1,2})\s*[:.;]\s*([0-9OoDlI(%|SsB]{2})\s*(.*)$/i;
const DATE = /(\d{1,2})\s*[^\d\s]{0,2}\s*[/\-.]\s*[^\d\s]{0,2}(\d{1,2})\s*[/\-.]\s*(20\d\d)/;

// Clean up the letters read for a code. O and 0 get mixed up a lot.
export function cleanCode(raw) {
  let c = (raw || '').replace(/[|\[\]{}_~`"'\u201c\u201d]/g, ' ').replace(/\s+/g, ' ').trim();
  if (/^[-\u2013\u2014.\s]*$/.test(c)) return '-';
  const letters = (c.match(/[A-Za-z]/g) || []).length;
  if (letters >= 2) c = c.replace(/0(?=[A-Za-z])|(?<=[A-Za-z])0(?![0-9])/g, 'O');
  return c.toUpperCase();
}

// Ways a subject name can be shortened: IT Business Communication - II can be ITBC, Value Added Course can be VAC.
const WORDS = /^(and|of|the|for|to|in|using|with)$/i;
function acronyms(name) {
  const w = (name || '').replace(/\(.*?\)/g, ' ').split(/[^A-Za-z0-9#.]+/).filter(x => x && !WORDS.test(x) && !/^[0-9IVX]+$/i.test(x) && !/^SEC/i.test(x));
  const first = w.map(x => x[0]).join('').toUpperCase();
  const keepCaps = w.map(x => (x.length <= 3 && x === x.toUpperCase() ? x : x[0])).join('').toUpperCase();
  return [...new Set([first, keepCaps])].map(normCode).filter(Boolean);
}
const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };

// The user's own short names for his subject codes, as he gave them (301 ITBC ... 307 Practical).
// Photos that show only "LAB 1" to "LAB 5" mean 307.
const SUBJECT_CODE = { ITBC: '301', FE: '302', DS: '303', OOPS: '304', OOP: '304', CN: '305', VAC: '306', PRACTICAL: '307' };
// Short forms students write in the subject column. These map to the Semester 4 class codes,
// and only when exactly one saved subject carries that code.
const ALIAS = {
  NET: '403', CNET: '403', DOTNET: '403', CSHARP: '403', CSNET: '403',
  SEC: '406', SEC4: '406', JS: '406', JAVASCRIPT: '406', WDJ: '406', WEBD: '406',
  RDBMS: '404', DBMS: '404', NOSQL: '404',
  IOT: '402', ESIOT: '402', ES: '402', EMBEDDED: '402', FES: '402',
  ITBC: '401', ITBC2: '401', ITBCII: '401', BUSINESSCOMMUNICATION: '401',
  PRACTICAL: '405', PRAC: '405', PR4: '405', LAB4: '405',
  VAC: '407', VAC4: '407',
};
// The class code a sheet's subject column points at: 403 for ".NET", 406 for "SEC", 401 for "401".
export const classCodeFor = raw => {
  const n = normCode(raw); if (!n) return '';
  const lead = (n.match(/^\d{2,3}/) || [])[0];
  if (lead && /^40[1-7]$/.test(lead)) return lead;
  return ALIAS[n] || '';
};
export const subjectCodeFor = code => { const n = normCode(code); if (SUBJECT_CODE[n]) return SUBJECT_CODE[n]; if (/^LAB\s*[-\s]?\d?\b/i.test((code || '').trim()) ) return '307'; return ''; };

// Find the subject from the letters only: saved match, short name, initials, or a close spelling.
// Returns '' when it is not clear which subject, never a guess between two.
export function matchSubject(code, subjects, codeMap = {}) {
  const n = normCode(code); if (!n) return '';
  if (codeMap[n] && subjects.some(s => s.id === codeMap[n])) return codeMap[n];
  // His rule, 20 Dec: a sheet that writes LAB (or Practical, or PRAC, with or without a
  // number) is the practical subject, not a question for him. It points at the subject whose
  // name is a practical with the same number, so it works for any practical, not just one row.
  // Nothing here guesses between two practicals: an unclear one still opens the picker.
  const pracId = (() => {
    // His rule, 20 Dec: "Lab, lab-1, lab-2, upto 5 = practical -4". A sheet writes the practical
    // as LAB, LAB 1, LAB-1, LAB1 and so on up to 5, and every one of those is his one subject
    // whose name has Practical in it, whatever number the sheet prints. Two subjects with
    // Practical in the name means the picker still asks; never a guess between them.
    const lab = /^\s*lab\s*[-\u2013\u2014.]?\s*([1-5])?\s*$/i.test(String(code || ''));
    if (lab) { const pracs2 = subjects.filter(s => /practical/i.test(String(s.name || ''))); return pracs2.length === 1 ? pracs2[0].id : ''; }
    if (!/^\s*(lab|practical|prac)\b/i.test(String(code || ''))) return '';
    const num = (String(code || '').match(/(\d{1,2})\s*$/) || [])[1] || '';
    const pracs = subjects.filter(s => /^\s*practical\b/i.test(String(s.name || '')));
    if (!pracs.length) return '';
    if (num) { const hit = pracs.filter(s => ((String(s.name || '').match(/(\d{1,2})\s*$/) || [])[1] || '') === num); return hit.length === 1 ? hit[0].id : ''; }
    return pracs.length === 1 ? pracs[0].id : '';
  })();
  if (pracId) return pracId;
  // His call, 20 Dec: the sheet writes OT for IoT, so that lands on the IoT subject too. Only
  // when there is exactly one IoT subject to land on; otherwise the picker still asks.
  if (/^\s*o\s*t\s*$/i.test(String(code || ''))) {
    const iot = subjects.filter(s => /\biot\b/i.test(String(s.name || '')) || /^iot$/i.test(String(s.shortName || '').trim()));
    if (iot.length === 1) return iot[0].id;
  }
  // A code the student mapped by hand always wins, and one code maps to at most one subject.
  { const own = subjects.filter(s => (Array.isArray(s.aliases) ? s.aliases : []).some(a => normCode(a) === n));
    if (own.length === 1) return own[0].id; }
  const al = ALIAS[n]; if (al) { const hit = subjects.filter(s => normCode(s.code) === al); if (hit.length === 1) return hit[0].id; }
  const sc = subjectCodeFor(code); if (sc) { const hit = subjects.filter(s => normCode(s.code) === sc); if (hit.length === 1) return hit[0].id; }
  const lead = (n.match(/^\d{2,3}/) || [])[0];
  if (lead) { const hit = subjects.filter(s => normCode(s.code) === lead); if (hit.length === 1) return hit[0].id; }
  const base = normCode(code.replace(/\(.*?\)/g, ''));
  const score = s => {
    let best = 0;
    for (const k of [s.shortName, s.code].map(normCode).filter(Boolean)) { if (k === n || k === base) best = 5; else if (k.length >= 3 && lev(k, n) <= 1) best = Math.max(best, 3); }
    for (const a of acronyms(s.name)) { if (a === n || a === base) best = Math.max(best, 4); else if (n.length >= 2 && a.length > n.length && a.startsWith(n)) best = Math.max(best, 2); }
    const nm = normCode(s.name); if (n.length >= 3 && nm.startsWith(n)) best = Math.max(best, 3);
    return best;
  };
  const ranked = subjects.map(s => [score(s), s.id]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]);
  if (!ranked.length || (ranked.length > 1 && ranked[0][0] === ranked[1][0])) return '';
  return ranked[0][1];
}

// Find the subject from the weekly timetable: same weekday, same start and end time.
export function matchSlot(row, weekly) {
  const mins = t => +t.slice(0, 2) * 60 + +t.slice(3);
  const hit = weekly.filter(sl => Math.abs(mins(sl.start) - mins(row.start)) <= 5 && Math.abs(mins(sl.end) - mins(row.end)) <= 5);
  const ids = [...new Set(hit.map(h => h.subjectId))];
  return ids.length === 1 ? ids[0] : '';
}

// Turn the text into a date and lecture rows.
export function parseTimetable(text, subjects = [], codeMap = {}) {
  let date = null; const raw = [];
  for (const line0 of (text || '').split(/\n/)) {
    const line = line0.replace(/[\u00a2\u00a3\u20ac]/g, '').replace(/[\\$&*^~]/g, ' ').replace(/(\d)\s*[:.;]\s*(\S{1,2})\s*\/\s*(?=to|t0)/gi, '$1:$2 ');
    // am and pm are dropped from the line so the two times read, then put back per time.
    const marks = [];
    const plain = line.replace(/\b([ap])\.?\s?m\.?\b/gi, (t0, ap, off) => { marks.push({ ap: ap.toLowerCase(), at: off }); return ' '; });
    const m = plain.match(RANGE);
    if (m) {
      const tail = m[5] || '';
      const code = cleanCode(tail);
      const half = plain.length / 2;
      let startMark = null, endMark = null;
      if (marks.length >= 2) { startMark = marks[0]; endMark = marks[1]; }
      else if (marks.length === 1) { if (marks[0].at > half) endMark = marks[0]; else startMark = marks[0]; }
      raw.push({ h1: m[1], m1: fixDigits(m[2]), h2: m[3], m2: fixDigits(m[4]),
        pm: (startMark && startMark.ap === 'p'), am: (startMark && startMark.ap === 'a'),
        pm2: (endMark && endMark.ap === 'p'), am2: (endMark && endMark.ap === 'a'),
        code, free: code === '-' });
      continue;
    }
    if (!date) { const d = line.match(DATE); if (d) { const dd = +d[1], mm = +d[2], yy = +d[3]; const t = new Date(Date.UTC(yy, mm - 1, dd)); if (mm >= 1 && mm <= 12 && t.getUTCDate() === dd) date = `${yy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`; } }
  }
  // One form for the whole photo: a sheet with 13:00 or 14:10 on it is printed 24-hour.
  const mode = raw.some(r => +r.h1 > 12 || +r.h2 > 12 || +r.h1 === 0 || +r.h2 === 0) ? 'h24' : 'h12';
  const rows = raw.map(r => ({ ...r, start: to24(r.h1, r.m1, mode, r.pm, r.am), end: to24(r.h2, r.m2, mode, r.pm2, r.am2) }));
  // A start time that could not be read: the lecture usually starts when the one before it ended.
  rows.forEach((r, i) => { if (!r.start && i > 0 && rows[i - 1].end) { r.start = rows[i - 1].end; r.guess = true; } });
  // A break in the day is not a lecture. A sheet prints it as a word (BREAK, LUNCH, RECESS,
  // INTERVAL, a free slot) or leaves the subject cell empty for a short gap.
  // His rule, 20 Dec: "Break ko ye subject count nahi karna chahiye" - the row is skipped whole,
  // so it never becomes a lecture and never asks him to pick or add a subject for it. The rows
  // after it keep their own times, because each row reads its own start and end.
  const minsOf = (a, b) => { const t = s => +String(s).slice(0, 2) * 60 + +String(s).slice(3); return t(b) - t(a); };
  const isGap = r => {
    const c = String(r.code || '').toUpperCase().replace(/^8(?=[A-Z])/, 'B');
    if (c && /^(BREAK|BREAKS|BRK|LUNCH|RECESS|INTERVAL|GAP|FREE|SHORT\s*BREAK|TEA\s*BREAK|COFFEE\s*BREAK|SNACK\s*BREAK|REFRESHMENTS?|PRAYER|ASSEMBLY|SPORTS?\s*BREAK)\b/.test(c)) return true;
    if (!r.code && r.start && r.end) { const d = minsOf(r.start, r.end); return d > 0 && d <= 30; }
    return false;
  };
  const kept = rows.filter(r => !isGap(r));
  const ok = r => !r.free && r.code && r.start && r.end && r.end > r.start;
  const out = kept.filter(ok).map(r => ({ start: r.start, end: r.end, code: r.code, guess: !!r.guess, subjectId: '', how: '' }));
  out.forEach(r => { const id = matchSubject(r.code, subjects, codeMap); if (id) { r.subjectId = id; r.how = 'code'; } });
  return {
    date, rows: out,
    free: rows.filter(r => r.free).length,
    gaps: rows.filter(isGap).length,
    unreadable: kept.filter(r => !r.free && !ok(r)).length,
  };
}

// Clean a picture for reading: enlarge it, make it black on white, and wipe the table lines.
export async function prepare(file) {
  const full = await createImageBitmap(file);
  // Photos and screenshots often have dark bars around the table. Find the light area and keep only that, or the bars count as table lines.
  let sx = 0, sy = 0, sw = full.width, sh = full.height;
  { const q = Math.min(1, 400 / Math.max(full.width, full.height)), qw = Math.max(1, Math.round(full.width * q)), qh = Math.max(1, Math.round(full.height * q));
    const qc = document.createElement('canvas'); qc.width = qw; qc.height = qh; const qx = qc.getContext('2d', { willReadFrequently: true }); qx.drawImage(full, 0, 0, qw, qh);
    const qd = qx.getImageData(0, 0, qw, qh).data, rb = new Uint32Array(qh), cb = new Uint32Array(qw); let any = 0;
    for (let y = 0; y < qh; y++) for (let xx = 0; xx < qw; xx++) { const i = 4 * (y * qw + xx); if ((qd[i] * 299 + qd[i + 1] * 587 + qd[i + 2] * 114) / 1000 > 140) { rb[y]++; cb[xx]++; any++; } }
    if (any > qw * qh * 0.02) {
      const ry = [...rb.keys()].filter(y => rb[y] > qw * 0.15), rx = [...cb.keys()].filter(xx => cb[xx] > qh * 0.03);
      if (ry.length && rx.length) { const m = 2, y0 = Math.max(0, ry[0] - m), y1 = Math.min(qh, ry[ry.length - 1] + 1 + m), x0 = Math.max(0, rx[0] - m), x1 = Math.min(qw, rx[rx.length - 1] + 1 + m);
        sx = Math.floor(x0 / q); sy = Math.floor(y0 / q); sw = Math.min(full.width - sx, Math.ceil((x1 - x0) / q)); sh = Math.min(full.height - sy, Math.ceil((y1 - y0) / q)); }
    } }
  const s = Math.max(1, Math.min(5, Math.round(1400 / sw)));
  const W = sw * s, H = sh * s, pad = 40;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.drawImage(full, sx, sy, sw, sh, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data, g = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) g[i] = (d[4 * i] * 299 + d[4 * i + 1] * 587 + d[4 * i + 2] * 114) / 1000;
  const rowInk = new Uint32Array(H), colInk = new Uint32Array(W);
  for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) if (g[y * W + xx] < 150) { rowInk[y]++; colInk[xx]++; }
  const k = Math.max(1, Math.floor(1.5 * s)), rowLine = new Uint8Array(H), colLine = new Uint8Array(W);
  for (let y = 0; y < H; y++) if (rowInk[y] > 0.5 * W) for (let j = -k; j <= k; j++) if (y + j >= 0 && y + j < H) rowLine[y + j] = 1;
  for (let xx = 0; xx < W; xx++) if (colInk[xx] > 0.5 * H) for (let j = -k; j <= k; j++) if (xx + j >= 0 && xx + j < W) colLine[xx + j] = 1;
  const o = document.createElement('canvas'); o.width = W + pad * 2; o.height = H + pad * 2;
  const ox = o.getContext('2d'); ox.fillStyle = '#fff'; ox.fillRect(0, 0, o.width, o.height);
  const out = ox.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) { const v = (rowLine[y] || colLine[xx]) ? 255 : g[y * W + xx]; const p = 4 * (y * W + xx); out.data[p] = out.data[p + 1] = out.data[p + 2] = v; out.data[p + 3] = 255; }
  ox.putImageData(out, pad, pad);
  return o;
}

// The engine and the English data ship in the repo (ocr/), so a photo reads with no download and no
// network at all. Nothing here waits on a CDN, which is what used to hang the first read.
const CORE = 'tesseract-core-simd-lstm.wasm.js';
const LANG = '.';
let workerP = null;
const loadScript = src => new Promise((res, rej) => { if (window.Tesseract) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('library')); document.head.appendChild(s); });
const abs = p => new URL(p, document.baseURI || location.href).href;

// The worker is created once and reused for every photo, so its parameters carry over from one read
// to the next. Anything set for one phase has to be set back, or the digits-only pass leaves the
// next photo unable to read a single letter.
const setMode = (w, psm, digits) => w.setParameters({ tessedit_pageseg_mode: String(psm), preserve_interword_spaces: '1', tessedit_char_whitelist: digits ? '0123456789' : '' });
async function getWorker(onProgress) {
  if (!workerP) workerP = (async () => {
    await loadScript(abs('ocr/tesseract.min.js'));
    const w = await window.Tesseract.createWorker('eng', 1, {
      workerPath: abs('ocr/worker.min.js'), corePath: abs(CORE), langPath: abs(LANG), gzip: true,
      logger: m => { if (onProgress && m && typeof m.progress === 'number') onProgress(m.status, m.progress); },
    });
    await setMode(w, 6, false);
    return w;
  })().catch(e => { workerP = null; throw e; });
  return workerP;
}

// Plain text of a picture, for a subject list or syllabus page.
export async function readText(file, onProgress) {
  const canvas = await prepare(file);
  const w = await getWorker(onProgress);
  await setMode(w, 6, false);
  const { data } = await w.recognize(canvas);
  return data.text;
}

/* ---------- a printed table: syllabus or subject sheet ---------- */
// A syllabus sheet is a table, so it is read as one. The printed rules give the columns, each row
// band is read on its own (so a wide title and a marks column never get glued into one line), and
// the number columns are read again cell by cell because a single digit decides them. Free, on the
// device, no service. When no table is found the caller falls back to the plain line reader.
const LUM = (d, i) => (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
// The page as it is, only cropped to the light area and enlarged: the rules are wanted here.
async function pageFor(file, target) {
  const img = await createImageBitmap(file);
  const q = Math.min(1, 400 / Math.max(img.width, img.height));
  const qw = Math.max(1, Math.round(img.width * q)), qh = Math.max(1, Math.round(img.height * q));
  const qc = document.createElement('canvas'); qc.width = qw; qc.height = qh;
  const qx = qc.getContext('2d', { willReadFrequently: true }); qx.drawImage(img, 0, 0, qw, qh);
  const qd = qx.getImageData(0, 0, qw, qh).data;
  let x0 = qw, y0 = qh, x1 = 0, y1 = 0, any = 0;
  for (let y = 0; y < qh; y++) for (let x = 0; x < qw; x++) if (LUM(qd, 4 * (y * qw + x)) > 150) { any++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (!any) { x0 = 0; y0 = 0; x1 = qw - 1; y1 = qh - 1; }
  const sx = Math.floor(x0 / q), sy = Math.floor(y0 / q);
  const sw = Math.min(img.width - sx, Math.ceil((x1 - x0 + 1) / q)), sh = Math.min(img.height - sy, Math.ceil((y1 - y0 + 1) / q));
  const s = Math.max(1, Math.min(4, Math.round((target || 3200) / sw)));
  const W = sw * s, H = sh * s;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
  return { canvas: c, ctx: x, W, H, s };
}
// Runs of neighbouring indices, collapsed to one position each.
const inkRuns = (list, gap = 3) => {
  const out = []; let st = -1, prev = -1;
  for (const v of list) { if (st < 0) { st = v; prev = v; continue; } if (v - prev <= gap) { prev = v; continue; } out.push(Math.round((st + prev) / 2)); st = v; prev = v; }
  if (st >= 0) out.push(Math.round((st + prev) / 2));
  return out;
};
// The printed rules: a row that is dark across most of the width, a column dark down most of the table.
// A phone photo of a printed sheet is not a clean scan: the rules can be grey, broken by a shadow,
// or thinner than a JPEG artefact. So the rules are looked for at several ink levels and several
// coverage levels, and the grid that looks most like a table wins. No table found is not an error:
// the caller falls back to the line reader.
function gridOf(p) {
  const W = p.W, H = p.H;
  const d = p.ctx.getImageData(0, 0, W, H).data;
  const lum = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) lum[i] = LUM(d, 4 * i);
  let best = { rows: [], cols: [] };
  for (const th of [200, 185, 170, 155]) {
    const rowInk = new Uint32Array(H), colFull = new Uint32Array(W);
    for (let y = 0; y < H; y++) { const off = y * W; let n = 0; for (let x = 0; x < W; x++) if (lum[off + x] < th) { n++; colFull[x]++; } rowInk[y] = n; }
    for (const rf of [0.6, 0.45, 0.3]) {
      const rows = []; for (let y = 0; y < H; y++) if (rowInk[y] > rf * W) rows.push(y);
      const rr = inkRuns(rows); if (rr.length < 3) continue;
      const top = rr[0], bot = rr[rr.length - 1], span = Math.max(1, bot - top + 1);
      if (span < H * 0.15) continue;
      const colSpan = new Uint32Array(W);
      for (let y = top; y <= bot; y++) { const off = y * W; for (let x = 0; x < W; x++) if (lum[off + x] < th) colSpan[x]++; }
      for (const cf of [0.6, 0.45, 0.3]) {
        const cols = []; for (let x = 0; x < W; x++) if (colSpan[x] > cf * span) cols.push(x);
        const cc = inkRuns(cols);
        if (cc.length < 4 || cc.length > 26) continue;
        const score = rr.length * cc.length;
        if (score > best.rows.length * best.cols.length) best = { rows: rr, cols: cc };
      }
    }
  }
  return best;
}

// A printed page has margins, a header and a footer, and a rule that spans only the table never
// covers the page - which is why the full-page rule test misses every printed table. This looks
// for the table block first and measures the rules against the block instead of the page.
function gridInBlock(p) {
  const W = p.W, H = p.H;
  const d = p.ctx.getImageData(0, 0, W, H).data;
  const lum = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) lum[i] = LUM(d, 4 * i);
  const DARK = 205;
  const rowInk = new Uint32Array(H);
  for (let y = 0; y < H; y++) { const off = y * W; let n = 0; for (let x = 0; x < W; x++) if (lum[off + x] < DARK) n++; rowInk[y] = n; }
  const minRow = Math.max(1, Math.round(W * 0.02));
  const maxGap = Math.max(4, Math.round(H * 0.012));
  let b0 = 0, b1 = H - 1, bestLen = 0, st = -1, gap = 0;
  for (let y = 0; y < H; y++) {
    if (rowInk[y] >= minRow) { if (st < 0) st = y; gap = 0; }
    else if (st >= 0) { gap++; if (gap > maxGap) { const len = y - gap - st; if (len > bestLen) { bestLen = len; b0 = st; b1 = y - gap; } st = -1; gap = 0; } }
  }
  if (st >= 0) { const len = H - st; if (len > bestLen) { bestLen = len; b0 = st; b1 = H - 1; } }
  const colInk = new Uint32Array(W);
  for (let y = b0; y <= b1; y++) { const off = y * W; for (let x = 0; x < W; x++) if (lum[off + x] < DARK) colInk[x]++; }
  const minCol = Math.max(1, Math.round((b1 - b0 + 1) * 0.02));
  let c0 = 0, c1 = W - 1;
  for (let x = 0; x < W; x++) if (colInk[x] >= minCol) { c0 = x; break; }
  for (let x = W - 1; x >= 0; x--) if (colInk[x] >= minCol) { c1 = x; break; }
  const bw = Math.max(1, c1 - c0 + 1), bh = Math.max(1, b1 - b0 + 1);
  let best = { rows: [], cols: [] };
  for (const th of [235, 215, 195, 170]) {
    const rInk = new Uint32Array(bh), cInk = new Uint32Array(bw);
    for (let y = b0; y <= b1; y++) { const off = y * W; for (let x = c0; x <= c1; x++) if (lum[off + x] < th) { rInk[y - b0]++; cInk[x - c0]++; } }
    for (const rf of [0.85, 0.7, 0.6, 0.45]) {
      const rows = []; for (let i = 0; i < bh; i++) if (rInk[i] > rf * bw) rows.push(b0 + i);
      const rr = inkRuns(rows); if (rr.length < 3) continue;
      const top = rr[0], bot = rr[rr.length - 1], span = Math.max(1, bot - top + 1);
      if (span < bh * 0.12) continue;
      const cs = new Uint32Array(bw);
      for (let y = top; y <= bot; y++) { const off = y * W; for (let x = c0; x <= c1; x++) if (lum[off + x] < th) cs[x - c0]++; }
      for (const cf of [0.85, 0.7, 0.6, 0.45]) {
        const cols = []; for (let i = 0; i < bw; i++) if (cs[i] > cf * span) cols.push(c0 + i);
        const cc = inkRuns(cols);
        if (cc.length < 4 || cc.length > 30) continue;
        const score = rr.length * cc.length;
        if (score > best.rows.length * best.cols.length) best = { rows: rr, cols: cc };
      }
    }
  }
  if (best.rows.length >= 3 && best.cols.length < 4) {
    const top = best.rows[0], bot = best.rows[best.rows.length - 1];
    const cs = new Uint32Array(bw);
    for (let y = top; y <= bot; y++) { const off = y * W; for (let x = c0; x <= c1; x++) if (lum[off + x] < DARK) cs[x - c0]++; }
    const gut = []; let gs = -1;
    for (let i = 0; i <= bw; i++) {
      const empty = i < bw ? cs[i] <= Math.max(1, Math.round((bot - top + 1) * 0.01)) : true;
      if (empty) { if (gs < 0) gs = i; } else if (gs >= 0) { if (i - gs >= 10) gut.push(Math.round(c0 + (gs + i - 1) / 2)); gs = -1; }
    }
    if (gut.length >= 3) {
      const cols = [Math.max(c0, gut[0] - 12)].concat(gut, [Math.min(c1, gut[gut.length - 1] + 12)]);
      if (cols.length >= 4 && cols.length <= 30) best = { rows: best.rows, cols };
    }
  }
  return best;
}

const DIGITS = (t) => {
  const m = fixDigits(String(t == null ? '' : t).replace(/\s+/g, '')).match(/\d+/g) || [];
  return m.length ? m.sort((a, b) => b.length - a.length)[0] : '';
};
const normWords = (t) => String(t == null ? '' : t).toUpperCase().replace(/[^A-Z0-9]/g, '');
const similar = (a, b) => {
  if (!a || !b) return 0;
  const d = lev(a, b);
  return 1 - d / Math.max(a.length, b.length);
};
// A title cell sits next to a code cell, so a phone read drags pieces of the neighbour in:
// "\u00bb IT Business Communication - 1", "1 I Object Oriented Programming", "Value Added Course \u20143".
const tidyTitle = (t) => String(t == null ? '' : t)
  .replace(/[|_\[\]{}~`]/g, ' ')
  .replace(/^[^A-Za-z0-9]+/, '')
  .replace(/^(?:[0-9]{1,2}\s+[A-Za-z]\s+)+/, '')
  .replace(/^[A-Za-z]\s+(?=[A-Z][a-z])/, '')
  .replace(/\s+/g, ' ')
  .trim()
  .replace(/[^A-Za-z0-9)]+$/, '')
  .replace(/\s*[\u2013\u2014-]\s*(\d{1,2})$/, ' - $1')
  .trim();
// Which field a printed heading names. The order matters: "Course Category" is not a title.
const HEAD_KEYS = [
  [/code/i, 'code'], [/credit/i, 'credits'], [/th\s*\.?\s*\+|theory\s*\+\s*practical/i, 'credits'],
  [/external/i, 'maxExternal'], [/internal/i, 'maxInternal'],
  [/(total|full|maximum|\bmax\b)/i, 'maxMarks'], [/title/i, 'name']
];
export async function readSheet(file, onProgress, known) {
  const t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const p = await pageFor(file, 3200);
  let g = gridOf(p);
  if (g.rows.length < 3 || g.cols.length < 4) g = gridInBlock(p);
  if (g.rows.length < 3 || g.cols.length < 4) return { rows: [], text: '' };
  const w = await getWorker(onProgress);
  const say = (i, n) => { if (onProgress) onProgress('recognizing text', Math.min(0.99, 0.05 + 0.8 * (i / Math.max(1, n)))); };
  const colAt = (x) => {
    for (let j = 0; j < g.cols.length - 1; j++) if (x >= g.cols[j] && x < g.cols[j + 1]) return j;
    return x < g.cols[0] ? 0 : g.cols.length - 2;
  };
  await setMode(w, 6, false);
  const bands = [];
  const nB = g.rows.length - 1;
  for (let i = 0; i < nB; i++) {
    const y0 = g.rows[i] + 2, y1 = g.rows[i + 1] - 2;
    if (y1 - y0 < 10) continue;
    const pad = 8;
    const band = document.createElement('canvas'); band.width = p.W; band.height = (y1 - y0) + pad * 2;
    const bx = band.getContext('2d'); bx.fillStyle = '#fff'; bx.fillRect(0, 0, band.width, band.height);
    bx.drawImage(p.canvas, 0, y0, p.W, y1 - y0, 0, pad, p.W, y1 - y0);
    // the vertical rules are noise to the reader, and they split words into "|" fragments
    bx.fillStyle = '#fff'; for (const cx of g.cols) bx.fillRect(cx - 3, 0, 7, band.height);
    const { data } = await w.recognize(band, {}, { blocks: true });
    const words = (data.words || []).map(x => ({ t: x.text, x0: x.bbox.x0, x1: x.bbox.x1 }));
    const cells = new Array(g.cols.length - 1).fill('');
    for (const wd of words) { const k = colAt((wd.x0 + wd.x1) / 2); cells[k] = (cells[k] ? cells[k] + ' ' : '') + wd.t; }
    bands.push({ top: y0, bottom: y1, text: data.text || '', cells: cells.map(t => t.trim()) });
    say(i, nB);
  }
  if (!bands.length) return { rows: [], text: '' };
  const plain = bands.map(b => b.text).join('\n');
  // A course code is not always three digits: printed schemes use BIT2150, 21CS31, VAC0002.
  const looksCode = (t) => { const c = String(t || '').replace(/\s+/g, '').toUpperCase(); if (!(c.length >= 2 && c.length <= 16 && /^[A-Z0-9\/\-]+$/.test(c))) return false; if (/\d/.test(c)) return true; return /^[A-Z]{2,}\/[A-Z]{2,}\//.test(c); };
  // the heading rows: the first band that names columns, then the bands under it until a course code
  const head = [];
  for (let i = 0; i < Math.min(bands.length, 5); i++) {
    if (!head.length) { if (/\b(code|title)\b/i.test(bands[i].cells.join(' '))) head.push(i); continue; }
    if (bands[i].cells.some(looksCode)) break;
    head.push(i);
  }
  // A table whose heading names no column still has rows: start at the first band and let the
  // positional fallback below find the code and title columns.
  if (!head.length) head.push(0);
  // Each heading cell is read on its own: the words are small and a whole header band read at once
  // comes back as "mg" for "External Marks".
  const cellCanvas = (bandIdx, k) => {
    const x0 = g.cols[k] + 4, x1 = g.cols[k + 1] - 4;
    const y0 = bands[bandIdx].top + 3, y1 = bands[bandIdx].bottom - 3;
    if (x1 - x0 < 8 || y1 - y0 < 8) return null;
    const cw = x1 - x0, ch = y1 - y0;
    const c = document.createElement('canvas'); c.width = cw + 12; c.height = ch + 12;
    const cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height);
    cx.drawImage(p.canvas, x0, y0, cw, ch, 6, 6, cw, ch);
    return c;
  };
  const labels = new Array(g.cols.length - 1).fill('');
  for (const i of head) {
    for (let k = 0; k < g.cols.length - 1; k++) {
      const c = cellCanvas(i, k); if (!c) continue;
      const { data } = await w.recognize(c);
      const t = String(data.text || '').replace(/\s+/g, ' ').trim();
      if (t) labels[k] = (labels[k] ? labels[k] + ' ' : '') + t;
    }
    say(i, bands.length);
  }
  const headEnd = head[head.length - 1];
  const map = {};
  labels.forEach((t, k) => {
    if (!t) return;
    const flat = t.replace(/\s+/g, '');
    for (const [re, key] of HEAD_KEYS) if (!(key in map) && (re.test(t) || re.test(flat))) { map[key] = k; return; }
  });
  // A phone read of a small heading comes back as "AT na Marks" for "External Marks", so the three
  // marks columns are taken in printed order from any heading that says "Marks" at all.
  const markQ = [];
  labels.forEach((t, k) => { if (t && /mark/i.test(t) && !Object.values(map).includes(k)) markQ.push(k); });
  if (markQ.length === 3) {
    if (map.maxExternal == null) map.maxExternal = markQ[0];
    if (map.maxInternal == null) map.maxInternal = markQ[1];
    if (map.maxMarks == null) map.maxMarks = markQ[2];
  }
  // No heading named a code or a title: assign by position. The code column is the first whose
  // cells are short alphanumeric values on most rows; the title column is the widest text column.
  const dataBands = bands.slice(headEnd + 1);
  const flatCell = (b, k) => String((b.cells || [])[k] || '').replace(/\s+/g, '');
  if ((map.code == null || map.name == null) && dataBands.length >= 2) {
    const near = Math.max(1, Math.ceil(dataBands.length * 0.5));
    if (map.code == null) {
      for (let k = 0; k < g.cols.length - 1; k++) {
        const ok = dataBands.filter(b => looksCode(flatCell(b, k))).length;
        if (ok >= near) { map.code = k; break; }
      }
    }
    if (map.name == null) {
      let bestW = -1, bestK = -1;
      for (let k = 0; k < g.cols.length - 1; k++) {
        if (k === map.code) continue;
        const texty = dataBands.filter(b => /[A-Za-z]{3,}/.test(String((b.cells || [])[k] || ''))).length;
        const w = g.cols[k + 1] - g.cols[k];
        if (texty >= near && w > bestW) { bestW = w; bestK = k; }
      }
      if (bestK >= 0) map.name = bestK;
    }
  }
  if (map.code == null || map.name == null) return { rows: [], text: plain };
  const cropCell = (bandIdx, k, dx) => {
    const x0 = g.cols[k] + dx, x1 = g.cols[k + 1] - dx;
    const y0 = bands[bandIdx].top + 3, y1 = bands[bandIdx].bottom - 3;
    if (x1 - x0 < 8 || y1 - y0 < 8) return null;
    const cw = x1 - x0, ch = y1 - y0;
    const c = document.createElement('canvas'); c.width = cw + 12; c.height = ch + 12;
    const cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height);
    cx.drawImage(p.canvas, x0, y0, cw, ch, 6, 6, cw, ch);
    return c;
  };
  const rows = [];
  for (let i = headEnd + 1; i < bands.length; i++) {
    const cells = bands[i].cells;
    // the code cell can hold the title too when the rule between them was missed: take the first token
    // The code cell can hold a stray glyph, a bracket or the beginning of the title. Clean the
    // punctuation off each token and take the token that actually carries a digit.
    const rawCode = String(cells[map.code] || '').trim();
    const toks = rawCode.split(/\s+/).map(t => t.replace(/[^A-Za-z0-9\/-]/g, '')).filter(Boolean);
    const code = (toks.find(t => /\d/.test(t)) || toks[0] || '');
    if (!looksCode(code)) continue;
    let title = tidyTitle(cells[map.name]);
    // A title that starts with a lower-case letter has lost its first letter to the rule beside it.
    // Read that one cell on its own, cropped clear of the rule, and take the fuller reading.
    if (title && /[a-z]/.test(title[0] || '')) {
      const c = cropCell(i, map.name, 4);
      if (c) {
        const { data } = await w.recognize(c);
        const t2 = tidyTitle(String(data.text || '').replace(/\s+/g, ' '));
        if (t2 && /^[A-Z]/.test(t2) && t2.length >= title.length - 1) title = t2;
      }
    }
    // A valid code with a title that is too thin means the title landed in the next cell along.
    if ((title.match(/[A-Za-z]/g) || []).length < 3) {
      let alt = '', altW = 0;
      for (let k = 0; k < g.cols.length - 1; k++) {
        if (k === map.code || k === map.name) continue;
        const t = tidyTitle(cells[k]);
        const w = (t.match(/[A-Za-z]/g) || []).length;
        if (w >= 3 && (g.cols[k + 1] - g.cols[k]) >= altW) { alt = t; altW = g.cols[k + 1] - g.cols[k]; }
      }
      if (alt) title = alt;
    }
    if ((title.match(/[A-Za-z]/g) || []).length < 3) continue;
    // A band with no code of its own is a wrapped line of the row above it: fold its title text in.
    const prev = rows[rows.length - 1];
    if (prev && !looksCode(code) && i === prev.band + 1) { prev.title = tidyTitle(prev.title + ' ' + cells[map.name]); continue; }
    rows.push({ band: i, code, title, cells });
  }
  // A column of codes shares one shape (BIT2150, 25ITU101, SET/BIT/CC101). A single code that
  // breaks the shape has a digit read as a letter or the reverse: put it back to the shape.
  {
    const shapeOf = (c) => c.replace(/[A-Z]/g, 'A').replace(/[0-9]/g, '9');
    const counts = {};
    for (const r of rows) { const sh = shapeOf(r.code); counts[sh] = (counts[sh] || 0) + 1; }
    const dom = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    if (dom && counts[dom] >= Math.ceil(rows.length * 0.6)) {
      const swap = { '1': 'I', '0': 'O', '5': 'S', '2': 'Z', '8': 'B', 'I': '1', 'O': '0', 'S': '5', 'Z': '2', 'B': '8' };
      for (const r of rows) {
        if (shapeOf(r.code) === dom) continue;
        // one character too many: a rule or a speck read as a glyph. Drop the character whose
        // removal makes the code match the column's shape.
        if (r.code.length === dom.length + 1) {
          for (let i = 0; i < r.code.length; i++) {
            const t = r.code.slice(0, i) + r.code.slice(i + 1);
            if (shapeOf(t) === dom) { r.code = t; break; }
          }
          if (shapeOf(r.code) === dom) continue;
        }
        if (r.code.length !== dom.length) continue;
        let c = r.code;
        for (let i = 0; i < c.length; i++) {
          if (shapeOf(c) === dom) break;
          if (shapeOf(c[i]) !== dom[i] && swap[c[i]]) {
            const t = c.slice(0, i) + swap[c[i]] + c.slice(i + 1);
            const bad = (x) => shapeOf(x).split('').filter((y, j) => y !== dom[j]).length;
            if (bad(t) < bad(c)) c = t;
          }
        }
        if (shapeOf(c) === dom) r.code = c;
      }
    }
  }
  if (!rows.length) return { rows: [], text: plain };
  // the numbers decide a subject's marks, so those cells are read on their own, digits only.
  // The sheet's own Total row is the checksum: if a column does not add up, that column is read
  // again with the crop shifted off the rule, once, and the reading that matches the total wins.
  await setMode(w, 7, true);
  // Roles from arithmetic, not from heading words: the printed Total row gives the credit total and
  // the marks total. A column whose sum matches a printed total is a total column; the credit column
  // is the one with small values, the marks total the one with large ones; external is the column
  // whose remainder row by row is another column's value.
  {
    const lastB = rows[rows.length - 1].band;
    let tB = -1;
    for (let i = lastB + 1; i < bands.length; i++) if (/total/i.test(bands[i].text + ' ' + bands[i].cells.join(' '))) { tB = i; break; }
    if (tB >= 0) {
      const nC = g.cols.length - 1;
      const numOf = (cells, k) => +(DIGITS((cells || [])[k]) || 0);
      const printed = [];
      for (let k = 0; k < nC; k++) { const v = numOf(bands[tB].cells, k); if (v) printed.push(v); }
      const usedK = new Set(Object.values(map));
      const cand = [];
      for (let k = 0; k < nC; k++) {
        if (usedK.has(k)) continue;
        const hits = rows.filter(r => DIGITS(r.cells[k])).length;
        if (hits >= Math.ceil(rows.length * 0.6)) cand.push(k);
      }
      const sumOf = (k) => rows.reduce((a, r) => a + numOf(r.cells, k), 0);
      const maxOf = (k) => Math.max(0, ...rows.map(r => numOf(r.cells, k)));
      if (map.credits == null) {
        let pick = -1;
        for (const k of cand) if (printed.includes(sumOf(k)) && maxOf(k) <= 8 && (pick < 0 || sumOf(k) > sumOf(pick))) pick = k;
        if (pick >= 0) { map.credits = pick; usedK.add(pick); }
      }
      if (map.maxMarks == null) {
        let pick = -1;
        for (const k of cand) if (!usedK.has(k) && printed.includes(sumOf(k)) && maxOf(k) >= 10) pick = k;
        if (pick >= 0) { map.maxMarks = pick; usedK.add(pick); }
      }
      if (map.maxExternal == null && map.maxMarks != null) {
        let bestK = -1, bestHit = 0;
        for (const k of cand) {
          if (usedK.has(k)) continue;
          let hit = 0;
          for (const r of rows) {
            const t = numOf(r.cells, map.maxMarks), e = numOf(r.cells, k);
            if (!t || !e) continue;
            if (cand.some(j => j !== k && j !== map.maxMarks && numOf(r.cells, j) === t - e)) hit++;
          }
          if (hit > bestHit) { bestHit = hit; bestK = k; }
        }
        if (bestK >= 0 && bestHit >= Math.ceil(rows.length * 0.5)) { map.maxExternal = bestK; usedK.add(bestK); }
      }
    }
  }
  // The marks trio can be settled by arithmetic alone: whichever three columns satisfy
  // external + internal = total row after row are those three, whatever the headings say and
  // whatever order they are printed in.
  {
    const nC = g.cols.length - 1;
    const val = (r, k) => +(DIGITS(r.cells[k]) || 0);
    const cand = [];
    for (let k = 0; k < nC; k++) { const hits = rows.filter(r => DIGITS(r.cells[k])).length; if (hits >= Math.ceil(rows.length * 0.6)) cand.push(k); }
    let bestT = null;
    for (const a of cand) for (const b of cand) for (const c of cand) {
      if (a === b || b === c || a === c) continue;
      let hit = 0, n = 0;
      for (const r of rows) { const x = val(r, a), y = val(r, b), z = val(r, c); if (!x || !y || !z) continue; n++; if (x + y === z) hit++; }
      if (n >= Math.ceil(rows.length * 0.6) && hit >= Math.ceil(n * 0.8) && (!bestT || hit > bestT.hit)) bestT = { a, b, c, hit };
    }
    if (bestT) { map.maxExternal = bestT.a; map.maxInternal = bestT.b; map.maxMarks = bestT.c; }
  }
  const numCols = ['credits', 'maxExternal', 'maxInternal', 'maxMarks'].filter(k => map[k] != null);
  const cellAt = (bandIdx, k, dx) => {
    const x0 = g.cols[k] + dx, x1 = g.cols[k + 1] - dx;
    const y0 = bands[bandIdx].top + 3, y1 = bands[bandIdx].bottom - 3;
    if (x1 - x0 < 8 || y1 - y0 < 8) return null;
    const cw = x1 - x0, ch = y1 - y0;
    const c = document.createElement('canvas'); c.width = cw + 12; c.height = ch + 12;
    const cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height);
    cx.drawImage(p.canvas, x0, y0, cw, ch, 6, 6, cw, ch);
    return c;
  };
  // Tesseract can stall on a tiny, nearly empty cell. One stall stops cell reads for the rest of
  // this photo: the row read already has the number, and a photo must never hang the app.
  let stuck = false;
  const ocrDigits = async (c) => {
    if (stuck || !c) return '';
    const got = await Promise.race([
      w.recognize(c).then(x => DIGITS(x.data.text)).catch(() => ''),
      new Promise(res => setTimeout(() => res(null), 1200)),
    ]);
    if (got === null) { stuck = true; return ''; }
    return got;
  };
  const readRow = async (r, dx) => {
    const out = {};
    for (const k of numCols) {
      const wide = DIGITS(r.cells[map[k]]);
      if (wide) { out[k] = wide; continue; }
      const got = await ocrDigits(cellAt(r.band, k, dx));
      out[k] = got === '0' ? '' : (got || '');
    }
    return out;
  };
  const lastBand = rows[rows.length - 1].band;
  let totalBand = -1;
  for (let i = lastBand + 1; i < bands.length; i++) if (/total/i.test(bands[i].text + ' ' + bands[i].cells.join(' '))) { totalBand = i; break; }
  const totalNums = {};
  if (totalBand >= 0) {
    // the row read already had the Total row's cells; only a cell it missed costs an extra read
    const tcells = bands[totalBand].cells || [];
    for (const k of numCols) { const wide = DIGITS(tcells[map[k]]); if (wide) totalNums[k] = wide; }
    for (const k of numCols) {
      if (totalNums[k]) continue;
      const got = await ocrDigits(cellAt(totalBand, k, 4));
      if (got) totalNums[k] = got;
    }
  }
  const scoreOf = (set) => {
    let bad = 0;
    for (const k of numCols) {
      const t = +(totalNums[k] || 0);
      const sum = set.reduce((a, r) => a + (+(r.marks[k] || 0)), 0);
      if (t) bad += Math.abs(sum - t);
      bad += set.filter(r => !r.marks[k]).length * 2;
    }
    if (map.maxExternal != null && map.maxInternal != null && map.maxMarks != null)
      for (const r of set) { const e = +(r.marks.maxExternal || 0), i2 = +(r.marks.maxInternal || 0), t = +(r.marks.maxMarks || 0); if (t && e + i2 !== t) bad += 5; }
    return bad;
  };
  for (let ri = 0; ri < rows.length; ri++) { rows[ri].marks = await readRow(rows[ri], 4); say(ri, rows.length); }
  // External + internal must equal the printed total. When a cell bleeds ("550" for 50), the total
  // and the external marks are the two that agree, so the internal mark is the difference.
  for (const r of rows) {
    const e = +(r.marks.maxExternal || 0), i2 = +(r.marks.maxInternal || 0), t = +(r.marks.maxMarks || 0);
    if (t && e && i2 && e + i2 !== t && String(t).length > String(e + i2).length && +String(t).slice(0, String(e + i2).length) === e + i2) {
      // A rule or a speck read as a digit on the end of the total ("501" for 50): the total is the
      // sum the other two columns already agree on.
      r.marks.maxMarks = String(e + i2);
    } else if (t && e && i2 && e + i2 !== t) {
      const fix = t - e;
      if (fix > 0 && fix < 100) r.marks.maxInternal = String(fix);
    } else if (t && e && !i2 && String(t).length > String(e).length && +String(t).slice(0, String(e).length) === e) {
      r.marks.maxMarks = String(e);
    } else if (t && e && !i2) {
      // only two marks columns were printed: they are external and total, so the internal mark is
      // the difference on every row, not only the first
      const fix = t - e;
      if (fix > 0 && fix < 100) r.marks.maxInternal = String(fix);
    }
  }
  // The Total row also prints the credit total. With exactly one blank credit cell, the missing
  // credit is the printed total minus the rest, and only a plausible 1-6 is accepted.
  const totalCredits = +(totalNums.credits || 0);
  if (totalCredits) {
    const blanks = rows.filter(r => !r.marks.credits);
    if (blanks.length === 1) {
      const sum = rows.reduce((a, r) => a + (+(r.marks.credits || 0)), 0);
      const fix = totalCredits - sum;
      if (sum < totalCredits && fix >= 1 && fix <= 6) blanks[0].marks.credits = String(fix);
    }
  }
  if (totalBand >= 0 && scoreOf(rows) > 0 && !stuck) {
    const first = rows.map(r => ({ ...r.marks }));
    const alt = [];
    for (const r of rows) alt.push(await readRow(r, 7));
    rows.forEach((r, i) => { r.marks = alt[i]; });
    const scAlt = scoreOf(rows);
    rows.forEach((r, i) => { r.marks = { ...first[i] }; });
    if (scAlt < scoreOf(rows)) rows.forEach((r, i) => { r.marks = { ...alt[i] }; });
  }
  await setMode(w, 6, false);
  const known4 = (known || []);
  return {
    rows: rows.filter(r => !/summer\s*internship/i.test(r.title + ' ' + r.cells.join(' '))).map(r => {
      const k = known4.find(x => String(x[2]) === r.code);
      let name = r.title;
      // A code the app already knows, read with a title that is close to it: the printed title wins
      // over a smudged read. A title that is nothing like it is left as read.
      const sim = k ? similar(normWords(name), normWords(k[0])) : 0;
      if (k && (sim >= 0.6 || !name)) name = k[0];
      const row = { code: r.code, name, credits: r.marks.credits || '' };
      if (r.marks.maxExternal) row.maxExternal = +r.marks.maxExternal;
      if (r.marks.maxInternal) row.maxInternal = +r.marks.maxInternal;
      if (r.marks.maxMarks) row.maxMarks = +r.marks.maxMarks;
      return row;
    }),
    text: plain
  };
}

export async function readPhoto(file, subjects, codeMap, onProgress) {
  const canvas = await prepare(file);
  const w = await getWorker(onProgress);
  await setMode(w, 6, false);
  const { data } = await w.recognize(canvas);
  return { text: data.text, ...parseTimetable(data.text, subjects, codeMap) };
}
