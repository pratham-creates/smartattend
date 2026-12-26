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

// The engine (about 4 MB) and the English data (about 5 MB) come from the jsDelivr CDN the first time a photo is read. The browser keeps them after that.
const CORE = 'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/tesseract-core-simd-lstm.wasm.js';
let workerP = null;
const loadScript = src => new Promise((res, rej) => { if (window.Tesseract) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('library')); document.head.appendChild(s); });
const abs = p => new URL(p, document.baseURI || location.href).href;

async function getWorker(onProgress) {
  if (!workerP) workerP = (async () => {
    await loadScript(abs('ocr/tesseract.min.js'));
    const w = await window.Tesseract.createWorker('eng', 1, {
      workerPath: abs('ocr/worker.min.js'), corePath: CORE,
      logger: m => { if (onProgress && m && typeof m.progress === 'number') onProgress(m.status, m.progress); },
    });
    await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
    return w;
  })().catch(e => { workerP = null; throw e; });
  return workerP;
}

// Plain text of a picture, for a subject list or syllabus page.
export async function readText(file, onProgress) {
  const canvas = await prepare(file);
  const w = await getWorker(onProgress);
  const { data } = await w.recognize(canvas);
  return data.text;
}

export async function readPhoto(file, subjects, codeMap, onProgress) {
  const canvas = await prepare(file);
  const w = await getWorker(onProgress);
  const { data } = await w.recognize(canvas);
  return { text: data.text, ...parseTimetable(data.text, subjects, codeMap) };
}
