// Data and copy for the Share Your Journey card studio.
// Everything here reads the attendance records; nothing is invented.
import { allRecords, tally, pct, addDays, dow, parse, ymd, EPS } from '../logic.js';

export const KINDS = [
  ['journey', 'Journey'],
  ['milestone', 'Milestone'],
  ['day', 'Today'],
  ['practice', 'Daily Practice'],
  ['words', 'Words'],
  ['naam', 'Subject'],
  ['chart', 'Chart'],
  ['rhythm', 'Weekly Rhythm'],
  ['year', 'Year'],
];

export const METRIC_TITLES = {
  lifetime: 'Lifetime Classes',
  daysChanted: 'Days Attended',
  dailyAverage: 'Daily Average',
  bestDay: 'Best Day',
  dayCount: "Classes Attended",
  dayGoal: 'Target Progress',
  currentStreak: 'Current Streak',
  bestStreak: 'Best Streak',
  recentDays: 'Days Attended (4 wk)',
  yearDays: 'Days Attended',
  yearTotal: 'Classes Attended (12 mo)',
  overall: 'Overall Attendance',
  rangeTotal: 'Classes Attended',
  rangeAverage: 'Average per Day',
  rangeDays: 'Days Attended',
  rangeBestDay: 'Best Day',
};

// A stat that reads 1 gets a singular label: "1 Day attended", not "1 Days attended".
const SINGULAR_LABEL = {
  'Days Attended': 'Day Attended',
  'Days attended': 'Day attended',
  'Lifetime Classes': 'Lifetime Class',
  'Classes in 12 Months': 'Class in 12 Months',
  'Classes Attended (12 mo)': 'Class Attended (12 mo)',
  'Days Attended (4 wk)': 'Day Attended (4 wk)',
  'Days in 12 Months': 'Day in 12 Months',
  'Total Classes': 'Total Class',
  'Classes Attended': 'Class Attended',
  "Day's Classes": "Day's Class",
  'Last 4 Weeks': 'Last Week',
};

export const KIND_METRICS = {
  journey: ['lifetime', 'daysChanted', 'dailyAverage', 'bestDay'],
  milestone: ['lifetime', 'daysChanted', 'currentStreak', 'bestStreak', 'dailyAverage', 'bestDay', 'dayCount'],
  day: ['dayCount', 'dayGoal'],
  practice: ['currentStreak', 'recentDays', 'bestStreak', 'daysChanted'],
  words: ['lifetime', 'daysChanted', 'currentStreak', 'dailyAverage', 'dayCount'],
  naam: ['lifetime', 'daysChanted', 'dayCount'],
  chart: ['rangeTotal', 'rangeAverage', 'rangeDays'],
  rhythm: ['rangeAverage', 'rangeTotal', 'rangeDays'],
  year: ['yearDays', 'yearTotal', 'lifetime'],
};

// Toggleable details, per template. `message` is off by default and never on Square.
export const KIND_ELEMENTS = {
  journey: ['message', 'chip', 'date', 'daysChanted', 'bestStreak', 'bestDay', 'dailyAverage', 'lifetime'],
  milestone: ['message', 'chip', 'date', 'lifetime', 'bestStreak', 'daysChanted'],
  day: ['message', 'chip', 'date', 'dayGoal', 'bestStreak', 'lifetime'],
  practice: ['message', 'chip', 'date', 'bestStreak', 'daysChanted', 'lifetime'],
  words: ['chip', 'date', 'lifetime', 'bestStreak'],
  naam: ['message', 'date', 'lifetime', 'daysChanted'],
  chart: ['message', 'chip', 'date', 'dailyAverage', 'daysChanted', 'bestDay'],
  rhythm: ['message', 'chip', 'date', 'dailyAverage', 'daysChanted', 'bestDay'],
  year: ['message', 'chip', 'date', 'lifetime', 'bestStreak'],
};

export const ELEMENT_TITLES = {
  message: 'Message',
  chip: 'Subject chip',
  date: 'Date',
  lifetime: 'Lifetime classes',
  daysChanted: 'Days attended',
  currentStreak: 'Current streak',
  bestStreak: 'Best streak',
  dailyAverage: 'Daily average',
  bestDay: 'Best day',
  dayGoal: 'Target progress',
};

