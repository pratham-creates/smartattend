// SmartAttend AI Engine
// 3-tier ₹0 architecture:
//   Tier 0: Local Smart Engine (uses logic.js directly, 0 API calls, offline, instant)
//   Tier 1: Browser-based On-Device AI (Chrome Prompt API / Gemini Nano, 0 cloud calls)
//   Tier 2: Cloudflare Worker proxy to Gemini free tier (GEMINI_API_KEY server-side only)

import * as L from './logic.js';

const USAGE_KEY = 'smartattend7.ai.usage.v1';
const COOLDOWN_KEY = 'smartattend7.ai.cooldown.v1';

const DAYS_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const t12 = (t) => {
  if (!t) return '';
  const [h, m] = String(t).split(':').map(Number);
  if (isNaN(h) || isNaN(m)) return String(t);
  return `${((h + 11) % 12) + 1}:${L.pad(m)} ${h < 12 ? 'am' : 'pm'}`;
};

export const dmy = (d) => (!d ? '' : `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`);

const round1 = (v) => (v === null || v === undefined || !Number.isFinite(v) ? null : Math.round(v * 10) / 10);
const round2 = (v) => (v === null || v === undefined || !Number.isFinite(v) ? null : Math.round(v * 100) / 100);
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const fmtInf = (v) => (v === Infinity ? 'not reachable' : String(v));

/* ---------- Privacy-Minimized Academic Context (100% logic.js computed) ---------- */

