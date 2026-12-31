// SmartAttend AI — local commands.
// Reads and writes the app's own state through logic.js. No network and no model: a small parser
// for the way a student actually types a lecture ("add ITBC attendance today at 1pm").
// Everything it decides is shown back in the reply, so a wrong guess is visible before the next tap.
import * as L from './logic.js';

const DAY_NAMES = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const ROMAN = new Set(['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x']);

// Words that carry no subject meaning. A run of these never counts as a subject match.
const STOP = new Set([
  'add', 'mark', 'marked', 'record', 'log', 'save', 'enter', 'set', 'put', 'update', 'change', 'make',
  'attendance', 'attend', 'attended', 'present', 'absent', 'missed', 'miss', 'bunked', 'bunk', 'skip', 'skipped',
  'cancelled', 'canceled', 'cancel', 'holiday', 'class', 'classes', 'lecture', 'lectures', 'period', 'periods',
  'today', 'tonight', 'now', 'tomorrow', 'yesterday', 'the', 'a', 'an', 'my', 'me', 'i', 'we', 'to', 'for', 'of',
  'in', 'on', 'at', 'and', 'was', 'were', 'is', 'are', 'it', 'its', 'this', 'that', 'as', 'with', 'all', 'every',
  'ai', 'please', 'pls', 'also', 'from', 'by', 'am', 'pm', 'o', 'clock', 'hour', 'hours',
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'last', 'next',
]);

const tokens = (s) => String(s || '').toLowerCase().match(/[a-z0-9]+/g) || [];
const squash = (list) => list.join('');
const dmy = (d) => (!d ? '' : `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`);
const t12 = (t) => {
  if (!t) return '';
  const [h, m] = String(t).split(':').map(Number);
  if (isNaN(h) || isNaN(m)) return String(t);
  return `${((h + 11) % 12) + 1}:${L.pad(m)} ${h < 12 ? 'am' : 'pm'}`;
};
const mins = (t) => {
  const [h, m] = String(t || '').split(':').map(Number);
  return isNaN(h) ? null : h * 60 + (m || 0);
};
const DAY_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/* ---------- subject ---------- */

// Every name a subject answers to, squashed: punctuation and spacing removed, a trailing roman
// numeral dropped, so "ITBC", "ITBC-II" and "ITBC 2" all land on the same subject.
function squashesOf(s) {
  const out = [];
  const push = (raw, kind) => {
    const t = tokens(raw);
    if (!t.length) return;
    const full = squash(t);
    if (full.length >= 3) out.push({ sq: full, kind });
    const cut = t.slice();
    while (cut.length > 1 && ROMAN.has(cut[cut.length - 1])) {
      cut.pop();
      const s2 = squash(cut);
      if (s2.length >= 3) out.push({ sq: s2, kind });
    }
  };
  push(s.code, 'code');
  push(s.shortName, 'short');
  push(s.name, 'name');
  let aliases = [];
  try { aliases = L.aliasesOf(s) || []; } catch (e) { aliases = []; }
  for (const a of aliases) push(a, 'alias');
  return out;
}

const KIND_BONUS = { code: 12, short: 8, alias: 4, name: 0 };