// The Subject picker's first row: the card then speaks for every subject together.
export const ALL_SUBJECTS = '__all';

export const RANGES = [
  ['7', 'Last 7 days'],
  ['28', 'Last 4 weeks'],
  ['90', 'Last 90 days'],
  ['all', 'All records'],
  ['custom', 'Custom range'],
];

// Six lines, in the cadence of the reference set, written for attendance.
export const QUOTES = [
  'Showing up, again and again, is its own kind of devotion.',
  'The register turns, the habit settles, and the term remembers.',
  'Small, daily and honest: that is how attendance grows.',
  'Begin with one class. The rest follows.',
  'Wherever the timetable puts you, be there.',
  'Every class attended is a quiet step closer.',
];

// The quiet second line under each quote, in the reference's cadence.
export const SUBLINES = [
  'Then one more, until it is simply what you do.',
  'The habit does the rest.',
  'Nothing louder than turning up.',
  'Then one term. Then the year.',
  'The room is where it counts.',
  'Small steps, kept daily.',
];

export const EYEBROWS = {
  journey: 'My attendance journey',
  milestone: 'An attendance milestone',
  day: "Today's classes",
  dayPast: 'A day of classes',
  practice: 'Daily practice',
  words: 'On showing up',
  naam: 'The subject I show up for',
  rhythm: 'My weekly rhythm',
  year: 'The last 12 months',
};

const fmt = (v) => (v == null || !Number.isFinite(v) ? null : v.toLocaleString('en-IN'));
const unit = (count, single, plural) => count === 1 ? single : plural;
const one = (v) => (v == null || !Number.isFinite(v) ? null : v.toLocaleString('en-IN', { maximumFractionDigits: 1, minimumFractionDigits: 1 }));

