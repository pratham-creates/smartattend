import * as L from './logic.js';
import { SITE_URL } from './config.js';

// The app hands the live state in through sessionStorage and names the card in the query, so the
// printed figures come from the same records the screen shows. Opened on its own (the tab
// fallback), it prints whatever is stored.
const HANDED = sessionStorage.getItem('sa7-print');
const S = HANDED ? JSON.parse(HANDED) : L.migrate(JSON.parse(localStorage.getItem('smartattend7.v1') || 'null') || L.newUserState());
const CARD = new URLSearchParams(location.search).get('card') === 'summary' ? 'summary' : 'teacher';
document.documentElement.dataset.card = CARD;
const SEM = (S.semesters.find(x => x.id === S.sem) || {}).name || 'Semester';
const RULE = S.rule;
const T = S.target / 100;
const TODAY = S.today || new Date().toLocaleDateString('en-CA');   // YYYY-MM-DD in the user's own time zone
const REF = 'SM-' + String(S.sem || 'sem').toUpperCase();
const reportHost = new URL(SITE_URL).host + new URL(SITE_URL).pathname.replace(/\/$/,'');

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const dmy = s => { if (!s) return '—'; const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; };
const pct = p => (p === null ? '—' : L.fmtPct(p));
const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS = [...new Set(Object.values(S.records).map(r => r.date.slice(0, 7)))].sort();
const MNAME = Object.fromEntries(MONTHS.map(m => [m, MN[+m.slice(5, 7) - 1]]));

const subs = S.subjects.slice().sort((a, b) => String(a.code).localeCompare(String(b.code)));
const recs = Object.values(S.records);
const stats = s => L.tally(recs.filter(r => r.subjectId === s.id));
const all = L.tally(recs);
const overall = L.pct(all.attended, all.conducted);
const credits = subs.reduce((a, s) => a + (+s.credits || 0), 0);
const dates = recs.map(r => r.date).sort();
const from = dates[0], to = dates[dates.length - 1];
const AY = from ? `${from.slice(0, 4)}-${String(+from.slice(0, 4) + 1).slice(2)}` : '';
const rows = subs.map(s => { const t = stats(s); return { s, t, p: L.pct(t.attended, t.conducted) }; });
const above = rows.filter(r => r.p !== null && r.p >= S.target - L.EPS);
const below = rows.filter(r => r.p !== null && r.p < S.target - L.EPS);

const standing = (a, c) => {
  if (!c) return ['dash', 'No classes yet'];
  if (a / c >= T - L.EPS) { const k = L.safeToSkip(a, c, T); return ['ok', k > 0 ? `Safe to skip ${k}` : "Can't skip any"]; }
  const m = L.mustAttend(a, c, T);
  return ['bad', m === Infinity ? 'Not reachable' : `Attend next ${m}`];
};

const header = (pg, meta) => `<div class="hd">
  <a class="brand" href="${esc(SITE_URL)}"><img src="icons/mark-oxblood.svg" alt=""><b>SmartAttend</b></a>
  <div class="hd-meta"><span class="micro">${esc(meta)}</span><span class="pg">${esc(pg)}</span></div>
</div>`;

const footer = (pg, of) => `<div class="ft"><a class="url" href="${esc(SITE_URL)}">${esc(reportHost)}</a><span>${esc(SEM)} · generated ${dmy(TODAY)} · page ${pg} of ${of}</span></div>`;

const hero = () => `<section class="hero">
  <div>
    <div class="big-cap">Overall attendance</div>
    <div class="big">${pct(overall)}<small>%</small></div>
  </div>
  <div>
    <div class="meter"><i style="width:${Math.min(100, overall).toFixed(1)}%"></i><em style="left:${S.target}%"></em></div>
    <div class="meter-cap"><span>0%</span><span>target ${S.target}%</span><span>100%</span></div>
    <div class="hero-line">${overall >= S.target
      ? `You can still miss <b>${L.safeToSkip(all.attended, all.conducted, T)}</b> lectures and stay at ${S.target}%.`
      : `Attend the next <b>${L.mustAttend(all.attended, all.conducted, T)}</b> lectures to reach ${S.target}%.`}</div>
  </div>
</section>`;