export function buildAcademicContext(state, activeSubjects, today, opts = {}) {
  const includeTasks = opts.includeTasks !== false;
  const includeSubjectNames = opts.includeSubjectNames !== false;
  const includeFaculty = false; // Never send faculty names unless explicitly requested in future
  const subs = Array.isArray(activeSubjects) ? activeSubjects : [];
  const target = Number(state.target) || 75;
  const T = target / 100;
  const semObj = (state.semesters || []).find((x) => x.id === state.sem);
  const semName = semObj ? semObj.name : 'Current Semester';

  const allRecs = L.allRecords(state, subs);
  const ot = L.tally(allRecs);
  const op = L.pct(ot.attended, ot.conducted);

  const subjectStats = subs.map((s, idx) => {
    const t = L.tally(L.subjectRecords(state, s.id));
    const p = L.pct(t.attended, t.conducted);
    const rule = s.rule || state.rule;
    const mk = L.marksFor(rule, p);
    const nx = L.nextSlab(rule, p);
    const skip = L.safeToSkip(t.attended, t.conducted, T);
    const need = L.mustAttend(t.attended, t.conducted, T);
    const entry = {
      id: s.id,
      label: includeSubjectNames ? s.name : (s.code || `Subject ${idx + 1}`),
      short: includeSubjectNames ? (s.shortName || s.name) : (s.code || `S${idx + 1}`),
      code: s.code || '',
      credits: Number(s.credits) || 0,
      attended: t.attended,
      missed: t.missed,
      conducted: t.conducted,
      cancelled: t.cancelled,
      holiday: t.holiday,
      pct: round1(p),
      safeToSkip: skip,
      mustAttend: need === Infinity ? 'unreachable' : need,
      belowTarget: p !== null && p < target - L.EPS,
      marksEarned: mk.marks,
      marksMax: rule.max,
      eligible: mk.eligible,
      nextSlabFrom: nx ? nx.from : null,
      nextSlabMarks: nx ? nx.marks : null,
      nextSlabNeed: nx ? (L.classesForSlab(t.attended, t.conducted, nx.from) === Infinity ? 'unreachable' : L.classesForSlab(t.attended, t.conducted, nx.from)) : 0,
    };
    if (includeFaculty && s.faculty) entry.faculty = s.faculty;
    return entry;
  });

  const nameOf = (id) => {
    const hit = subjectStats.find((x) => x.id === id);
    return hit ? hit.short : 'Unknown';
  };

  const todayLecs = L.lecturesOn(state, today)
    .filter((l) => subs.some((s) => s.id === l.subjectId))
    .map((l) => ({
      subjectId: l.subjectId,
      subject: nameOf(l.subjectId),
      start: l.start,
      end: l.end,
      status: l.status || 'unmarked',
      room: l.room || '',
    }));

  const tomorrowDate = L.addDays(today, 1);
  const tomorrowOpen = L.lecturesOn(state, tomorrowDate)
    .filter((l) => subs.some((s) => s.id === l.subjectId));
  const tomorrowImpact = tomorrowOpen.length
    ? L.skipImpact(allRecs, tomorrowOpen, target)
    : null;

  const unmarked = L.unmarkedToday(state, today);
  const streak = L.streakInfo(allRecs.reduce((acc, r, i) => { acc[i] = r; return acc; }, {}));

  const courses = (state.gpa && Array.isArray(state.gpa.courses)) ? state.gpa.courses : [];
  const prev = (state.gpa && Array.isArray(state.gpa.prev)) ? state.gpa.prev : [];
  const expSgpa = courses.length ? L.sgpaExpected(courses, state.grades || L.DEFAULT_GRADES) : { value: null, credits: 0, rows: [] };
  const rangeSgpa = courses.length ? L.sgpaRange(courses, state.grades || L.DEFAULT_GRADES) : { low: { value: null }, high: { value: null } };
  const curCgpa = prev.length ? L.cgpa(prev) : null;
  const projCgpa = expSgpa.value !== null
    ? L.cgpa([...prev, { sgpa: expSgpa.value, credits: expSgpa.credits }])
    : null;

  const tasks = Array.isArray(state.tasks) ? state.tasks : [];
  const pendingTasks = tasks.filter((t) => t && !t.done).sort((a, b) => String(a.due || '9999').localeCompare(String(b.due || '9999')));
  const completedCount = tasks.filter((t) => t && t.done).length;
  const overdueTasks = pendingTasks.filter((t) => t.due && t.due < today);

  // Full context used locally by Tier 0
  const local = {
    today,
    dayName: DAYS_LONG[L.dow(today)],
    semester: semName,
    target,
    overall: {
      attended: ot.attended,
      missed: ot.missed,
      conducted: ot.conducted,
      cancelled: ot.cancelled,
      holiday: ot.holiday,
      pct: round1(op),
      safeToSkip: L.safeToSkip(ot.attended, ot.conducted, T),
      mustAttend: L.mustAttend(ot.attended, ot.conducted, T),
    },
    subjects: subjectStats,
    todayLectures: todayLecs,
    unmarkedTodayCount: unmarked.count,
    tomorrowDate,
    tomorrowLectures: tomorrowOpen.map((l) => ({
      subjectId: l.subjectId,
      subject: nameOf(l.subjectId),
      start: l.start,
      end: l.end,
      status: l.status || 'unmarked',
    })),
    tomorrowSkip: tomorrowImpact ? {
      total: tomorrowImpact.total,
      overallNow: round1(tomorrowImpact.overall.now),
      overallAfter: round1(tomorrowImpact.overall.after),
      verdict: tomorrowImpact.overall.verdict,
      subjects: tomorrowImpact.subjects.map((x) => ({
        subject: nameOf(x.subjectId),
        n: x.n,
        now: round1(x.now),
        after: round1(x.after),
        verdict: x.verdict,
      })),
    } : null,
    streak: {
      current: streak.current.n,
      currentStart: streak.current.start,
      best: streak.best.n,
      bestStart: streak.best.start,
      bestEnd: streak.best.end,
    },
    gpa: {
      courseCount: courses.length,
      expectedSgpa: round2(expSgpa.value),
      credits: expSgpa.credits || 0,
      lowSgpa: round2(rangeSgpa.low.value),
      highSgpa: round2(rangeSgpa.high.value),
      prevSemesters: prev.length,
      cgpaSoFar: round2(curCgpa),
      projectedCgpa: round2(projCgpa),
    },
    tasks: {
      pending: pendingTasks,
      completedCount,
      overdueCount: overdueTasks.length,
    },
  };

  // Compact, PII-stripped context safe to send to Gemini when user consents
  const cloud = {
    today,
    day: local.dayName,
    semester: semName,
    targetPct: target,
    overall: {
      attended: ot.attended,
      conducted: ot.conducted,
      pct: local.overall.pct,
      safeToSkip: local.overall.safeToSkip,
      mustAttend: local.overall.mustAttend === Infinity ? 'unreachable' : local.overall.mustAttend,
    },
    subjects: subjectStats.slice(0, 20).map((s) => ({
      name: s.short,
      code: s.code || undefined,
      a: s.attended,
      c: s.conducted,
      pct: s.pct,
      skip: s.safeToSkip,
      need: s.mustAttend,
      marks: `${s.marksEarned}/${s.marksMax}`,
    })),
    todayClasses: todayLecs.slice(0, 12).map((l) => `${l.start || ''} ${l.subject} (${l.status})`.trim()),
    unmarkedToday: unmarked.count,
    tomorrowSkipVerdict: local.tomorrowSkip ? {
      openClasses: local.tomorrowSkip.total,
      overallAfter: local.tomorrowSkip.overallAfter,
      atRisk: local.tomorrowSkip.subjects.filter((x) => x.verdict !== 'safe' && x.verdict !== 'nodata').map((x) => `${x.subject}:${x.now}->${x.after}`),
    } : null,
    streak: { current: streak.current.n, best: streak.best.n },
    gpa: local.gpa.expectedSgpa !== null || local.gpa.cgpaSoFar !== null ? {
      expectedSgpa: local.gpa.expectedSgpa,
      lowSgpa: local.gpa.lowSgpa,
      highSgpa: local.gpa.highSgpa,
      credits: local.gpa.credits,
      cgpaSoFar: local.gpa.cgpaSoFar,
      projectedCgpa: local.gpa.projectedCgpa,
    } : null,
    tasks: includeTasks ? {
      pendingCount: pendingTasks.length,
      overdueCount: overdueTasks.length,
      completedCount,
      topPending: pendingTasks.slice(0, 8).map((t) => ({
        title: String(t.title || '').slice(0, 80),
        due: t.due || undefined,
        subject: t.subjectId ? nameOf(t.subjectId) : undefined,
      })),
    } : { pendingCount: pendingTasks.length, overdueCount: overdueTasks.length, completedCount },
  };

  return { local, cloud };
}