export const dateText = (d) => (d ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(parse(d)).toUpperCase() : '');
const monthYear = (d) => (d ? new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric' }).format(parse(d)) : '');

export function newStudio(today) {
  return {
    kind: 'journey',
    style: 'colorful',
    format: 'story',
    accent: 'theme',
    name: '',
    hidden: ['message'],
    badges: [],
    metrics: {},
    chart: 'daily',
    quote: 0,
    subject: '',
    cards: Object.fromEntries(KINDS.map(([id]) => [id, { until: today, range: '28', start: addDays(today, -27), trend: 'daily' }])),
  };
}

function days(until, len, logged) {
  return Array.from({ length: len }, (_, i) => {
    const d = addDays(until, i - len + 1);
    return logged.get(d) || { date: d, a: 0, c: 0, p: null };
  });
}

// Achievement badges are earned from the records, never chosen by hand.
export function badgeOptions({ lifetime, bestRun, target }) {
  const list = [];
  const a = lifetime.a || 0;
  if (a >= 1) list.push({ id: 'first', label: 'First Step', desc: 'First class attended' });
  if (a >= 50) list.push({ id: 'fifty', label: '50 Classes', desc: '50 classes attended' });
  if (a >= 100) list.push({ id: 'hundred', label: '100 Classes', desc: '100 classes attended' });
  if (a >= 200) list.push({ id: 'twohundred', label: '200 Classes', desc: '200 classes attended' });
  if (bestRun >= 7) list.push({ id: 'consistent', label: 'Consistent', desc: '7 classes in a row, none missed' });
  if (target != null && lifetime.c && (lifetime.a / lifetime.c) * 100 >= target) list.push({ id: 'champion', label: 'Champion', desc: target + '% target reached' });
  return list;
}

export function snapshot(state, subs, studio, kind) {
  const card = studio.cards[kind] || studio.cards.journey;
  const until = card.until;
  const scope = kind === 'year' ? state.subjects : subs;
  const allRows = allRecords(state, scope).filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.date) && r.date <= until);
  // His rule, 20 Dec: a card speaks about the subject picked in the Subject row, so every
  // number on it - hero, strip, bars, streaks, days attended and lifetime totals - is
  // counted from that subject's records alone. All subjects counts the whole app. With
  // nothing picked the card follows the subject with the most classes attended, which is
  // the name the Subject row shows, so the row, the chip and the numbers cannot disagree.
  const subjectRowsAll = new Map();
  for (const r of allRows) {
    if (!subjectRowsAll.has(r.subjectId)) subjectRowsAll.set(r.subjectId, []);
    subjectRowsAll.get(r.subjectId).push(r);
  }
  const rankedSubjects = [...subjectRowsAll.entries()]
    .map(([id, list]) => { const t = tally(list); return { id, a: t.attended, c: t.conducted }; })
    .filter((s) => s.c)
    .sort((a, b) => b.a - a.a || String(a.id).localeCompare(String(b.id)));
  const allSubjectsPicked = studio.subject === ALL_SUBJECTS;
  const subjectKnown = !allSubjectsPicked && !!studio.subject && (state.subjects || []).some((s) => s.id === studio.subject);
  const pickedId = allSubjectsPicked ? null : (subjectKnown ? studio.subject : (rankedSubjects[0] ? rankedSubjects[0].id : null));
  const rows = pickedId ? allRows.filter((r) => r.subjectId === pickedId) : allRows;

  const byDate = new Map();
  for (const r of rows) {
    if (!byDate.has(r.date)) byDate.set(r.date, []);
    byDate.get(r.date).push(r);
  }

  const dailies = [...byDate]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, list]) => {
      const t = tally(list);
      return { date, a: t.attended, c: t.conducted, p: pct(t.attended, t.conducted) };
    })
    .filter((d) => d.c);

  const logged = new Map(dailies.map((d) => [d.date, d]));
  const sum = (list) => {
    let a = 0, c = 0;
    for (const v of list) { a += v.a; c += v.c; }
    return { a, c, p: pct(a, c) };
  };

  const first = dailies[0]?.date || until;
  const rangeMode = kind === 'chart' || kind === 'rhythm';
  const start = rangeMode
    ? card.range === 'all'
      ? first
      : card.range === 'custom'
        ? (card.start <= until ? card.start : until)
        : addDays(until, 1 - Number(card.range))
    : first;
  const eligible = dailies.filter((d) => d.date >= start);
  const current = sum(eligible);
  const lifetime = sum(dailies);
  // His rule, 20 Dec: a number labelled Days Attended counts days he actually attended,
  // not days a class was held. A day where he missed every class is a day with classes
  // but not a day attended, so every days-based figure below uses these two lists.
  const attendedDays = dailies.filter((d) => d.a > 0);
  const rangeAttended = eligible.filter((d) => d.a > 0);

  // His rule, 19 Dec: "countinues class attend hone chahiye, if ek Bhi class miss hua
  // to streak end", and the stat is the longest run ever, not the current one. So the
  // streak is counted class by class in date order: every attended class extends it,
  // every missed class ends it, and a cancelled or holiday class is skipped without
  // counting either way, because those never count as conducted anywhere else either.
  const ordered = [...rows].sort((a, b) => (a.date === b.date
    ? String(a.start || '').localeCompare(String(b.start || ''))
    : a.date.localeCompare(b.date)));
  let run = 0, bestRun = 0, bestDay = 0, bestDayDate = null;
  for (const r of ordered) {
    if (r.status === 'present') {
      run += 1;
      if (run > bestRun) bestRun = run;
    } else if (r.status === 'absent') {
      run = 0;
    }
    // cancelled, holiday and anything unmarked leave the run alone
  }
  for (const d of dailies) {
    if (d.a > bestDay) { bestDay = d.a; bestDayDate = d.date; }
  }

  let rangeBestDay = 0, rangeBestDayDate = null;
  for (const d of eligible) {
    if (d.a > rangeBestDay) { rangeBestDay = d.a; rangeBestDayDate = d.date; }
  }

  // His rule, 20 Dec (1797769273591): the strip starts at the semester's first lecture, not
  // a fixed 28-day window, so it never opens with a run of empty days. Capped at 120 days so
  // a long semester still reads as a strip instead of a hairline barcode.
  const practiceSpan = Math.min(120, Math.max(1, Math.round((Date.parse(until) - Date.parse(first)) / 86400000) + 1));
  const practice = days(until, practiceSpan, logged);
  const weeks = [];
  const weeksCount = Math.min(16, Math.max(1, Math.ceil(dailies.length / 7)));
  for (let i = weeksCount - 1; i >= 0; i--) {
    const end = addDays(until, -7 * i);
    const list = dailies.filter((d) => d.date > addDays(end, -7) && d.date <= end);
    weeks.push({ value: list.length ? sum(list).a : 0 });
  }

  const months = [];
  const monthIndex = new Map();
  const right = parse(until);
  for (let n = 11; n >= 0; n--) {
    const d = new Date(right.getFullYear(), right.getMonth() - n, 1);
    const key = ymd(d).slice(0, 7);
    monthIndex.set(key, months.length);
    months.push({ label: new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(d), long: new Intl.DateTimeFormat('en-GB', { month: 'long' }).format(d), date: key, a: 0, c: 0, days: 0, daysA: 0 });
  }
  for (const d of dailies) {
    const m = months[monthIndex.get(d.date.slice(0, 7))];
    if (m) { m.a += d.a; m.c += d.c; m.days += 1; if (d.a > 0) m.daysA += 1; }
  }

  const weekdays = Array.from({ length: 7 }, (_, i) => {
    const list = eligible.filter((d) => dow(d.date) === i);
    const total = list.reduce((s, d) => s + d.a, 0);
    return {
      label: ['M', 'T', 'W', 'T', 'F', 'S', 'S'][i],
      value: list.length ? total / list.length : 0,
      hot: false,
    };
  });
  if (weekdays.some((d) => d.value > 0)) {
    const top = weekdays.reduce((a, b) => (b.value > a.value ? b : a));
    top.hot = true;
  }

  const target = Number.isFinite(state.target) ? state.target : null;
  const todayRow = logged.get(until) || { a: 0, c: 0 };
  const dayIsToday = until === ymd(new Date());
  // semester name and academic year come from the app's own semester list and the record dates

  // the subject the reader shows up for: most classes attended
  const subjectRows = [...subjectRowsAll.entries()]
    .map(([id, list]) => {
      const t = tally(list.filter((r) => r.date >= start));
      return { id, a: t.attended, c: t.conducted, p: t.conducted ? Math.round((t.attended / t.conducted) * 100) : 0 };
    })
    .filter((s) => s.c)
    .sort((a, b) => b.a - a.a);
  const subjectName = (id) => (state.subjects.find((s) => s.id === id) || {}).name || '';
  const topSubject = subjectName(subjectRows[0]?.id);
  // The subject picker ranks every subject by attendance percentage, highest first, and
  // the Subject card follows the pick. With no pick the highest percentage leads.
  // Every subject the user has, in every semester, not only the ones with records in the
  // current range: a subject with no classes in the window is listed at 0% rather than
  // left out. Ranked by attendance percentage, highest first.
  const seen = new Map(subjectRows.map((s) => [s.id, s]));
  const subjectChoices = (state.subjects || [])
    .filter((s) => s && s.id)
    .map((s) => {
      const row = seen.get(s.id);
      return { id: s.id, name: s.name || '', p: row ? row.p : 0, a: row ? row.a : 0, c: row ? row.c : 0 };
    })
    .sort((a, b) => b.p - a.p || b.a - a.a || a.name.localeCompare(b.name));
  // "All subjects" is a real row in the picker, so the card can speak for every subject
  // together. It then uses the overall percentage rather than one subject's.
  const allSubjects = studio.subject === ALL_SUBJECTS;
  const pickedSubject = allSubjects ? null : (subjectChoices.find((s) => s.id === pickedId) || subjectChoices[0] || null);
  const overallPct = lifetime.c ? Math.round((lifetime.a / lifetime.c) * 100) : null;
  // With "All subjects" picked the card carries no subject name at all: no title, no
  // pill, and the words "All subjects" never appear on a card. It is a card about the
  // whole record, not a card labelled with a placeholder.
  const naamTitle = allSubjects ? '' : (pickedSubject?.name || topSubject);

  const chartSeries = (() => {
    let ra = 0, rc = 0;
    return eligible.map((d) => {
      ra += d.a; rc += d.c;
      return card.trend === 'total' ? (pct(ra, rc) || 0) / 100 : (d.p || 0) / 100;
    });
  })();

  const value = {
    lifetime: lifetime.c ? fmt(lifetime.a) : null,
    daysChanted: dailies.length ? fmt(attendedDays.length) : null,
    dailyAverage: rangeAttended.length ? one(current.a / rangeAttended.length) : null,
    bestDay: dailies.length ? fmt(bestDay) : null,
    dayCount: todayRow.c ? fmt(todayRow.a) : null,
    // His call, 20 Dec (1797769212122): the 99 cap was the whole reason a met target read
    // 99%. Progress toward the target now runs to 100 and stops there, because the card
    // says "progress" and progress past the target is not a bigger number.
    dayGoal: target != null && todayRow.c ? Math.min(100, Math.round(((todayRow.p || 0) / target) * 100)) + '%' : null,
    currentStreak: dailies.length ? fmt(run) : null,
    bestStreak: dailies.length ? fmt(bestRun) : null,
    recentDays: practice.some((d) => d.a) ? fmt(practice.filter((d) => d.a).length) : null,
    yearDays: months.some((m) => m.days) ? fmt(months.reduce((s, m) => s + m.daysA, 0)) : null,
    yearTotal: months.some((m) => m.c) ? fmt(months.reduce((s, m) => s + m.a, 0)) : null,
    rangeTotal: eligible.length ? fmt(current.a) : null,
    rangeAverage: rangeAttended.length ? one(current.a / rangeAttended.length) : null,
    rangeDays: eligible.length ? fmt(rangeAttended.length) : null,
    rangeBestDay: eligible.length ? fmt(rangeBestDay) : null,
    overall: lifetime.c ? Math.round((lifetime.a / lifetime.c) * 100) + '%' : null,
  };

  const rangeLabel = rangeMode
    ? card.range === 'all' ? 'All records'
      : card.range === 'custom' ? `${dateText(card.start)} to ${dateText(until)}`
        : card.range === '28' ? 'Last 4 weeks' : card.range === '7' ? 'Last 7 days' : 'Last 90 days'
    : '';

  const captions = {
    lifetime: lifetime.a ? `${unit(lifetime.a, 'class', 'classes')} attended so far` : '',
    daysChanted: `${unit(attendedDays.length, 'day', 'days')} I attended`,
    dailyAverage: 'a day, on average',
    bestDay: bestDayDate ? `on my best day, ${dateText(bestDayDate)}` : '',
    // His call, 20 Dec: the Day card's number says what it counts, not a bare digit.
    dayCount: dayIsToday ? 'classes today' : `classes on ${dateText(until)}`,
    dayGoal: target != null ? `of the ${target}% target${dayIsToday ? ' today' : ' on ' + dateText(until)}` : '',
    currentStreak: `${unit(run, 'class', 'classes')} in a row`,
    bestStreak: `${unit(bestRun, 'class', 'classes')} in a row, my longest streak`,
    recentDays: `${unit(practice.filter((d) => d.a).length, 'day', 'days')} I attended ${practiceSpan > 28 ? 'since my first class' : 'in the last 4 weeks'}`,
    yearDays: `in the last 12 months`,
    yearTotal: 'attended in the last 12 months',
    rangeTotal: rangeLabel === 'All records' ? 'in total' : rangeLabel.startsWith('Last ') ? `in the ${rangeLabel.toLowerCase()}` : 'in this range',
    rangeAverage: `a day · ${rangeLabel}`,
    rangeDays: `days I attended · ${rangeLabel}`,
    rangeBestDay: rangeBestDayDate ? `on my best day, ${dateText(rangeBestDayDate)}` : '',
    overall: lifetime.c ? `${fmt(lifetime.a)} of ${fmt(lifetime.c)} classes` : '',
  };

  const show = (el) => !(studio.hidden || []).includes(el);
  // the metric already shown as the hero never repeats in the stat strip
  const mainMetric = studio.metrics[kind] || KIND_METRICS[kind][0];
  const rangeCells = rangeMode
    ? (mainMetric === 'rangeAverage'
      ? ['rangeTotal', 'rangeDays', 'rangeBestDay']
      : ['rangeAverage', mainMetric === 'rangeTotal' ? 'rangeDays' : 'rangeTotal', 'rangeBestDay'])
    : null;
  const statElements = rangeCells
    ? rangeCells.map((el) => [el, el === 'rangeAverage' ? 'dailyAverage' : el === 'rangeBestDay' ? 'bestDay' : 'daysChanted'])
    : KIND_ELEMENTS[kind]
      .filter((el) => !['message', 'date', 'chip'].includes(el))
      .map((el) => [el, el === 'lifetime' ? 'daysChanted' : el]);
  // His rule, 20 Dec: the strip is always on, so no switch can take a number off it. The
  // only thing that keeps a number out is the card not having it, or already printing it as
  // its big number.
  let stats = statElements
    .filter(([el]) => el !== mainMetric && value[el] != null)
    .slice(0, 4)
    .map(([el]) => ({ label: (Number(value[el]) === 1 && SINGULAR_LABEL[METRIC_TITLES[el]]) || METRIC_TITLES[el], value: value[el] }));
  // The Subject card's pill carries two stats: classes attended and classes conducted.
  if (kind === 'naam') {
    const cells = [];
    if (lifetime.a != null) cells.push({ label: Number(lifetime.a) === 1 ? 'Class Attended' : 'Classes Attended', value: lifetime.a });
    if (lifetime.c != null) cells.push({ label: Number(lifetime.c) === 1 ? 'Class Conducted' : 'Classes Conducted', value: lifetime.c });
    if (cells.length) stats = cells;
  }

  // A look can carry its own line (his two, 20 Dec). It is used until he asks for another
  // quote, and it never reaches a card that has no message line.
  const presetMessage = studio.presetMessage && studio.presetMessage.headline ? studio.presetMessage : null;
  const message = show('message') && kind !== 'words' && studio.format !== 'square'
    ? (presetMessage ? [presetMessage.headline, presetMessage.subline || ''] : [QUOTES[studio.quote % QUOTES.length], SUBLINES[studio.quote % SUBLINES.length]])
    : null;

  const eyebrow = kind === 'chart' ? (rangeLabel || 'Chart')
    : kind === 'day' && !dayIsToday ? EYEBROWS.dayPast
      : EYEBROWS[kind];

  const visual = (() => {
    if (kind === 'journey') return { type: 'mandala', weeks, aspect: 1, maxH: studio.format === 'story' ? 200 : 130 };
    if (kind === 'day') {
      const progress = target != null ? Math.min(1, (todayRow.p || 0) / target) : 1;
      return { type: 'ring', aspect: 1, maxH: 240, progress, centre: { value: value[mainMetric] || fmt(todayRow.a) || '0', caption: captions[mainMetric] || `${fmt(todayRow.a)} today` } };
    }
    if (kind === 'practice') return { type: 'pills', aspect: 5.5, maxH: 58, values: practice.map((d) => (d.c ? d.a / Math.max(1, d.c) : 0)), legend: 'each day, attended' };
    if (kind === 'naam') {
      const sub = pickedSubject;
      const subPct = sub ? sub.p : (allSubjects ? overallPct : null);
      return {
        type: 'ring',
        aspect: 1,
        maxH: 168,
        // The ring lights to the percentage the card shows: at 86 the arc is 86% of the
        // circle and the remaining 14% stays unlit. It is drawn in the card's own accent,
        // never a warning red.
        progress: subPct != null ? Math.min(1, subPct / 100) : 1,
        centre: { value: subPct != null ? subPct + '%' : '—' },
      };
    }
    // His call, 20 Dec (1797769391373): every chart says what its marks are, in a few words
    // under the strip, so the card explains itself without a key elsewhere.
    if (kind === 'chart') return card.trend === 'total'
      ? { type: 'line', aspect: 2.1, maxH: 160, values: chartSeries, legend: 'running total, % attended' }
      : { type: 'pills', aspect: 2.1, maxH: 160, values: chartSeries, legend: 'each day, % attended' };
    if (kind === 'rhythm') return { type: 'weekday', aspect: 2, maxH: 160, days: weekdays, legend: 'average per weekday',
      // the same 28 days the card is about, day by day, so alternative charts draw the
      // real record and not a summary of it
      recent: practice.map((d) => (d.c ? d.a / Math.max(1, d.c) : 0)),
      dates: practice.map((d) => d.date) };
    // His rule, 20 Dec: a month where no class was held is not a month on this card. Empty
    // months drop out of the strip entirely, label and all, the same way empty days drop out
    // of the range cards.
    if (kind === 'year') return { type: 'strands', aspect: 1.65, maxH: 190, legend: 'classes per month', months: months.filter((m) => m.c > 0).map((m) => ({ label: m.long || m.label, short: m.label, value: m.a })) };
    return null;
  })();

  const heroValue = value[mainMetric];
  const giant = kind === 'milestone';
  const hero = kind === 'day' ? { value: null, caption: '' } : {
    value: heroValue || (kind === 'milestone' && mainMetric === 'lifetime' ? '0' : '—'),
    caption: kind === 'milestone' && mainMetric === 'lifetime' ? `${lifetime.a === 1 ? 'class' : 'classes'} attended` : (captions[mainMetric] || ''),
    weight: kind === 'milestone' ? 200 : kind === 'practice' ? 200 : 300,
    gradient: kind === 'milestone' || kind === 'practice',
    giant,
  };

  return {
    kind,
    eyebrow,
    date: show('date') ? dateText(until) : '',
    name: show('name') && studio.name ? studio.name : '',
    hero,
    visual,
    message: message ? { headline: message[0], subline: message[1] } : null,
    stats,
    subjects: subjectChoices,
    subject: pickedSubject ? pickedSubject.id : (allSubjects ? ALL_SUBJECTS : ''),
    // The chip is the subject picked in the Subject row, on every card, and it is the
    // only subject name the card may carry. It is null while "All subjects" is picked,
    // and it never falls back to another subject: a pick with no classes in this card's
    // window still carries its own name, so a stale name cannot survive a switch.
    // The naam card prints the subject large as its tablet, so the chip would repeat it.
    // A subject with no classes in this card's window cannot be what the card is about,
    // so the chip stays off rather than naming a subject the card has nothing to say about.
    chip: pickedSubject && pickedSubject.name && pickedSubject.c > 0 && show('chip') && !(kind === 'naam' && !studio.metrics.naam) ? (kind === 'naam' ? naamTitle : pickedSubject.name) : null,
    // His rule, 20 Dec: the Words card's quote shrinks only when the card speaks for All
    // subjects. The row's own value decides, not the chip, which the reader can hide.
    // An unset subject is All subjects on the row, so it has to count as All subjects here
    // too, or the row says All subjects while the card renders the one-subject size.
    allSubjects: studio.subject === ALL_SUBJECTS || !studio.subject,
    tablet: allSubjects ? null : (studio.metrics.naam && kind === 'naam' ? null : (kind === 'naam' ? naamTitle : topSubject)),
    quote: kind === 'words' && !studio.metrics.words ? { text: QUOTES[studio.quote % QUOTES.length] } : null,
    // The Subject card's pill carries the attended and conducted counts, so the line under
    // the subject name would only repeat it.
    figure: kind !== 'naam' && show('daysChanted') && lifetime.a ? { value: fmt(lifetime.a), caption: `${lifetime.a === 1 ? 'class' : 'classes'} attended` } : null,
    footer: [[{ text: 'Tracked with' }], [{ text: 'SmartAttend', bold: true }]],
    badgeOptions: (() => { const all = badgeOptions({ lifetime, bestRun, target }); return all; })(),
    badges: (() => {
      const all = badgeOptions({ lifetime, bestRun, target });
      return (studio.badges || []).map((id) => all.find((b) => b.id === id)).filter(Boolean);
    })(),
    sampleData: state.sampleData === true,
    mainMetric,
  };
}