const facts = (items) => `<section class="facts" style="grid-template-columns:repeat(${items.length},1fr)">${items.map(([k, v]) => `<div class="fact"><span class="micro">${k}</span><b>${v}</b></div>`).join('')}</section>`;

const sbar = (p) => `<div class="sbar"><i style="width:${Math.min(100, p || 0).toFixed(1)}%"></i><em style="left:${S.target}%"></em></div>`;

const subjTable = (mode = 'student') => `<div class="sec-h"><h2>Subjects</h2><span>${subs.length} subjects · ${credits} credits · target ${S.target}%</span></div>
<table class="subj">
  <thead><tr><th>Code</th><th>Subject</th><th class="r">Attended</th><th class="r">Percent</th><th class="r">Standing</th></tr></thead>
  <tbody>${rows.map(({ s, t, p }) => { let [cls, txt] = standing(t.attended, t.conducted);
    if (mode === 'teacher') { const ok = p !== null && p >= S.target - L.EPS; cls = ok ? 'ok' : 'bad'; txt = ok ? `Meets ${S.target}%` : `Below ${S.target}%`; }
    return `<tr><td class="code">${esc(s.code || '')}</td><td class="nm">${esc(s.name)}${sbar(p)}</td><td class="r">${t.attended} / ${t.conducted}</td><td class="r pct">${pct(p)}%</td><td class="st ${cls}">${txt}</td></tr>`; }).join('')}</tbody>
</table>`;

const ruleNote = () => `<p class="note"><b>How attendance is counted.</b> Only lectures that were held are counted; cancelled and holiday lectures are left out. Marks: up to ${RULE.max} marks at ${L.sortedSlabs(RULE).slice(-1)[0].from}% attendance, none below ${RULE.minElig}%.</p>`;

const monthT = mo => L.tally(recs.filter(r => r.date.startsWith(mo)));
const monthStrip = () => `<div class="sec-h"><h2>Lectures by month</h2><span>attended / held</span></div>
<div class="strip">${MONTHS.map(mo => { const t = monthT(mo); const p = L.pct(t.attended, t.conducted);
  return `<div class="col"><span class="micro">${MNAME[mo]}</span><b>${t.attended}/${t.conducted}</b><span class="small2 ${p >= S.target ? 'ok' : 'bad'}">${pct(p)}%</span></div>`; }).join('')}</div>`;

/* ---------- page 1: the one page card ---------- */
document.getElementById('p1').innerHTML = `
  ${header(`Report ${REF}`, `${SEM} · ${AY}`)}
  <div class="kicker micro">Attendance summary</div>
  <h1>${esc(SEM)}</h1>
  <p class="sub">${dmy(from)} to ${dmy(to)} · ${subs.length} subjects · ${credits} credits</p>
  ${hero()}
  ${facts([['Conducted', all.conducted], ['Attended', all.attended], ['Missed', all.missed]])}
  ${subjTable()}
  ${monthStrip()}
  ${ruleNote()}
  ${footer(1, 1)}`;

/* ---------- page 2: teacher report, page 1 ---------- */
document.getElementById('p2').innerHTML = `
  ${header('Page 1 of 3', `${SEM} · ${AY}`)}
  <div class="kicker micro">Attendance report</div>
  <h1>${esc(SEM)}</h1>
  <p class="sub">Prepared from SmartAttend · ${dmy(from)} to ${dmy(to)}</p>
  ${hero()}
  ${facts([['Conducted', all.conducted], ['Attended', all.attended], ['Missed', all.missed], ['Subjects', subs.length]])}
  ${subjTable('teacher')}
  <div class="said">
    <div class="sec-h"><h2>In short</h2></div>
    <p>Attended <b>${all.attended} of ${all.conducted}</b> lectures held, <b>${pct(overall)}%</b> against a ${S.target}% requirement. ${above.length} of ${subs.length} subjects are at or above the requirement${below.length ? `; ${below.map(r => `${esc(r.s.name)} (${pct(r.p)}%)`).join(' and ')} ${below.length === 1 ? 'is' : 'are'} below it.` : '.'}</p>
    <p>The record runs from ${dmy(from)} to ${dmy(to)}. Every lecture in it was marked on the day it was held.</p>
  </div>
  ${ruleNote()}
  ${footer(1, 3)}`;