/* ---------- Tier 0: Local Smart Engine (Exact logic.js, 0 API Calls) ---------- */

function matchSubjectInQuery(qNorm, subs) {
  let best = null;
  let bestScore = 0;
  for (const s of subs) {
    const candidates = [
      s.code,
      s.shortName,
      s.name,
      ...L.aliasesOf(s),
    ].map(norm).filter((x) => x.length >= 2);
    for (const c of candidates) {
      const paddedQ = ` ${qNorm} `;
      const paddedC = ` ${c} `;
      if (paddedQ.includes(paddedC)) {
        const sc = c.length + (c === norm(s.code) ? 4 : 0);
        if (sc > bestScore) { bestScore = sc; best = s; }
      }
    }
  }
  return best;
}

function parseDueDate(text, today) {
  const low = text.toLowerCase();
  if (/\btomorrow\b/.test(low)) return L.addDays(today, 1);
  if (/\btoday\b|\btonight\b/.test(low)) return today;
  const iso = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (iso) return iso[1];
  const dmyM = text.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(20\d{2}))?\b/);
  if (dmyM) {
    const dd = L.pad(+dmyM[1]);
    const mm = L.pad(+dmyM[2]);
    const yy = dmyM[3] || today.slice(0, 4);
    return `${yy}-${mm}-${dd}`;
  }
  return '';
}

function formatSubjectSummary(s, target) {
  if (s.conducted === 0) return `**${s.label}**: No classes marked yet.`;
  const standing = s.belowTarget
    ? `Need **${s.mustAttend}** consecutive class${s.mustAttend === 1 ? '' : 'es'} to reach ${target}%`
    : (s.safeToSkip > 0 ? `Safe to skip **${s.safeToSkip}**` : `On the line — can't skip any`);
  const marks = `Marks: **${s.marksEarned}/${s.marksMax}**${s.nextSlabFrom ? ` (next slab ${s.nextSlabFrom}% needs ${s.nextSlabNeed})` : ''}`;
  return `**${s.label}**${s.code ? ` (${s.code})` : ''}: **${s.pct}%** (${s.attended}/${s.conducted}) · ${standing} · ${marks}`;
}