// Best subject for what was typed. Returns { subject } when one wins, { ambiguous: [...] } when two
// are too close to choose, and {} when nothing matched.
export function resolveSubject(question, subs) {
  const qt = tokens(question);
  if (!qt.length) return {};
  const grams = [];
  // A subject named with a symbol ("C#.NET") is typed as "c#"; keep that letter as a one-character gram.
  const sigils = [...String(question).toLowerCase().matchAll(/\b([a-z])\s*[#+]/g)].map((m) => m[1]);
  for (const sg of sigils) grams.push({ sq: sg, sigil: true });
  for (let n = 1; n <= 4; n++) {
    for (let i = 0; i + n <= qt.length; i++) {
      const slice = qt.slice(i, i + n);
      if (slice.every((w) => STOP.has(w))) continue;
      const sq = squash(slice);
      if (sq.length < 3) continue;
      grams.push({ sq, sigil: false });
    }
  }
  const best = new Map();
  for (const s of subs) {
    for (const c of squashesOf(s)) {
      for (const g of grams) {
        const q = g.sq;
        let base = 0;
        if (g.sigil) base = c.sq.startsWith(q) ? 66 : 0;
        else if (c.sq === q) base = 100;
        else if (c.sq.startsWith(q) && q.length >= 3) base = 80;
        else if (q.startsWith(c.sq) && c.sq.length >= 3) base = 70;
        else if (q.length >= 4 && c.sq.includes(q)) base = 60;
        if (!base) continue;
        const score = base + Math.min(q.length, 10) + (KIND_BONUS[c.kind] || 0);
        if (score > (best.get(s.id) || 0)) best.set(s.id, score);
      }
    }
  }
  const ranked = [...best.entries()].sort((a, b) => b[1] - a[1]);
  if (!ranked.length || ranked[0][1] < 60) return {};
  const top = ranked[0];
  const close = ranked.filter(([, sc]) => top[1] - sc < 15);
  if (close.length > 1) return { ambiguous: close.map(([id]) => subs.find((s) => s.id === id)).filter(Boolean) };
  return { subject: subs.find((s) => s.id === top[0]) };
}

/* ---------- date and time ---------- */

function parseDate(low, today) {
  if (/\b(today|tonight|now)\b/.test(low)) return today;
  if (/\btomorrow\b/.test(low)) return L.addDays(today, 1);
  if (/\byesterday\b/.test(low)) return L.addDays(today, -1);
  const iso = low.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);
  if (iso) return `${iso[1]}-${L.pad(+iso[2])}-${L.pad(+iso[3])}`;
  const dm = low.match(/\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](20\d{2}|\d{2}))?\b/);
  if (dm) {
    const y = dm[3] ? (dm[3].length === 2 ? '20' + dm[3] : dm[3]) : today.slice(0, 4);
    return `${y}-${L.pad(+dm[2])}-${L.pad(+dm[1])}`;
  }
  const wd = low.match(/\b(?:(last|this|next)\s+)?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/);
  if (wd) {
    const target = DAY_NAMES.indexOf(wd[2]);
    const back = (L.dow(today) - target + 7) % 7;
    if (wd[1] === 'next') return L.addDays(today, back === 0 ? 7 : back - 7);
    return L.addDays(today, -back);
  }
  return '';
}

function parseTime(low) {
  let m = low.match(/\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b/);
  if (m) {
    let h = (+m[1]) % 12;
    if (m[3] === 'pm') h += 12;
    return `${L.pad(h)}:${m[2] || '00'}`;
  }
  m = low.match(/\b(\d{1,2}):(\d{2})\b/);
  if (m && +m[1] < 24) return `${L.pad(+m[1])}:${m[2]}`;
  m = low.match(/\b(?:at|@)\s*(\d{1,2})\b/);
  if (m) {
    let h = +m[1];
    if (h >= 1 && h <= 7) h += 12; // a college day: "at 1" is 1 pm
    if (h < 24) return `${L.pad(h)}:00`;
  }
  return '';
}

function statusOf(low) {
  if (/\b(cancelled|canceled|cancel)\b/.test(low)) return 'cancelled';
  if (/\bholiday\b/.test(low)) return 'holiday';
  if (/\b(absent|missed|miss|bunked|bunk|skipped)\b/.test(low)) return 'absent';
  if (/\b(present|attended|attend)\b/.test(low)) return 'present';
  return '';
}

const STATUS_WORD = { present: 'present', absent: 'absent', cancelled: 'cancelled', holiday: 'holiday' };

/* ---------- the command ---------- */