/* ---------- page 3: teacher report, page 2, attendance marks ---------- */
const slabs = L.sortedSlabs(RULE);
const marksRows = rows.map(({ s, t, p }) => {
  const m = L.marksFor(RULE, p);
  const next = L.nextSlab(RULE, p === null ? 0 : p);
  const need = next ? L.classesForSlab(t.attended, t.conducted, next.from) : null;
  const bandTxt = !m.eligible ? `${RULE.minElig}% to be eligible`
    : next ? `${next.from}% · ${next.marks} marks`
    : 'Top band';
  const needTxt = !m.eligible ? '—' : next ? (need === Infinity ? 'not reachable' : `${need} ${need === 1 ? 'lecture' : 'lectures'}`) : '—';
  return `<tr><td class="code">${esc(s.code || '')}</td><td>${esc(s.name)}</td><td class="r pct">${pct(p)}%</td><td class="r">${m.marks} / ${RULE.max}</td><td class="st ${m.eligible ? '' : 'bad'}">${bandTxt}</td><td class="r need">${needTxt}</td></tr>`;
}).join('');
const earned = rows.reduce((a, r) => a + L.marksFor(RULE, r.p).marks, 0);
const eligible = rows.filter(r => L.marksFor(RULE, r.p).eligible).length;

const bands = `<div class="bands">${slabs.map(s => `<div class="band ${overall >= s.from ? 'on' : ''}"><b>${s.marks}</b><span>${s.from}% and above</span></div>`).join('')}</div>
<p class="bands-cap">${overall >= slabs[0].from
  ? `At ${pct(overall)}% today this subject set earns <b>${L.marksFor(RULE, overall).marks} of ${RULE.max}</b> marks. The next band starts at ${(L.nextSlab(RULE, overall) || {}).from}%.`
  : `At ${pct(overall)}% today no marks are earned; ${RULE.minElig}% is needed to be eligible.`}</p>`;

document.getElementById('p3').innerHTML = `
  ${header('Page 2 of 3', `${SEM} · ${AY}`)}
  <div class="kicker micro">Section 2</div>
  <h1>Attendance marks</h1>
  <p class="sub">The rule the college applies, and where each subject stands today.</p>
  ${bands}
  <div class="sec-h"><h2>Marks by subject</h2><span>up to ${RULE.max} marks · ${RULE.minElig}% to be eligible</span></div>
  <table>
    <thead><tr><th>Code</th><th>Subject</th><th class="r">Percent</th><th class="r">Marks</th><th class="r">Next band</th><th class="r">Needed</th></tr></thead>
    <tbody>${marksRows}</tbody>
  </table>
  ${facts([['Marks earned', `${earned} of ${subs.length * RULE.max}`], ['Subjects eligible', `${eligible} of ${subs.length}`], ['Average marks', (earned / subs.length).toFixed(1)]])}
  <div class="bullets">
    <p><span class="micro">The bands</span><span>Each band adds one mark. ${slabs.map(x => `${x.from}%`).join(', ')} — five marks at the top.</span></p>
    <p><span class="micro">Eligibility</span><span>Below ${RULE.minElig}% no marks are given, whatever the bands say.</span></p>
    <p><span class="micro">Moving up</span><span>The Needed column is how many lectures in a row it takes to reach the next band at today's numbers.</span></p>
  </div>
  <p class="quote push">Marks shown are what the attendance rule gives at today's percentages. They move as lectures are added, so the figure is only true for ${dmy(TODAY)}.</p>
  ${footer(2, 3)}`;