export function answerLocally(rawQuestion, ctx, state, subs, today) {
  const question = String(rawQuestion || '').trim();
  const q = norm(question);
  const low = question.toLowerCase();
  const T = (Number(state.target) || 75) / 100;

  if (!q) {
    return {
      handled: true,
      source: 'local',
      reply: 'Ask me about your attendance, whether you can skip tomorrow, your GPA, timetable, marks, streak, or tasks.',
      suggestions: ['Can I skip tomorrow?', 'Lowest subject', 'Today\'s classes', 'My tasks'],
    };
  }

  // Common coaching requests use the fast, predictable local path.
  if (/^(hi|hello|hey|good morning|good evening|good afternoon)( there)?$/.test(q)) {
    return {handled:true, source:'local', reply:"Hello! I can help you with attendance, today's classes, GPA, tasks, and study planning.", suggestions:["Overall attendance","My tasks","Give me a study plan"]};
  }
  if (/^(help|what can you do|how can you help|show commands)$/.test(q)) {
    return {handled:true, source:'local', reply:"Try these questions:\n- Overall attendance\n- Can I skip tomorrow?\n- Today's classes\n- SGPA summary\n- My tasks\n- Give me a study plan", suggestions:["Overall attendance","My tasks","SGPA summary"]};
  }
  if (/\b(study plan|study planning|revision plan|recovery study plan|exam revision tips|exam prep tips|exam preparation tips)\b/.test(q) && !/^(?:add|create|new|remind me to)\b/.test(q)) {
    const risk=ctx.subjects.filter(s=>s.belowTarget).sort((a,b)=>(a.pct??100)-(b.pct??100)).slice(0,3);
    const pending=ctx.tasks.pending.slice(0,3);
    const lines=[
      "1. Review today's lecture material in a focused 25-minute session.",
      "2. Practise recall: close your notes and solve a few questions independently.",
      risk.length ? "3. Prioritize attendance recovery for "+risk.map(s=>s.label).join(", ")+".": "3. Pick one difficult subject and work through practice problems.",
      pending.length ? "4. Start with your pending tasks: "+pending.map(t=>t.title).join("; ")+".": "4. Write down upcoming deadlines in Tasks.",
      "5. End with a short recap and set your next study goal."
    ];
    return {handled:true,source:'local',reply:"**Your quick study plan**\n"+lines.map(t=>"- "+t).join("\n"),suggestions:["Today's classes","Lowest subject","My tasks"]};
  }

  // 1. Add task directly (zero API call!)
  const addTaskMatch = question.match(/^(?:add|create|new|remind me to)\s+(?:a\s+)?(?:task|todo|to-do|assignment)?\s*:?\s+(.+)$/i);
  if (addTaskMatch && /\b(task|todo|to-do|assignment|homework|lab|project|remind)\b/i.test(question)) {
    const rawBody = addTaskMatch[1].trim();
    const due = parseDueDate(rawBody, today);
    const title = rawBody
      .replace(/\b(due|by|on)\s+(today|tonight|tomorrow|20\d{2}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}(?:\/20\d{2})?)\b/ig, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 120);
    if (title.length >= 2) {
      const matched = matchSubjectInQuery(norm(rawBody), subs);
      return {
        handled: true,
        source: 'local',
        action: { type: 'addTask', title, due, subjectId: matched ? matched.id : '' },
        reply: `Added task: **${title}**${matched ? ` (${matched.shortName || matched.name})` : ''}${due ? ` · due ${dmy(due)}` : ''}.`,
        suggestions: ['Show my tasks', 'Can I skip tomorrow?', 'Today\'s classes'],
      };
    }
  }

  // 2. Tasks overview
  if (/\b(tasks?|todos?|to do|assignments?|homework|deadlines?|pending)\b/.test(q) && !/\b(how to|study plan|tips|advice|explain)\b/.test(q)) {
    const pend = ctx.tasks.pending;
    if (!pend.length) {
      return {
        handled: true,
        source: 'local',
        reply: `You have **no pending tasks**${ctx.tasks.completedCount ? ` (${ctx.tasks.completedCount} completed)` : ''}.\n\nTry typing: \`Add task: Submit DBMS lab due tomorrow\` or open the **Tasks** tab above.`,
        suggestions: ['Today\'s classes', 'Can I skip tomorrow?', 'Overall attendance'],
      };
    }
    const lines = pend.slice(0, 8).map((t) => {
      const sub = subs.find((s) => s.id === t.subjectId);
      const dueStr = t.due ? (t.due < today ? ` · overdue (${dmy(t.due)})` : ` · due ${dmy(t.due)}`) : '';
      return `- **${t.title}**${sub ? ` (${sub.shortName || sub.name})` : ''}${dueStr}`;
    });
    return {
      handled: true,
      source: 'local',
      reply: `You have **${pend.length}** pending task${pend.length === 1 ? '' : 's'}${ctx.tasks.overdueCount ? ` (**${ctx.tasks.overdueCount}** overdue)` : ''}:\n${lines.join('\n')}${pend.length > 8 ? `\n...and ${pend.length - 8} more in the Tasks tab.` : ''}`,
      suggestions: ['Today\'s classes', 'Lowest subject', 'SGPA summary'],
    };
  }

  // 3. What-if simulation: "what if I skip/miss 3" or "attend next 5"
  const whatIfSkip = low.match(/(?:what if|if i)\s+(?:skip|miss|bunk)\s+(\d{1,3})/);
  const whatIfAttend = low.match(/(?:what if|if i)\s+(?:attend|go to)\s+(?:the\s+)?(?:next\s+)?(\d{1,3})/);
  if (whatIfSkip || whatIfAttend) {
    const n = Math.min(200, Math.max(1, Number((whatIfSkip || whatIfAttend)[1])));
    const attend = !!whatIfAttend;
    const matched = matchSubjectInQuery(q, subs);
    const targetSub = matched ? ctx.subjects.find((x) => x.id === matched.id) : null;
    const a = targetSub ? targetSub.attended : ctx.overall.attended;
    const c = targetSub ? targetSub.conducted : ctx.overall.conducted;
    const label = targetSub ? targetSub.label : 'Overall';
    if (c === 0) {
      return { handled: true, source: 'local', reply: `**${label}** has no conducted lectures marked yet, so I cannot simulate future classes.`, suggestions: ['Overall attendance', 'Today\'s classes'] };
    }
    const nowP = L.pct(a, c);
    const afterP = L.simulate(a, c, attend ? n : 0, attend ? 0 : n);
    const status = afterP >= ctx.target - L.EPS ? `still **at or above** ${ctx.target}%` : `**below** ${ctx.target}%`;
    return {
      handled: true,
      source: 'local',
      reply: `If you ${attend ? 'attend' : 'skip'} the next **${n}** ${label} class${n === 1 ? '' : 'es'}:\n- Current: **${L.fmtPct(nowP)}%** (${a}/${c})\n- After: **${L.fmtPct(afterP)}%** (${a + (attend ? n : 0)}/${c + n}) — ${status}.`,
      suggestions: ['Can I skip tomorrow?', 'Lowest subject', 'How many can I skip?'],
    };
  }

  // 4. Tomorrow skip impact
  if (/\b(skip|miss|bunk)\b/.test(q) && /\b(tomorrow|tmrw|tmr)\b/.test(q)) {
    const ti = ctx.tomorrowSkip;
    if (!ti || ti.total === 0) {
      return {
        handled: true,
        source: 'local',
        reply: `No unmarked lectures are scheduled for tomorrow (${dmy(ctx.tomorrowDate)}). Add tomorrow's timetable first to check skip impact.`,
        suggestions: ['Today\'s classes', 'Overall attendance', 'Lowest subject'],
      };
    }
    const lines = ti.subjects.map((x) => {
      const verdict = x.verdict === 'safe' ? 'Safe' : x.verdict === 'drops' ? `Drops under ${ctx.target}%` : x.verdict === 'under' ? 'Already under' : 'No marks yet';
      return `- **${x.subject}**${x.n > 1 ? ` ×${x.n}` : ''}: ${x.now ?? '--'}% → ${x.after ?? '--'}% (**${verdict}**)`;
    });
    const risky = ti.subjects.filter((x) => x.verdict === 'drops' || x.verdict === 'under').length;
    const head = risky === 0
      ? `Yes — skipping all **${ti.total}** open class${ti.total === 1 ? '' : 'es'} tomorrow keeps your marked subjects safe.`
      : `Careful — skipping tomorrow puts **${risky}** subject${risky === 1 ? '' : 's'} under ${ctx.target}%.`;
    return {
      handled: true,
      source: 'local',
      reply: `${head}\n${lines.join('\n')}\n\nOverall: **${ti.overallNow ?? '--'}% → ${ti.overallAfter ?? '--'}%**.`,
      suggestions: ['Lowest subject', 'Attendance marks', 'My tasks'],
    };
  }

  // 5. Specific subject query (when not asking for broad advice/plan)
  const broadAdvice = /\b(plan|advice|strategy|tips?|motivat|explain|why|coach|schedule a|study plan|help me prepare)\b/.test(q);
  const specificSub = matchSubjectInQuery(q, subs);
  if (specificSub && !broadAdvice) {
    const s = ctx.subjects.find((x) => x.id === specificSub.id);
    if (s) {
      return {
        handled: true,
        source: 'local',
        reply: formatSubjectSummary(s, ctx.target),
        suggestions: ['Can I skip tomorrow?', 'Lowest subject', 'SGPA summary'],
      };
    }
  }

  // 6. Unmarked lectures today
  if (/\bunmarked\b/.test(q)) {
    const n = ctx.unmarkedTodayCount;
    return {
      handled: true,
      source: 'local',
      reply: n > 0
        ? `You have **${n}** unmarked lecture${n === 1 ? '' : 's'} from earlier today (before 6:00 pm). Open the **Today** tab to mark them.`
        : 'All lectures that started before 6:00 pm today are marked (or none are scheduled).',
      suggestions: ['Today\'s classes', 'Overall attendance'],
    };
  }

  // 7. Today / tomorrow timetable
  if (/\b(timetable|schedule|classes|lectures)\b/.test(q) && /\b(today|tomorrow|tmrw|tmr)\b/.test(q)) {
    const isTmr = /\b(tomorrow|tmrw|tmr)\b/.test(q);
    const list = isTmr ? ctx.tomorrowLectures : ctx.todayLectures;
    const when = isTmr ? `Tomorrow (${dmy(ctx.tomorrowDate)})` : `Today (${ctx.dayName}, ${dmy(ctx.today)})`;
    if (!list.length) {
      return {
        handled: true,
        source: 'local',
        reply: `No lectures are scheduled for **${when}**.`,
        suggestions: isTmr ? ['Today\'s classes', 'My tasks'] : ['Can I skip tomorrow?', 'My tasks'],
      };
    }
    const lines = list.map((l) => `- **${t12(l.start)}${l.end ? '–' + t12(l.end) : ''}** · ${l.subject} (${l.status})`);
    return {
      handled: true,
      source: 'local',
      reply: `**${when}** — ${list.length} lecture${list.length === 1 ? '' : 's'}:\n${lines.join('\n')}`,
      suggestions: ['Can I skip tomorrow?', 'My tasks', 'Overall attendance'],
    };
  }

  // 8. Lowest / at-risk / recover subjects
  if (/\b(low|lowest|risk|danger|shortage|below|recover|behind|worst|attention)\b/.test(q) && !broadAdvice) {
    const tracked = ctx.subjects.filter((s) => s.conducted > 0).sort((a, b) => a.pct - b.pct);
    if (!tracked.length) {
      return { handled: true, source: 'local', reply: 'No lectures have been marked yet. Mark attendance to see which subjects need attention.', suggestions: ['Today\'s classes', 'My tasks'] };
    }
    const below = tracked.filter((s) => s.belowTarget);
    if (!below.length) {
      const top = tracked[0];
      return {
        handled: true,
        source: 'local',
        reply: `All **${tracked.length}** tracked subjects are at or above **${ctx.target}%**.\nLowest is **${top.label}** at **${top.pct}%** (${top.safeToSkip > 0 ? `safe to skip ${top.safeToSkip}` : 'right on the line'}).`,
        suggestions: ['Can I skip tomorrow?', 'Attendance marks', 'SGPA summary'],
      };
    }
    const lines = below.map((s) => `- **${s.label}**: **${s.pct}%** (${s.attended}/${s.conducted}) — attend next **${s.mustAttend}** in a row`);
    return {
      handled: true,
      source: 'local',
      reply: `**${below.length}** subject${below.length === 1 ? '' : 's'} below ${ctx.target}%:\n${lines.join('\n')}`,
      suggestions: ['Can I skip tomorrow?', 'Attendance marks', 'Give me a recovery study plan'],
    };
  }

  // 9. Attendance marks / slabs
  if (/\b(marks|slab|slabs|eligible|eligibility)\b/.test(q) && !/\b(gpa|sgpa|cgpa)\b/.test(q)) {
    const tracked = ctx.subjects.filter((s) => s.conducted > 0);
    if (!tracked.length) {
      return { handled: true, source: 'local', reply: 'No attendance records yet, so attendance marks cannot be computed.', suggestions: ['Today\'s classes'] };
    }
    const earned = tracked.reduce((a, s) => a + s.marksEarned, 0);
    const maxTotal = tracked.reduce((a, s) => a + s.marksMax, 0);
    const lines = tracked.map((s) => `- **${s.label}**: **${s.marksEarned}/${s.marksMax}** (${s.pct}%)${s.nextSlabFrom ? ` · next ${s.nextSlabFrom}% needs ${s.nextSlabNeed}` : ' · top slab'}`);
    return {
      handled: true,
      source: 'local',
      reply: `Total attendance marks earned: **${earned}/${maxTotal}** across ${tracked.length} subject${tracked.length === 1 ? '' : 's'}:\n${lines.join('\n')}`,
      suggestions: ['Lowest subject', 'SGPA summary'],
    };
  }

  // 10. SGPA / CGPA
  if (/\b(sgpa|cgpa|gpa|grades?|credits?)\b/.test(q) && !broadAdvice) {
    const g = ctx.gpa;
    if (g.expectedSgpa === null && g.cgpaSoFar === null) {
      return {
        handled: true,
        source: 'local',
        reply: 'No GPA course marks or previous semesters entered yet. Add them in **Plan → GPA** to calculate SGPA and CGPA.',
        suggestions: ['Overall attendance', 'My tasks'],
      };
    }
    const lines = [];
    if (g.expectedSgpa !== null) lines.push(`- Expected SGPA: **${g.expectedSgpa.toFixed(2)}** (${g.credits} credits)`);
    if (g.lowSgpa !== null && g.highSgpa !== null) lines.push(`- Range estimate: **${g.lowSgpa.toFixed(2)} – ${g.highSgpa.toFixed(2)}**`);
    if (g.cgpaSoFar !== null) lines.push(`- CGPA so far (${g.prevSemesters} sem): **${g.cgpaSoFar.toFixed(2)}**`);
    if (g.projectedCgpa !== null && g.cgpaSoFar !== null) lines.push(`- Projected CGPA with this semester: **${g.projectedCgpa.toFixed(2)}**`);
    return {
      handled: true,
      source: 'local',
      reply: `Your GPA summary:\n${lines.join('\n')}`,
      suggestions: ['Overall attendance', 'My tasks', 'How can I improve my SGPA?'],
    };
  }

  // 11. Streak
  if (/\bstreak\b/.test(q)) {
    const st = ctx.streak;
    return {
      handled: true,
      source: 'local',
      reply: `Attendance streak:\n- Current: **${st.current}** class${st.current === 1 ? '' : 'es'} in a row${st.currentStart ? ` (since ${dmy(st.currentStart)})` : ''}\n- Best: **${st.best}** class${st.best === 1 ? '' : 'es'} in a row${st.bestStart ? ` (${dmy(st.bestStart)}–${dmy(st.bestEnd)})` : ''}`,
      suggestions: ['Overall attendance', 'Can I skip tomorrow?'],
    };
  }

  // 12. Overall / safe to skip / bunk summary
  if (/\b(overall|summary|status|standing|how many.*skip|how many.*bunk|how many.*miss|my attendance|percentage)\b/.test(q) && !broadAdvice) {
    const o = ctx.overall;
    if (o.conducted === 0) {
      return { handled: true, source: 'local', reply: 'You have no conducted lectures marked yet. Start by marking a lecture on the **Today** tab.', suggestions: ['Today\'s classes', 'My tasks'] };
    }
    const verdict = o.pct >= ctx.target - L.EPS
      ? (o.safeToSkip > 0 ? `Safe to skip **${o.safeToSkip}** lecture${o.safeToSkip === 1 ? '' : 's'}` : 'On the line — cannot skip any right now')
      : `Attend the next **${fmtInf(o.mustAttend)}** in a row to reach ${ctx.target}%`;
    return {
      handled: true,
      source: 'local',
      reply: `**${ctx.semester}** overall: **${o.pct}%** (${o.attended}/${o.conducted}, target ${ctx.target}%)\n- Standing: ${verdict}\n- Cancelled/holiday excluded: ${o.cancelled + o.holiday}\n- Streak: **${ctx.streak.current}** current / **${ctx.streak.best}** best`,
      suggestions: ['Lowest subject', 'Can I skip tomorrow?', 'SGPA summary'],
    };
  }

  // Open-ended / reasoning query — let Tier 1 (On-Device) or Tier 2 (Gemini) answer if available
  return { handled: false, source: 'local', reply: '' };
}

