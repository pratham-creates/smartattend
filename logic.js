// SmartAttend: pure logic. No DOM. Everything here is unit tested (see test.mjs).
export const EPS = 1e-9;
export const pad = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
// Monday = 0 ... Sunday = 6
export const dow = s => (parse(s).getDay() + 6) % 7;
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);

/* ---------- attendance maths ---------- */
export function tally(records) {
  let attended = 0, missed = 0, cancelled = 0, holiday = 0;
  for (const r of records) {
    if (r.status === 'present') attended++;
    else if (r.status === 'absent') missed++;
    else if (r.status === 'cancelled') cancelled++;
    else if (r.status === 'holiday') holiday++;
  }
  return { attended, missed, conducted: attended + missed, cancelled, holiday };
}
export const pct = (a, c) => (c === 0 ? null : (a / c) * 100);
// most lectures that can be missed from now and still stay at or above target
export function safeToSkip(a, c, T) {
  if (c === 0) return 0;
  if (T <= 0) return Infinity;
  if (a / c < T - EPS) return 0;
  return Math.max(0, Math.floor(a / T + EPS - c));
}
// fewest consecutive lectures to attend to reach target
export function mustAttend(a, c, T) {
  if (c === 0) return 0;
  if (a / c >= T - EPS) return 0;
  if (T >= 1 - EPS) return Infinity;
  return Math.max(0, Math.ceil((T * c - a) / (1 - T) - EPS));
}
export function project(a, c, n, attendN) {
  const A = a + attendN, C = c + n;
  return C === 0 ? null : (A / C) * 100;
}
// what-if: next p present, q absent
export function simulate(a, c, p, q) { return project(a, c, p + q, p); }
// can the target still be reached with R lectures left?
export function achievable(a, c, R, T) {
  const best = (a + R) / Math.max(1, c + R);
  const needAttend = Math.max(0, Math.ceil(T * (c + R) - a - EPS));
  const canSkip = Math.max(0, Math.floor(a + R - T * (c + R) + EPS));
  return { ok: best >= T - EPS, bestPct: ((c + R) === 0 ? null : best * 100), needAttend: Math.min(needAttend, Infinity), canSkip: best >= T - EPS ? Math.min(canSkip, R) : 0, impossibleBy: needAttend > R ? needAttend - R : 0, R };
}

/* ---------- attendance marks ---------- */
// rule = { max, minElig, slabs:[{from, marks}] }
export function sortedSlabs(rule) { return [...rule.slabs].sort((x, y) => x.from - y.from); }
export function marksFor(rule, p) {
  if (p === null) return { marks: 0, eligible: true, slab: null };
  const eligible = p >= rule.minElig - EPS;
  let hit = null;
  for (const s of sortedSlabs(rule)) if (p >= s.from - EPS) hit = s;
  return { marks: eligible && hit ? Math.min(hit.marks, rule.max) : 0, eligible, slab: hit };
}
export function nextSlab(rule, p) {
  const cur = p === null ? 0 : p;
  const next = sortedSlabs(rule).find(s => s.from > cur + EPS);
  return next || null;
}
export function classesForSlab(a, c, slabFrom) { return mustAttend(a, c, slabFrom / 100); }

/* ---------- GPA ---------- */
// College scale (min = lowest percent for the grade). Ab is Absent: it only applies when picked by hand, never from a percent.
export const DEFAULT_GRADES = [
  { label: 'O', point: 10, min: 96 }, { label: 'A+', point: 9, min: 86 }, { label: 'A', point: 8, min: 76 },
  { label: 'B+', point: 7, min: 66 }, { label: 'B', point: 6, min: 56 }, { label: 'C', point: 5, min: 46 }, { label: 'P', point: 4, min: 36 }, { label: 'F', point: 0, min: 0 }, { label: 'Ab', point: 0, min: 0 }
];
const OLD_DEFAULT_GRADES = [['O', 10, 90], ['A+', 9, 80], ['A', 8, 70], ['B+', 7, 60], ['B', 6, 50], ['C', 5, 40], ['F', 0, 0]];
export function gradeFor(grades, percent) {
  if (percent === null || percent === undefined || !isFinite(percent)) return { label: '\u2013', point: 0, min: 0 };
  const g = [...grades].sort((a, b) => b.min - a.min);
  for (const x of g) if (percent >= x.min - EPS) return x;
  return g[g.length - 1];
}
export const coursePercent = (course, total) => { const mi = +course.maxInternal || 0, me = +course.maxExternal || 0; return (mi + me === 0) ? null : (total / (mi + me)) * 100; };
export function sgpa(courses, grades, pick) {
  // pick(course) -> total marks (internal + external)
  let cr = 0, pts = 0; const rows = [];
  for (const c of courses) {
    const total = pick(c); const p = coursePercent(c, total); const g = gradeFor(grades, p); const cre = +c.credits || 0;
    rows.push({ id: c.id, total, percent: p, grade: g.label, point: g.point });
    cr += cre; pts += cre * g.point;
  }
  return { value: cr === 0 ? null : pts / cr, credits: cr, rows };
}
// Mode 1: single expected score per course. Mode 2: min and max expected -> lowest / highest SGPA
export const sgpaExpected = (courses, grades) => sgpa(courses, grades, c => (+c.expInternal || 0) + (+c.expExternal || 0));
export function sgpaRange(courses, grades) {
  return { low: sgpa(courses, grades, c => (+c.minInternal || 0) + (+c.minExternal || 0)), high: sgpa(courses, grades, c => (+c.maxExpInternal || 0) + (+c.maxExpExternal || 0)) };
}
export function cgpa(records) {
  let cr = 0, pts = 0;
  for (const r of records) { cr += r.credits; pts += r.credits * r.sgpa; }
  return cr === 0 ? null : pts / cr;
}

