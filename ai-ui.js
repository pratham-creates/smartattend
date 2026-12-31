// SmartAttend AI — the assistant sheet.
// Chat, Tasks and Settings. Answers and commands come from the local engine (ai-engine.js and
// ai-actions.js) with no network; the optional on-device model is still on the phone.
// Wrapped in ph-no-capture so analytics never records what a student types about their attendance.
import * as L from './logic.js';
import { buildAcademicContext, answerLocally, detectBrowserAI, askBrowserAI, exampleSubject, askCloud, cloudConfigured, cloudHost, getDailyUsage, getCooldownRemaining } from './ai-engine.js';
import { resolveSubject } from './ai-actions.js';

const CHAT_KEY = 'smartattend.ai.chat.v1';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const SVG = {
  spark: '<path d="M12 3l1.7 4.8L18.5 9.5l-4.8 1.7L12 16l-1.7-4.8L5.5 9.5l4.8-1.7z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  send: '<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
};
const ic = (name, size = 18) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG[name]}</svg>`;

function loadMessages() {
  try {
    const arr = JSON.parse(sessionStorage.getItem(CHAT_KEY) || '[]');
    return Array.isArray(arr) ? arr.slice(-40) : [];
  } catch { return []; }
}
function saveMessages(msgs) {
  try { sessionStorage.setItem(CHAT_KEY, JSON.stringify(msgs.slice(-40))); } catch {}
}

// Minimal safe markdown: everything is escaped first, then bold and code are added back.
function renderMarkdown(text) {
  const escaped = esc(text || '');
  const out = [];
  let inList = false;
  const inline = (s) => s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
  for (const raw of escaped.split('\n')) {
    const line = raw.trim();
    if (!line) { if (inList) { out.push('</ul>'); inList = false; } continue; }
    if (/^[-*•]\s+/.test(line)) {
      if (!inList) { out.push('<ul>'); inList = true; }
      out.push(`<li>${inline(line.replace(/^[-*•]\s+/, ''))}</li>`);
    } else {
      if (inList) { out.push('</ul>'); inList = false; }
      out.push(`<p>${inline(line)}</p>`);
    }
  }
  if (inList) out.push('</ul>');
  return out.join('') || '<p></p>';
}

const STARTER_CHIPS = ['Can I skip tomorrow?', 'Today\'s classes', 'Lowest subject', 'Overall attendance'];
const dmy = (d) => (!d ? '' : `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`);

export function openAssistant({ getState, getSubjects, today, onStateChange, isSampleMode }) {
  const existing = document.querySelector('dialog.sa-ai-dlg');
  if (existing) existing.remove();

  let messages = loadMessages();
  let busy = false;
  let browserAI = { status: 'checking' };
  let statusNote = '';
  let tab = 'chat'; // chat | tasks | settings

  const stateNow = () => getState();
  const subsNow = () => getSubjects();
  // Tasks live in the app's own save. Older saves and restored backups may not have the field.
  const tasksNow = () => { const s = stateNow(); return Array.isArray(s.tasks) ? s.tasks : []; };
  const openCount = () => tasksNow().filter((t) => t && !t.done).length;
  // Picked once, when the sheet opens, so the example never changes while the student is typing.
  const EXAMPLE = `mark ${exampleSubject(subsNow())} present today at 1pm`;

  function introMessage() {
    const { local } = buildAcademicContext(stateNow(), subsNow(), today);
    return {
      role: 'bot',
      text: local.overall.conducted > 0
        ? `Hi. You are at **${local.overall.pct}%** overall, target ${local.target}%.\nTell me a lecture and I will mark it: \`${EXAMPLE}\`. Or ask: can I skip tomorrow, lowest subject, today's classes.`
        : `Hi. Mark your first lecture by telling me: \`${EXAMPLE}\`. I can also answer can I skip tomorrow, today's classes, lowest subject, and your marks and SGPA.`,
      source: 'local',
      suggestions: STARTER_CHIPS,
      at: Date.now(),
    };
  }
  if (!messages.length) messages = [introMessage()];

  const dlg = document.createElement('dialog');
  dlg.className = 'sa-ai-dlg ph-no-capture ph-mask';
  dlg.setAttribute('aria-label', 'SmartAttend AI assistant');
  const appRoot = document.querySelector('.sa');
  if (appRoot && appRoot.dataset.theme) dlg.dataset.theme = appRoot.dataset.theme;

  const statusText = () => (cloudConfigured()
    ? { dot: 'ok', text: 'Local first · general questions go to cloud' }
    : browserAI.status === 'available'
      ? { dot: 'ok', text: 'Local engine + on-device model · 0 API calls' }
      : { dot: 'local', text: 'Local engine · 0 API calls' });

  function paintHeader() {
    const el = dlg.querySelector('.sa-ai-status');
    if (!el) return;
    const st = statusText();
    el.innerHTML = `<i class="sa-ai-dot ${st.dot}"></i>${esc(st.text)}`;
  }

  function paintTabs() {
    const bar = dlg.querySelector('.sa-ai-tabs');
    if (!bar) return;
    const n = openCount();
    const tabs = [['chat', 'Chat', ''], ['tasks', 'Tasks', n ? `<span class="sa-ai-badge">${n}</span>` : ''], ['settings', 'Settings', '']];
    bar.innerHTML = tabs.map(([k, label, badge]) => `<button type="button" class="sa-ai-tab" role="tab" aria-selected="${tab === k}" data-ai-act="tab" data-v="${k}">${label}${badge}</button>`).join('');
  }

  function paintBody() {
    const body = dlg.querySelector('.sa-ai-body');
    const foot = dlg.querySelector('.sa-ai-foot');
    if (!body || !foot) return;
    body.innerHTML = tab === 'chat' ? chatBody() : tab === 'tasks' ? tasksBody() : settingsBody();
    foot.hidden = tab !== 'chat';
    const scroller = body;
    scroller.scrollTop = scroller.scrollHeight;
  }

  function chatBody() {
    const sample = isSampleMode && isSampleMode()
      ? '<div class="sa-ai-banner warn"><span>You are in <b>sample data</b>. A mark here changes the sample, not your records.</span></div>'
      : '';
    const note = statusNote ? `<div class="sa-ai-banner"><span>${esc(statusNote)}</span><button type="button" data-ai-act="dismissNote">Hide</button></div>` : '';
    const lastIdx = messages.length - 1;
    const msgHtml = messages.map((m, i) => {
      const isUser = m.role === 'user';
      const chips = (!isUser && i === lastIdx && Array.isArray(m.suggestions) && m.suggestions.length && !busy)
        ? `<div class="sa-ai-chips">${m.suggestions.map((c) => `<button type="button" class="sa-ai-chip" data-ai-act="chip" data-q="${esc(c)}">${esc(c)}</button>`).join('')}</div>`
        : '';
      return `<div class="sa-ai-msg ${isUser ? 'user' : 'bot'}">
        <div class="sa-ai-bubble">${renderMarkdown(m.text)}</div>
        ${chips}
      </div>`;
    }).join('');
    const typing = busy ? '<div class="sa-ai-msg bot"><div class="sa-ai-typing" aria-label="Thinking"><i></i><i></i><i></i></div></div>' : '';
    return `<div data-ai-notes>${sample}${note}</div><div class="sa-ai-msgs">${msgHtml}${typing}</div>`;
  }

  function tasksBody() {
    const subs = subsNow();
    const tasks = [...tasksNow()].sort((a, b) => Number(!!a.done) - Number(!!b.done) || String(a.due || '9999').localeCompare(String(b.due || '9999')));
    const form = `<form class="sa-ai-task-form" data-ai-form="task">
      <label class="sa-ai-lbl" for="sa-ai-task-title">New task</label>
      <input id="sa-ai-task-title" class="sa-ai-input" name="title" placeholder="e.g. Submit DBMS assignment" maxlength="120" required autocomplete="off">
      <div class="sa-ai-task-row2">
        <select class="sa-ai-input" name="subjectId" aria-label="Subject">
          <option value="">Any subject</option>
          ${subs.map((x) => `<option value="${esc(x.id)}">${esc(x.shortName || x.name)}</option>`).join('')}
        </select>
        <input class="sa-ai-input" name="due" placeholder="dd/mm/yyyy" inputmode="numeric" maxlength="10" aria-label="Due date, dd/mm/yyyy" autocomplete="off">
      </div>
      <button type="submit" class="sa-ai-btn-primary">Add task</button>
    </form>`;
    if (!tasks.length) {
      return `${form}<p class="sa-ai-empty">No tasks yet. Add an assignment, a lab record or exam prep above.</p>`;
    }
    const rows = tasks.map((t) => {
      const sub = subs.find((x) => x.id === t.subjectId);
      const overdue = !t.done && t.due && t.due < today;
      const meta = [sub ? (sub.shortName || sub.name) : '', t.due ? (overdue ? `Overdue · ${dmy(t.due)}` : `Due ${dmy(t.due)}`) : 'No due date'].filter(Boolean).map(esc).join(' · ');
      return `<div class="sa-ai-task ${t.done ? 'done' : ''}">
        <button type="button" class="sa-ai-chk" data-ai-act="toggleTask" data-id="${esc(t.id)}" aria-label="${t.done ? 'Mark not done' : 'Mark done'}" aria-pressed="${!!t.done}">${t.done ? ic('check', 14) : ''}</button>
        <div class="sa-ai-task-main">
          <div class="sa-ai-task-title">${esc(t.title)}</div>
          <div class="sa-ai-task-sub ${overdue ? 'overdue' : ''}">${meta}</div>
        </div>
        <button type="button" class="sa-ai-del" data-ai-act="delTask" data-id="${esc(t.id)}" aria-label="Delete task">${ic('trash', 17)}</button>
      </div>`;
    }).join('');
    return `${form}<div class="sa-ai-tasks">${rows}</div>`;
  }

  function settingsBody() {
    const model = browserAI.status === 'available' ? 'Ready' : 'Not available here';
    const calls = getDailyUsage(today).count;
    const cd = getCooldownRemaining();
    const cloudOn = cloudConfigured();
    return `<div class="sa-ai-setcard">
      <div class="sa-ai-kv"><span>Your records</span><b>Local · 0 API calls</b></div>
      <div class="sa-ai-kv"><span>General questions</span><b>${cloudOn ? `Cloud · ${esc(cloudHost())}` : 'Off'}</b></div>
      ${cloudOn ? `<div class="sa-ai-kv"><span>Cloud questions today</span><b>${calls}${cd > 0 ? ` · paused ${cd}s` : ''}</b></div>` : ''}
      <div class="sa-ai-kv"><span>On-device model</span><b>${esc(model)}</b></div>
    </div>
    <p class="sa-ai-note">Your attendance, subjects, marks, SGPA and timetable are answered on this phone and never sent anywhere. Only a general question the local engine does not recognise, and that names none of your subjects, is sent to the cloud endpoint above.</p>
    <button type="button" class="sa-ai-clear-row" data-ai-act="clearChat">${ic('trash', 17)}Clear chat history</button>`;
  }

  function buildShell() {
    dlg.innerHTML = `
      <header class="sa-ai-head">
        <div class="sa-ai-brand">
          <span class="sa-ai-ico">${ic('spark', 18)}</span>
          <div class="sa-ai-title">
            <b>SmartAttend AI</b>
            <span class="sa-ai-status"></span>
          </div>
        </div>
        <div class="sa-ai-head-acts">
          <button type="button" class="sa-ai-ibtn sa-ai-clear" data-ai-act="clearChat" aria-label="Clear this chat">${ic('trash', 17)}</button>
          <button type="button" class="sa-ai-ibtn" data-ai-act="close" aria-label="Close">${ic('close', 18)}</button>
        </div>
      </header>
      <div class="sa-ai-tabs" role="tablist"></div>
      <div class="sa-ai-body" data-ai-scroll></div>
      <footer class="sa-ai-foot">
        <form class="sa-ai-form" data-ai-form="chat">
          <div class="sa-ai-field is-empty">
            <textarea class="sa-ai-input" name="q" rows="1" placeholder=" " maxlength="500" aria-label="Message SmartAttend AI"></textarea>
            <span class="sa-ai-ph" aria-hidden="true"><i>e.g.,</i> ${esc(EXAMPLE)}</span>
          </div>
          <button type="submit" class="sa-ai-send" aria-label="Send">${ic('send', 18)}</button>
        </form>
      </footer>`;
    paintHeader();
    paintTabs();
    paintBody();
  }

  // A mark is written through the same functions the buttons use: setDayPlan for a one-off lecture,
  // then setStatus for the mark itself. Nothing is written anywhere else.
  function applyLocalAction(action) {
    if (!action || action.type !== 'mark') return 0;
    const s = stateNow();
    if (Array.isArray(action.entries)) L.setDayPlan(s, action.date, action.entries);
    let n = 0;
    for (const m of action.marks || []) {
      const lec = L.lecturesOn(s, action.date).find((l) => l.subjectId === m.subjectId && (l.start || '') === (m.start || ''));
      if (!lec) continue;
      L.setStatus(s, lec, m.status);
      n += 1;
    }
    if (n && typeof onStateChange === 'function') onStateChange();
    return n;
  }

  function saveTasks() {
    const s = stateNow();
    if (!Array.isArray(s.tasks)) s.tasks = [];
    if (typeof onStateChange === 'function') onStateChange();
  }

  async function handleQuestion(rawQ) {
    const question = String(rawQ || '').trim();
    if (!question || busy) return;
    statusNote = '';
    messages.push({ role: 'user', text: question, at: Date.now() });
    saveMessages(messages);
    paintBody();

    const ctx = buildAcademicContext(stateNow(), subsNow(), today, { includeSubjectNames: true });
    const localRes = answerLocally(question, ctx.local, stateNow(), subsNow(), today);
    if (localRes.handled) {
      applyLocalAction(localRes.action);
      messages.push({ role: 'bot', text: localRes.reply, source: 'local', suggestions: localRes.suggestions || [], at: Date.now() });
      saveMessages(messages);
      paintBody();
      return;
    }

    busy = true;
    paintBody();
    if (browserAI.status === 'available') {
      try {
        const res = await askBrowserAI({ question, context: ctx.cloud });
        if (res.ok && res.reply) {
          messages.push({ role: 'bot', text: res.reply, source: 'ondevice', suggestions: STARTER_CHIPS, at: Date.now() });
          saveMessages(messages);
          busy = false;
          paintBody();
          return;
        }
      } catch {
        statusNote = 'The on-device model did not answer in time, so here is your own snapshot instead.';
      }
    }

    // Cloud, only for a question the local engine did not recognise and that names no subject of
    // the student's: nothing about their own records leaves the phone.
    if (cloudConfigured() && !(isSampleMode && isSampleMode()) && !resolveSubject(question, subsNow()).subject) {
      const res = await askCloud(question, { today });
      if (res.ok && res.reply) {
        messages.push({ role: 'bot', text: res.reply, source: 'cloud', suggestions: STARTER_CHIPS, at: Date.now() });
        saveMessages(messages);
        busy = false;
        paintBody();
        return;
      }
      statusNote = res.error === 'cooldown'
        ? 'Cloud is paused for a moment. Here is your own snapshot instead.'
        : 'Cloud did not answer, so here is your own snapshot instead.';
    }

    const o = ctx.local.overall;
    const below = ctx.local.subjects.filter((x) => x.belowTarget);
    const fallback = o.conducted > 0
      ? `Here is your snapshot right now:\n- Overall: **${o.pct}%** (${o.attended}/${o.conducted}, target ${ctx.local.target}%)\n- ${o.pct >= ctx.local.target - L.EPS ? `Safe to skip **${o.safeToSkip}**` : `Attend the next **${o.mustAttend === Infinity ? 'not reachable' : o.mustAttend}** in a row`}\n- Subjects below target: **${below.length}**\n\nTo mark a lecture, name it and the time: \`${EXAMPLE}\`.`
      : `No attendance is marked yet. Tell me a lecture and I will mark it: \`${EXAMPLE}\`.`;
    messages.push({ role: 'bot', text: fallback, source: 'local', suggestions: STARTER_CHIPS, at: Date.now() });
    saveMessages(messages);
    busy = false;
    paintBody();
  }

  dlg.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-ai-act]');
    if (!el) return;
    const act = el.dataset.aiAct;
    if (act === 'close') { dlg.close(); return; }
    if (act === 'tab') { tab = el.dataset.v; paintTabs(); paintBody(); return; }
    if (act === 'dismissNote') { statusNote = ''; paintBody(); return; }
    if (act === 'clearChat') { messages = [introMessage()]; saveMessages(messages); statusNote = ''; tab = 'chat'; paintTabs(); paintBody(); return; }
    if (act === 'chip') { await handleQuestion(el.dataset.q || ''); return; }
    if (act === 'toggleTask') {
      const t = tasksNow().find((x) => x.id === el.dataset.id);
      if (t) { t.done = !t.done; saveTasks(); paintTabs(); paintBody(); }
      return;
    }
    if (act === 'delTask') {
      const s = stateNow();
      s.tasks = tasksNow().filter((x) => x.id !== el.dataset.id);
      saveTasks(); paintTabs(); paintBody();
      return;
    }
  });

  dlg.addEventListener('input', (e) => {
    const el = e.target;
    if (el.matches('textarea.sa-ai-input')) {
      el.style.height = 'auto';
      el.style.height = `${Math.min(112, el.scrollHeight)}px`;
      const field = el.closest('.sa-ai-field');
      if (field) field.classList.toggle('is-empty', !el.value);
    }
  });

  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && e.target.matches('textarea.sa-ai-input')) {
      e.preventDefault();
      const form = e.target.closest('form');
      if (form) form.requestSubmit();
    }
  });

  dlg.addEventListener('submit', async (e) => {
    const form = e.target.closest('[data-ai-form]');
    if (!form) return;
    e.preventDefault();
    const kind = form.dataset.aiForm;
    if (kind === 'chat') {
      const ta = form.querySelector('textarea[name=q]');
      const q = ta ? ta.value.trim() : '';
      if (!q || busy) return;
      if (ta) { ta.value = ''; ta.style.height = 'auto'; const field = ta.closest('.sa-ai-field'); if (field) field.classList.add('is-empty'); }
      await handleQuestion(q);
      return;
    }
    if (kind === 'task') {
      const fd = new FormData(form);
      const title = String(fd.get('title') || '').trim().slice(0, 120);
      const dueRaw = String(fd.get('due') || '').trim();
      const m = dueRaw.match(/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?$/);
      const due = m ? `${m[3] ? (m[3].length === 2 ? '20' + m[3] : m[3]) : today.slice(0, 4)}-${L.pad(+m[2])}-${L.pad(+m[1])}` : '';
      if (!title) return;
      const s = stateNow();
      if (!Array.isArray(s.tasks)) s.tasks = [];
      s.tasks.push({
        id: L.uid(),
        title,
        subjectId: String(fd.get('subjectId') || ''),
        due,
        done: false,
        createdAt: Date.now(),
      });
      saveTasks();
      paintTabs();
      paintBody();
    }
  });

  const syncTheme = () => {
    const sa = document.querySelector('.sa');
    if (sa && sa.dataset.theme) dlg.dataset.theme = sa.dataset.theme;
  };
  const themeObs = new MutationObserver(syncTheme);
  if (appRoot) themeObs.observe(appRoot, { attributes: true, attributeFilter: ['data-theme'] });
  syncTheme();

  dlg.addEventListener('close', () => { themeObs.disconnect(); dlg.remove(); });
  dlg.addEventListener('click', (e) => { e.stopPropagation(); if (e.target === dlg) dlg.close(); });

  document.body.appendChild(dlg);
  buildShell();
  try { dlg.showModal(); } catch { dlg.setAttribute('open', ''); }
  /* No autofocus: the example stays readable and the keyboard does not jump up over the sheet. */
  detectBrowserAI().then((r) => { browserAI = r; paintHeader(); if (tab === 'settings') paintBody(); }).catch(() => {});
}