/* ---------- Tier 1: Browser-Based On-Device AI (Chrome Prompt API / Gemini Nano) ---------- */

function getBrowserAIHost() {
  if (typeof self !== 'undefined' && self.LanguageModel && typeof self.LanguageModel.availability === 'function') {
    return { kind: 'standard', api: self.LanguageModel };
  }
  if (typeof self !== 'undefined' && self.ai && self.ai.languageModel && typeof self.ai.languageModel.capabilities === 'function') {
    return { kind: 'legacy', api: self.ai.languageModel };
  }
  return null;
}

// A deadline is independent of browser support for cancellation. Even if a model API
// ignores AbortSignal, the UI can return promptly and late sessions are destroyed.
export async function withDeadline(operation, timeoutMs, onTimeout = () => {}) {
  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(operation),
      new Promise((_,reject)=>{ timer=setTimeout(()=>{ try{onTimeout();}catch{}; reject(new Error('ai_timeout')); },timeoutMs); }),
    ]);
  } finally { clearTimeout(timer); }
}

let availabilityCache;
export async function detectBrowserAI({force=false}={}) {
  const host = getBrowserAIHost();
  if (!host) return { status:'unavailable',kind:null,label:'Not supported in this browser' };
  if(!force && availabilityCache && Date.now()-availabilityCache.at<30000) return availabilityCache.value;
  let value;
  try {
    if(host.kind==='standard'){
      const av=await withDeadline(()=>host.api.availability({
        expectedInputs:[{type:'text',languages:['en']}],
        expectedOutputs:[{type:'text',languages:['en']}],
      }),2500);
      value={status:['available','downloadable','downloading'].includes(av)?av:'unavailable',kind:'standard',raw:av};
    }else{
      const caps=await withDeadline(()=>host.api.capabilities(),2500);
      value={status:caps.available==='readily'?'available':caps.available==='after-download'?'downloadable':'unavailable',kind:'legacy',raw:caps.available};
    }
  }catch{value={status:'unavailable',kind:host.kind,label:'Availability check timed out or failed'};}
  availabilityCache={value,at:Date.now()};
  return value;
}