/* ---------- timetable + lectures ---------- */
// A slot is a versioned weekly lecture: active for dates from <= d <= to (to may be null).
export function slotActive(slot, d) { return slot.dow === dow(d) && slot.from <= d && (slot.to == null || d <= slot.to); }
export function recKey(date, slotId) { return `${date}|${slotId}`; }
// Lectures on a date: scheduled slots (with their record, if any) + records saved for that date (extra or from retired slots).
export function lecturesOn(state, date) {
  const out = []; const seen = new Set();
  const subjOk = id => state.subjects.some(s => s.id === id);
  const day = state.days && state.days[date];
  const slotsFor = day && day.slots ? day.slots.map(x => ({ ...x, dow: dow(date) })) : (state.useWeekly ? state.slots.filter(sl => slotActive(sl, date)) : []);
  for (const slot of slotsFor) {
    if (!subjOk(slot.subjectId)) continue;
    const rec = state.records[recKey(date, slot.id)];
    seen.add(recKey(date, slot.id));
    out.push({ key: recKey(date, slot.id), date, slotId: slot.id, subjectId: slot.subjectId, start: slot.start, end: slot.end, room: slot.room || '', status: rec ? rec.status : null, extra: false });
  }
  for (const [k, r] of Object.entries(state.records)) {
    if (r.date !== date || seen.has(k) || !subjOk(r.subjectId)) continue;
    out.push({ key: k, date, slotId: r.slotId || null, subjectId: r.subjectId, start: r.start || '', end: r.end || '', room: r.room || '', status: r.status, extra: !r.slotId });
  }
  return out.sort((a, b) => (a.start || '99').localeCompare(b.start || '99'));
}
// Day plan: a one-off list of lectures for one date (a new day-wise timetable). It replaces the weekly slots for that date only.
export function setDayPlan(state, date, entries) {
  state.days = state.days || {};
  const prev = state.days[date] || {};
  const slots = entries.filter(e => e.subjectId && e.start && e.end && e.end > e.start).map(e => ({ id: e.id || 'd' + uid(), subjectId: e.subjectId, start: e.start, end: e.end, room: e.room || '' }));
  state.days[date] = { ...prev, slots };
}
// Save a day plan as the new weekly timetable for that weekday, from `date` onward (weekly mode).
// Past dates keep what they had: running versions end the day before `date`; stored marks are never touched.
export function propagateDayPlan(state, date, entries) {
  const d = dow(date);
  const keep = [];
  for (const s of state.slots) {
    if (s.dow !== d || (s.to != null && s.to < date)) { keep.push(s); continue; }
    if (s.from < date) { s.to = addDays(date, -1); keep.push(s); }
  }
  state.slots = keep;
  for (const e of entries) {
    if (!(e.subjectId && e.start && e.end && e.end > e.start)) continue;
    state.slots.push({ id: uid(), dow: d, subjectId: e.subjectId, start: e.start, end: e.end, room: e.room || '', from: date, to: null });
  }
}
export function clearDayPlan(state, date) { if (state.days && state.days[date]) { delete state.days[date].slots; if (!state.days[date].photo) delete state.days[date]; } }
export function setDayPhoto(state, date, has) { state.days = state.days || {}; const d = state.days[date] || {}; if (has) d.photo = true; else delete d.photo; if (d.slots || d.photo) state.days[date] = d; else delete state.days[date]; }
// Entries to copy from another date (what actually ran or was planned that day), as editable draft rows.
export function entriesFrom(state, date) { return lecturesOn(state, date).filter(l => !l.extra || l.slotId === null && false || true).map(l => ({ subjectId: l.subjectId, start: l.start, end: l.end, room: l.room })); }
export function nextTimes(entries, mins = 60) {
  const last = entries.length ? entries[entries.length - 1] : null; const toM = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; }; const fm = n => `${pad(Math.floor(n / 60) % 24)}:${pad(n % 60)}`;
  const st = last && last.end ? Math.min(toM(last.end) + 15, 23 * 60) : 9 * 60; return { start: fm(st), end: fm(Math.min(st + mins, 23 * 60 + 59)) };
}
export function setStatus(state, lec, status) {
  if (status == null) { delete state.records[lec.key]; return; }
  state.records[lec.key] = { date: lec.date, slotId: lec.slotId, subjectId: lec.subjectId, start: lec.start, end: lec.end, room: lec.room, status };
}
// Records for a subject = every saved mark (past is stored, never recomputed from the timetable)
export function subjectRecords(state, subjectId) { return Object.values(state.records).filter(r => r.subjectId === subjectId); }
export function allRecords(state, subjects) { const ids = new Set((subjects || state.subjects).map(s => s.id)); return Object.values(state.records).filter(r => ids.has(r.subjectId)); }
// Edit a slot. Future-only: the old version ends yesterday and a new one starts today, so earlier dates keep what they had.
export function editSlot(state, slotId, patch, today) {
  const s = state.slots.find(x => x.id === slotId); if (!s) return null;
  if (s.from >= today) { Object.assign(s, patch); return s; }
  s.to = addDays(today, -1);
  const n = { ...s, ...patch, id: uid(), from: today, to: null };
  state.slots.push(n); return n;
}
export function deleteSlot(state, slotId, today) {
  const i = state.slots.findIndex(x => x.id === slotId); if (i < 0) return;
  const s = state.slots[i];
  if (s.from >= today) state.slots.splice(i, 1); else s.to = addDays(today, -1);
}
export function duplicateSlot(state, slotId, days, today) {
  const s = state.slots.find(x => x.id === slotId); if (!s) return [];
  return days.map(d => { const n = { ...s, id: uid(), dow: d, from: today, to: null }; state.slots.push(n); return n; });
}
// Count scheduled lectures (per subject or all) between two dates inclusive, using the timetable, minus dates already marked holiday/cancelled.
export function remainingLectures(state, subjectId, fromDate, toDate) {
  let n = 0;
  if (!toDate || toDate < fromDate) return 0;
  for (let d = fromDate, i = 0; d <= toDate && i < 800; d = addDays(d, 1), i++) {
    for (const l of lecturesOn(state, d)) {
      if (subjectId && l.subjectId !== subjectId) continue;
      if (l.status === 'cancelled' || l.status === 'holiday') continue;
      if (l.status == null || d > fromDate) n++;
    }
  }
  return n;
}