export function parseCommand(question, state, subs, today) {
  const raw = String(question || '').trim();
  if (!raw) return null;
  const low = raw.toLowerCase();
  const verb = /\b(add|mark|marked|record|log|save|enter|set|put|update|change|make)\b/.test(low);
  const selfAtt = /\b(i|we)\s+(attended|missed|bunked|skipped)\b/.test(low) || /\bi\s+was\s+(present|absent)\b/.test(low);
  const passive = /\b(was|were|got|has been|have been)\s+cancell?ed\b/.test(low)
    || (/\b(was|were)\s+(present|absent)\b/.test(low) && !/\b(was|were)\s+(i|we)\b/.test(low));
  if (!verb && !selfAtt && !passive) return null;
  const isQuestion = /\?\s*$/.test(raw);
  if (isQuestion && !verb) return null;

  const all = /\b(all|every|whole day|entire day)\b/.test(low);
  let status = statusOf(low);
  const date = parseDate(low, today) || today;
  const time = parseTime(low);

  const found = resolveSubject(raw, subs);
  if (!all && found.ambiguous && found.ambiguous.length > 1) {
    if (!status) return null;
    return {
      handled: true, source: 'local',
      reply: `Which subject? **${found.ambiguous.map((s) => s.shortName || s.name).join('** or **')}** both match. Say the code instead, like \`${found.ambiguous[0].code || '401'}\`.`,
      suggestions: [],
    };
  }
  const subject = found.subject || null;
  if (!all && !subject) {
    // Only answer for a sentence that was trying to mark something; a bare "mark" is not a command.
    if (!status) return null;
    const names = subs.slice(0, 6).map((s) => s.shortName || s.name).join(', ');
    return {
      handled: true, source: 'local',
      reply: `I could not find that subject. Your subjects are: **${names}**${subs.length > 6 ? `, and ${subs.length - 6} more` : ''}.\nTry: \`mark ${(subs[0] && (subs[0].shortName || subs[0].name)) || 'ITBC'} present at 1pm\`.`,
      suggestions: ['Today\'s classes'],
    };
  }
  if (!status) {
    if (/\battendance\b/.test(low) && /\b(add|record|log|enter|save)\b/.test(low)) status = 'present';
    else if (all) return { handled: true, source: 'local', reply: 'Present or absent for all of them? Say `mark all present today` or `mark all absent today`.', suggestions: [] };
    else return {
      handled: true, source: 'local',
      reply: `Present or absent for **${subject.shortName || subject.name}**? Say \`mark ${subject.code || subject.shortName || 'it'} present\` or \`... absent\`.`,
      suggestions: [],
    };
  }

  if (date > today) {
    return { handled: true, source: 'local', reply: `**${dmy(date)}** has not happened yet, so there is nothing to mark. Attendance is marked for today or an earlier day.`, suggestions: ['Today\'s classes'] };
  }

  const lecs = L.lecturesOn(state, date);

  // All lectures that day.
  if (all) {
    const live = lecs.filter((l) => subs.some((s) => s.id === l.subjectId));
    if (!live.length) return { handled: true, source: 'local', reply: `No lectures are planned for **${dmy(date)}**, so there is nothing to mark.`, suggestions: [] };
    return {
      handled: true, source: 'local',
      action: { type: 'mark', date, marks: live.map((l) => ({ subjectId: l.subjectId, start: l.start || '', status })) },
      reply: `Marked **${live.length}** lecture${live.length === 1 ? '' : 's'} **${STATUS_WORD[status]}** on ${DAY_LONG[L.dow(date)]}, ${dmy(date)}.`,
      suggestions: ['Overall attendance', 'Can I skip tomorrow?'],
    };
  }

  const mine = lecs.filter((l) => l.subjectId === subject.id);
  const label = subject.shortName || subject.name;

  if (mine.length) {
    if (time) {
      const near = mine
        .map((l) => ({ l, d: Math.abs((mins(l.start) ?? 0) - (mins(time) ?? 0)) }))
        .sort((a, b) => a.d - b.d)[0];
      if (near && near.d <= 45) {
        return {
          handled: true, source: 'local',
          action: { type: 'mark', date, marks: [{ subjectId: subject.id, start: near.l.start || '', status }] },
          reply: `Marked **${label}** ${STATUS_WORD[status]} at **${t12(near.l.start)}** on ${dmy(date)}.`,
          suggestions: ['Overall attendance', `${label} attendance`],
        };
      }
      return {
        handled: true, source: 'local',
        reply: `**${label}** is at **${mine.map((l) => t12(l.start)).join('** and **')}** on ${dmy(date)}, not ${t12(time)}. Say one of those times, or add the ${t12(time)} lecture on the Plan tab first.`,
        suggestions: [`${label} attendance`],
      };
    }
    if (mine.length === 1) {
      return {
        handled: true, source: 'local',
        action: { type: 'mark', date, marks: [{ subjectId: subject.id, start: mine[0].start || '', status }] },
        reply: `Marked **${label}** ${STATUS_WORD[status]} at **${t12(mine[0].start)}** on ${dmy(date)}.`,
        suggestions: ['Overall attendance', `${label} attendance`],
      };
    }
    return {
      handled: true, source: 'local',
      reply: `**${label}** has ${mine.length} lectures on ${dmy(date)}: **${mine.map((l) => t12(l.start)).join('**, **')}**. Which time? Say \`mark ${label} ${STATUS_WORD[status]} at ${t12(mine[0].start)}\`.`,
      suggestions: [],
    };
  }

  // Nothing planned for this subject that day. With a time, the class that just happened can be
  // recorded as a one-off lecture, which is what the student means by "add ITBC attendance at 1pm".
  if (!time) {
    return {
      handled: true, source: 'local',
      reply: `No **${label}** lecture is planned on ${dmy(date)}. Add it on the Plan tab, or tell me the time: \`add ${label} attendance today at 1pm\`.`,
      suggestions: [],
    };
  }
  const clash = lecs.find((l) => Math.abs((mins(l.start) ?? 0) - (mins(time) ?? 0)) < 30);
  if (clash) {
    const other = subs.find((s) => s.id === clash.subjectId);
    return {
      handled: true, source: 'local',
      reply: `**${other ? other.shortName || other.name : 'Another lecture'}** already sits at **${t12(clash.start)}** on ${dmy(date)}. Mark that one, or pick a free time.`,
      suggestions: [],
    };
  }
  const end = L.endFrom(time);
  const entries = lecs
    .filter((l) => subs.some((s) => s.id === l.subjectId) && l.start && l.end)
    .map((l) => ({ subjectId: l.subjectId, start: l.start, end: l.end, room: l.room || '' }));
  entries.push({ subjectId: subject.id, start: time, end, room: '' });
  return {
    handled: true, source: 'local',
    action: { type: 'mark', date, entries, marks: [{ subjectId: subject.id, start: time, status }] },
    reply: `Added a **${t12(time)}** lecture for **${label}** on ${dmy(date)} and marked you **${STATUS_WORD[status]}**.`,
    suggestions: ['Today\'s classes', 'Overall attendance'],
  };
}