export async function askBrowserAI({ question, context, onProgress, timeoutMs = 8000 }) {
  const host = getBrowserAIHost();
  if (!host) throw new Error('browser_ai_unavailable');
  const controller = new AbortController();
  const systemPrompt = [
    "You are SmartAttend AI running privately on the user's device.",
    'Use only exact numbers in the Academic Snapshot. Do not invent percentages or GPA.',
    'Answer concisely in under 100 words.',
  ].join('\n');
  let session;
  const destroy = (s) => {try{s?.destroy?.();}catch{}};
  try {
    return await withDeadline(async()=>{
      if(host.kind==='standard'){
        session=await host.api.create({
          initialPrompts:[{role:'system',content:systemPrompt}],
          expectedInputs:[{type:'text',languages:['en']}],
          expectedOutputs:[{type:'text',languages:['en']}],
          signal:controller.signal,
          ...(typeof onProgress==='function'?{monitor(m){m.addEventListener('downloadprogress',e=>{
            if(controller.signal.aborted)return;
            onProgress(Math.min(100,Math.max(0,Math.round(e.total?e.loaded/e.total*100:(e.loaded||0)*100))));
          });}}:{}),
        });
      }else{session=await host.api.create({systemPrompt,signal:controller.signal});}
      if(controller.signal.aborted){destroy(session);session=null;throw new Error('ai_timeout');}
      const prompt=`Academic Snapshot:\n${JSON.stringify(context)}\n\nQuestion: ${question}`;
      const reply=await session.prompt(prompt,{signal:controller.signal});
      return {ok:true,reply:String(reply||'').trim(),source:'ondevice',model:'Chrome On-Device AI'};
    },timeoutMs,()=>controller.abort());
  } finally { destroy(session);session=null; }
}