/* ---------- defaults ---------- */
export const DEFAULT_RULE = { max: 5, minElig: 75, slabs: [{ from: 75, marks: 1 }, { from: 80, marks: 2 }, { from: 85, marks: 3 }, { from: 90, marks: 4 }, { from: 95, marks: 5 }] };
export function blankState() {
  const sem = { id: uid(), name: 'Semester 1' };
  return { v: 1, theme: 'auto', semesters: [sem], sem: sem.id, semEnd: '', target: 75, grades: JSON.parse(JSON.stringify(DEFAULT_GRADES)), rule: JSON.parse(JSON.stringify(DEFAULT_RULE)), subjects: [], slots: [], days: {}, records: {}, useWeekly: false, gpa: { courses: [], scenarios: [], prev: [] } };
}
export const SEM4_SUBJECTS = [
  // official Semester 4 sheet, MSc IT (five year integrated): [title, short name, code, credits, internal out of, external out of]
  ['IT Business Communication - II', 'ITBC-II', '401', 2, 25, 25],
  ['Fundamental of Embedded Systems and IoT', 'ES & IoT', '402', 4, 50, 50],
  ['C#.NET', '', '403', 4, 50, 50],
  ['RDBMS and NoSQL Databases', 'RDBMS', '404', 4, 50, 50],
  ['Practical - 4', '', '405', 4, 50, 50],
  ['Web Development using JavaScript (SEC-4)', 'JavaScript', '406', 2, 25, 25],
  ['Value Added Course - 4', 'VAC-4', '407', 2, 25, 25]
];
/* what a brand new install starts with: the class subject list and nothing else.
   no attendance, no marks, no faculty, no timetable, no SGPA. existing saved data is never touched */