/* ---------- page 4: teacher report, page 3, lectures by month ---------- */
const cell = (s, mo) => {
  const t = L.tally(recs.filter(r => r.subjectId === s.id && r.date.startsWith(mo)));
  if (!t.conducted) return '<td>—</td>';
  const p = t.attended / t.conducted;
  return `<td class="${p >= T - L.EPS ? '' : 'low'}">${t.attended}/${t.conducted}</td>`;
};
const mxRows = rows.map(({ s, t }) => `<tr><td class="l">${esc(s.name)}<small>${esc(s.code || '')}</small></td>${MONTHS.map(mo => cell(s, mo)).join('')}<td><b>${t.attended}/${t.conducted}</b></td></tr>`).join('');
const monthStats = MONTHS.map(mo => { const t = monthT(mo); return { mo, t, p: L.pct(t.attended, t.conducted) }; }).filter(m => m.t.conducted);
const best = monthStats.slice().sort((a, b) => b.p - a.p)[0];
const worst = monthStats.slice().sort((a, b) => a.p - b.p)[0];
let drop = null;
for (const { s } of rows) {
  for (let i = 1; i < MONTHS.length; i++) {
    const a = L.tally(recs.filter(r => r.subjectId === s.id && r.date.startsWith(MONTHS[i - 1])));
    const b = L.tally(recs.filter(r => r.subjectId === s.id && r.date.startsWith(MONTHS[i])));
    if (!a.conducted || !b.conducted) continue;
    const d = (b.attended / b.conducted) - (a.attended / a.conducted);
    if (!drop || d < drop.d) drop = { s, d, from: MONTHS[i - 1], to: MONTHS[i], a: a.attended / a.conducted, b: b.attended / b.conducted };
  }
}

document.getElementById('p4').innerHTML = `
  ${header('Page 3 of 3', `${SEM} · ${AY}`)}
  <div class="kicker micro">Section 3</div>
  <h1>Lectures by month</h1>
  <p class="sub">Lectures attended against lectures held, subject by subject.</p>
  <div class="sec-h"><h2>Month by month</h2><span>a red figure is below ${S.target}%</span></div>
  <table class="mx">
    <thead><tr><th class="l">Subject</th>${MONTHS.map(mo => `<th class="r">${MNAME[mo]}</th>`).join('')}<th class="r">Total</th></tr></thead>
    <tbody>${mxRows}</tbody>
    <tfoot><tr><td class="l">All subjects</td>${MONTHS.map(mo => { const t = monthT(mo); return `<td>${t.attended}/${t.conducted}</td>`; }).join('')}<td>${all.attended}/${all.conducted}</td></tr></tfoot>
  </table>
  <div class="sec-h" style="margin-top:8mm"><h2>Attendance by month</h2><span>target ${S.target}%</span></div>
  <div class="mbars">${monthStats.map(m => `<div class="mrow"><span>${MNAME[m.mo]}</span><div class="mtr"><i style="width:${m.p.toFixed(1)}%"></i><em style="left:${S.target}%"></em></div><b>${pct(m.p)}%</b><span class="mm">${m.t.attended}/${m.t.conducted}</span></div>`).join('')}</div>
  <div class="said">
    <div class="sec-h"><h2>What the months say</h2></div>
${best && worst && best !== worst ? `    <p>${MNAME[best.mo]} was the strongest month at <b>${pct(best.p)}%</b> (${best.t.attended} of ${best.t.conducted}), ${MNAME[worst.mo]} the weakest at <b>${pct(worst.p)}%</b> (${worst.t.attended} of ${worst.t.conducted}).</p>` : '<p>Record attendance in at least two months to compare them.</p>'}
    ${drop ? `<p>${esc(drop.s.name)} moved the most between two months, from ${pct(drop.a * 100)}% in ${MNAME[drop.from]} to ${pct(drop.b * 100)}% in ${MNAME[drop.to]}.</p>` : ''}
    <p>${all.conducted} lectures were held in the period, of which ${all.attended} were attended. ${all.cancelled} cancelled and ${all.holiday} holiday lectures are not counted. Each cell reads attended / held.</p>
  </div>
  <div class="sign">
    <div class="sign-row">
      <div><span class="micro">Student signature</span><i></i></div>
      <div><span class="micro">Class teacher</span><i></i></div>
      <div><span class="micro">Date</span><i></i></div>
    </div>
  </div>
  ${footer(3, 3)}`;

document.documentElement.dataset.ready = '1';

// The tab fallback prints itself, so a phone that will not print from the hidden frame still gets
// the sheet with one fewer tap. The frame path calls print() from the app instead.
if (window.top === window && new URLSearchParams(location.search).get('auto') === '1') {
  const go = () => setTimeout(() => window.print(), 350);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(go);
}