/* ---------- reading back a day ---------- */

// "did I attend ITBC yesterday", "was I present at 401 on tuesday": answers from the marks that exist.
export function parseRecall(question, state, subs, today) {
  const low = String(question || '').toLowerCase();
  if (!/\b(did|was|were|do)\b/.test(low)) return null;
  if (!/\b(attend|attended|present|absent|miss|missed|have|held|happen)\b/.test(low)) return null;
  if (/\b(skip|bunk)\b/.test(low)) return null; // that is the what-if question, not a record
  const found = resolveSubject(question, subs);
  if (!found.subject) return null;
  const date = parseDate(low, today) || today;
  if (date > today) return null;
  const mine = L.lecturesOn(state, date).filter((l) => l.subjectId === found.subject.id);
  const label = found.subject.shortName || found.subject.name;
  if (!mine.length) {
    return { handled: true, source: 'local', reply: `No **${label}** lecture is recorded on ${dmy(date)}.`, suggestions: ['Today\'s classes'] };
  }
  const word = { present: 'present', absent: 'absent', cancelled: 'cancelled', holiday: 'holiday' };
  const lines = mine.map((l) => `- **${t12(l.start)}** · ${l.status ? word[l.status] || l.status : 'not marked'}`);
  return {
    handled: true,
    source: 'local',
    reply: `**${label}** on ${DAY_LONG[L.dow(date)]}, ${dmy(date)}:\n${lines.join('\n')}`,
    suggestions: [`${label} attendance`, 'Overall attendance'],
  };
}