export function newUserState() {
  const b = blankState(); b.semesters[0].name = 'Semester 4'; b.gpa.seedSubjects = 1;
  b.subjects = SEM4_SUBJECTS.map(([name, shortName, code, credits, maxInternal, maxExternal]) => ({ id: uid(), name, shortName, code, faculty: '', credits, maxInternal, maxExternal, sem: b.sem }));
  return b;
}
export function migrate(raw) {
  const b = blankState();
  const s = { ...b, ...raw };
  s.gpa = { ...b.gpa, ...(raw.gpa || {}) };
  if (Array.isArray(raw.grades) && raw.grades.length === OLD_DEFAULT_GRADES.length && raw.grades.every((g, k) => g.label === OLD_DEFAULT_GRADES[k][0] && +g.point === OLD_DEFAULT_GRADES[k][1] && +g.min === OLD_DEFAULT_GRADES[k][2])) s.grades = JSON.parse(JSON.stringify(DEFAULT_GRADES));
  if (typeof raw.useWeekly !== 'boolean') s.useWeekly = false; // everyone starts with the weekly timetable off; saved slots stay
  s.target = Math.max(40, Math.min(90, +s.target || 75));
  s.days = raw.days || {}; s.records = raw.records || {}; s.subjects = raw.subjects || []; s.slots = raw.slots || [];
  // A saved state can point at a semester that holds none of its subjects, which hides every subject.
  // Point it back at the semester most subjects belong to.
  if (s.subjects.length && !s.subjects.some(x => x && x.sem === s.sem)) {
    const tally = {}; s.subjects.forEach(x => { const k = (x && x.sem) || ''; tally[k] = (tally[k] || 0) + 1; });
    const top = Object.keys(tally).sort((a, b2) => tally[b2] - tally[a])[0];
    if (top && s.semesters.some(x => x.id === top)) s.sem = top;
    else if (top) { s.semesters.push({ id: top, name: 'Semester 1' }); s.sem = top; }
  }
  // A stored state with no subjects and nothing to protect is the empty start v71 and v72 shipped.
  // It gets the class subject list, the same as a new install, instead of staying empty for ever.
  if (!s.subjects.length && !Object.keys(s.records).length && !s.slots.length && !Object.values(s.days).some(d => d && ((Array.isArray(d.slots) && d.slots.length) || d.photo))) {
    s.subjects = SEM4_SUBJECTS.map(([name, shortName, code, credits, maxInternal, maxExternal]) => ({ id: uid(), name, shortName, code, faculty: '', credits, maxInternal, maxExternal, sem: s.sem }));
    s.gpa.seedSubjects = 1;
    if (!Array.isArray(raw.semesters) || !raw.semesters.length) { s.semesters = [{ id: s.sem, name: 'Semester 4' }]; }
  }
  // Re-saved day plans used to drop slot ids, which orphaned their marks as duplicate rows.
  // Merge an orphaned mark onto the identical plan slot (same subject and times); leave unmatched marks alone.
  for (const [d, day] of Object.entries(s.days)) {
    if (!day || !Array.isArray(day.slots)) continue;
    const ids = new Set(day.slots.map(x => x.id));
    for (const [k, r] of Object.entries(s.records)) {
      if (r.date !== d || !r.slotId || !String(r.slotId).startsWith('d') || ids.has(r.slotId)) continue;
      const m = day.slots.find(x => x.subjectId === r.subjectId && x.start === r.start && x.end === r.end);
      if (m) { const nk = recKey(d, m.id); if (!s.records[nk]) s.records[nk] = { ...r, slotId: m.id }; delete s.records[k]; }
    }
  }
  return s;
}
export function toCSV(state) {
  const name = id => (state.subjects.find(s => s.id === id) || {}).name || '';
  const code = id => (state.subjects.find(s => s.id === id) || {}).code || '';
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['Date', 'Subject', 'Code', 'Start', 'End', 'Status'].join(',')];
  Object.values(state.records).sort((a, b) => (a.date + (a.start || '')).localeCompare(b.date + (b.start || ''))).forEach(r => rows.push([r.date, q(name(r.subjectId)), q(code(r.subjectId)), r.start || '', r.end || '', r.status].join(',')));
  return rows.join('\n');
}
export function fmtPct(p, d = 1) { return p === null ? '--' : (Math.round(p * 10 ** d) / 10 ** d).toFixed(d).replace(/\.0+$/, ''); }