/* ---------- Tier 2: Cloud Gemini via Cloudflare Worker Proxy ---------- */

export function normalizeApiUrl(raw) {
  try {
    const u = new URL(String(raw || '').trim());
    if (u.protocol !== 'https:' || !u.hostname.endsWith('.workers.dev') || u.username || u.password || u.port || u.search || u.hash || u.pathname !== '/') return '';
    return u.origin;
  } catch { return ''; }
}

export const CLOUD_TOPICS = Object.freeze({
  'test gemini connection': 'health',
  'general study planning': 'study_plan',
  'explain attendance calculations': 'attendance',
  'explain sgpa and cgpa': 'gpa',
  'general exam revision tips': 'exam_prep',
  'general task prioritization': 'task_planning',
});
export function cloudTopicFor(question) { const q = String(question || '').trim().toLowerCase(); return Object.hasOwn(CLOUD_TOPICS,q) ? CLOUD_TOPICS[q] : ''; }

export function getCooldownRemaining() {
  try {
    const until = Number(localStorage.getItem(COOLDOWN_KEY) || 0);
    const rem = Math.ceil((until - Date.now()) / 1000);
    return rem > 0 ? rem : 0;
  } catch { return 0; }
}

function setCooldown(seconds) {
  try {
    const until = Date.now() + Math.max(5, Math.min(3600, seconds)) * 1000;
    localStorage.setItem(COOLDOWN_KEY, String(until));
  } catch {}
}

export function getDailyUsage(today) {
  try {
    const raw = JSON.parse(localStorage.getItem(USAGE_KEY) || '{}');
    if (raw.day !== today) return { day: today, count: 0 };
    return { day: today, count: Number(raw.count) || 0 };
  } catch { return { day: today, count: 0 }; }
}

function bumpDailyUsage(today) {
  try {
    const u = getDailyUsage(today);
    u.count += 1;
    localStorage.setItem(USAGE_KEY, JSON.stringify(u));
    return u;
  } catch { return { day: today, count: 0 }; }
}

export async function checkCloudAI(apiUrl, idToken = '') {
  const base = normalizeApiUrl(apiUrl);
  const none = (status) => ({ status, configured: false, model: '', authRequired: true });
  if (!base) return none('unset');
  try {
    const res = await fetch(base+'/api/health', {cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000)});
    if (!res.ok) return none('error');
    const data = await res.json();
    if (data.authRequired !== true || data.privacyMode !== 'preset-only-v1') return none('unsafe');
    if (!data.configured) return none('disabled');
    if (!idToken) return none('sign_in');
    const check = await fetch(base+'/api/eligibility',{headers:{Authorization:'Bearer '+idToken},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000)});
    const result = await check.json().catch(()=>({}));
    if (!check.ok || result.eligible !== true) return none('ineligible');
    return {status:'ready',configured:true,model:data.model||'',authRequired:true};
  } catch { return none('offline'); }
}

export async function askCloudGemini({ apiUrl, topic, idToken, today }) {
  const base = normalizeApiUrl(apiUrl);
  if (!base || !idToken || !Object.values(CLOUD_TOPICS).includes(topic)) return {ok:false,error:'not_allowed',message:'Cloud AI requires an approved signed-in account and a predefined generic topic.'};
  const cooldown = getCooldownRemaining();
  if (cooldown > 0) return {ok:false,error:'quota_exhausted',message:'Cloud quota is cooling down. Local assistant remains available.'};
  try {
    const res = await fetch(base+'/api/chat',{
      method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+idToken},
      body:JSON.stringify({topic}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(16000)
    });
    const data=await res.json().catch(()=>({}));
    if(res.ok && data.ok && typeof data.reply==='string' && data.reply.trim()){
      bumpDailyUsage(today);
      return {ok:true,reply:data.reply,model:data.model||'Gemini',source:'gemini',cached:false};
    }
    if(res.status===429)setCooldown(Number(data.retryAfterSec)||60);
    return {ok:false,error:data.error||'upstream_error',message:data.message||'Cloud AI unavailable.'};
  }catch{return {ok:false,error:'offline',message:'Cloud AI unavailable. Local assistant remains available.'};}
}
