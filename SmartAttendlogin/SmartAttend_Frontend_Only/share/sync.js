// Sync across devices, on the free tier only.
//
// His conditions, 22 Dec: free only, no billing account ever, nothing that can upgrade itself to
// paid, and when the free quota runs out sync pauses and says so plainly instead of failing
// quietly or trying to buy capacity.
//
// Nothing here talks to the network by itself. The app hands in an adapter; until a Firebase
// project is configured the adapter reports "not configured" and the whole feature stays hidden.
// That is why this file is safe to ship before the project exists.
//
// The document shape is deliberately one document per student, holding the same save file the
// app already writes to the browser. One open is one read, one mark is one write, and the
// student's own device copy stays the working copy.

export const SYNC_VERSION = 2;   // v2 adds `rev`, the revision the write is based on
export const DOC_HARD_LIMIT = 1024 * 1024;      // Firestore refuses a document over 1 MiB
export const DOC_SAFE_LIMIT = 900 * 1024;       // stop well before that, with room for wrapping

export const COLLECTION = 'users';
// Which Firebase account this phone last synced with, so a second account is noticed rather than
// quietly starting a fresh copy beside the old one.
const UID_KEY = 'smartattend7.sync.uid';

// What the card in Settings says, in one place so the wording is not scattered through the UI.
export const COPY = {
  title: 'Sync across devices',
  signedOut: 'Sign in with Google to keep your attendance on more than one phone. Your records still live on this phone; sync keeps a copy so a new phone can pick them up.',
  signIn: 'Sign in with Google',
  signedIn: 'Sync is on. Changes are copied to your account and picked up on your other phones.',
  signOutAsk: 'Signing out stops sync on this phone. Your records stay here, and the copy in your account stays.',
  deleted: 'Cloud copy deleted. Records stay here.',
  pausedQuota: 'Sync is paused: the free daily limit is used up. Nothing is lost, your records are on this phone, and sync starts again by itself tomorrow.',
  pausedOffline: 'Sync is paused: no connection. Your records are on this phone and sync will catch up when you are back online.',
  pausedSize: 'Sync is paused: this save file has grown past what one synced record can hold. Your records are safe on this phone. Backup to a file still works.',
  pausedDenied: 'Sync is paused: the account was refused access. Sign in again to continue.',
  pausedOther: 'Sync is paused after a problem. Your records are safe on this phone.',
  pausedNotEnabled: 'Google sign-in is not switched on for this app yet. That is a setting in the app\u2019s Firebase project, not something on this phone.',
  silent: 'Sign-in did not start. Try the Google button again; if nothing happens, reload the page.',
  gisNoId: 'Google sign-in is not set up in this build yet, so this card cannot sign you in.',
  gisFailed: 'Google sign-in could not load on this page. Check your connection and reload. If it keeps happening, tell me.',
  cancelled: 'Google closed without signing you in. Tap the button again when you are ready.',
  noresult: 'Google did not come back with an account. Tap the button again; if nothing happens, reload the page.',
  pausedSwitched: 'That is a different Google account from the one this phone synced with before. Your records are still here and the earlier copy was not touched. Sign in with the account you used before, or tell me and I will look.',
  signing: 'Signing you in. This takes a moment.',
  pausedDeleted: 'The copy in your account was deleted. Sync stays paused so nothing is uploaded again until you turn it back on.',
  pausedDeletedElsewhere: 'The copy in your account was deleted on another phone. Sync stays paused here so it is not uploaded again until you turn it back on.',
  signedOutData: 'You are signed out. Your records stay on this phone and are not copied anywhere.',
  pausedReturn: 'Google sent you back without an account, so the sign-in did not finish. That is a problem with this app\u2019s sign-in setup, not with your phone. Try once more in Chrome; if it keeps happening, tell me.',
};

// Device-only fields never leave the phone: the account holds the save, not this phone's bookkeeping.
export function forDoc(st) {
  const out = { ...(st || {}) };
  delete out.syncBase; delete out.syncRev; delete out.syncUpdatedAt;
  return out;
}

// How big the save file is once wrapped in the document shape.
export function sizeOf(state) {
  try {
    const json = JSON.stringify({ v: SYNC_VERSION, updatedAt: 0, state });
    const bytes = new TextEncoder().encode(json).length; return { bytes, ok: bytes <= DOC_SAFE_LIMIT, hard: bytes > DOC_HARD_LIMIT };
  } catch (e) {
    return { bytes: 0, ok: false, hard: false };
  }
}

// Firestore and the network report failures as error codes. Map them to the four states the
// student can actually understand, and treat anything unknown as "paused", never as success.
export function mapError(err) {
  const code = String((err && (err.code || err.message)) || '').toLowerCase();
  if (code.includes('resource-exhausted') || code.includes('quota') || code.includes('429')) return 'quota';
  if (code.includes('operation-not-allowed') || code.includes('operation_not_allowed')) return 'notenabled';
  if (code.includes('permission-denied') || code.includes('unauthenticated') || code.includes('401') || code.includes('403')) return 'denied';
  if (code.includes('unavailable') || code.includes('offline') || code.includes('network') || code.includes('timeout')) return 'offline';
  return 'other';
}

// Concurrent edits must both survive. Last-write-wins on one document does not: two phones that
// each mark a different lecture from the same starting version would let whichever uploads second
// erase the other's morning. So every document carries `rev`, a write only lands if the revision
// it was based on is still current, and when it is not the two saves are merged instead of one
// being dropped. The merge is per record and per subject, which is the granularity a student
// actually edits at.

const same = (a, b) => { try { return JSON.stringify(a) === JSON.stringify(b); } catch (e) { return false; } };

// Union two maps (records, days) with local winning where local actually changed since base.
function mergeMap(base = {}, local = {}, remote = {}) {
  const out = { ...remote };
  for (const k of Object.keys(local)) {
    const changed = !same(local[k], base[k]);
    if (changed) out[k] = local[k];
  }
  for (const k of Object.keys(base)) if (!(k in local) && same(remote[k],base[k])) delete out[k];
  return out;
}

// Union two arrays of objects with an id, local winning on the same id.
function mergeList(base = [], local = [], remote = []) {
  const byId = new Map();
  for (const x of remote) if (x && x.id) byId.set(x.id, x);
  const baseById = new Map((base || []).filter(x => x && x.id).map(x => [x.id, x]));
  for (const x of local) {
    if (!x || !x.id) continue;
    const b = baseById.get(x.id);
    if (!b || !same(b, x)) byId.set(x.id, x);
  }
  for (const [id,b] of baseById) if (!local.some(x=>x && x.id===id) && same(byId.get(id),b)) byId.delete(id);
  // keep remote order, then anything only local added
  const order = [...remote.filter(x => x && x.id).map(x => x.id), ...local.filter(x => x && x.id && !byId.has(x.id)).map(x => x.id)];
  const seen = new Set();
  const out = [];
  for (const id of order) { if (seen.has(id)) continue; seen.add(id); if (byId.has(id)) if(byId.has(id)) out.push(byId.get(id)); }
  for (const [id, v] of byId) if (!seen.has(id)) out.push(v);
  return out;
}

export function mergeStates(base, local, remote) {
  const b = base || {}, l = local || {}, r = remote || {};
  const out = { ...r };
  out.records = mergeMap(b.records, l.records, r.records);
  out.days = mergeMap(b.days, l.days, r.days);
  out.subjects = mergeList(b.subjects, l.subjects, r.subjects);
  out.slots = mergeList(b.slots, l.slots, r.slots);
  // Scalars and settings: local wins where it changed, otherwise the account's value stands.
  for (const k of Object.keys(l)) {
    if (['records', 'days', 'subjects', 'slots'].includes(k)) continue;
    if (!same(l[k], b[k])) out[k] = l[k];
  }
  // These belong to this device, never to the account.
  for (const k of ['installId', 'syncBase', 'syncRev', 'syncUpdatedAt']) if (k in l) out[k] = l[k];
  return out;
}

// The one place that decides what to write. Returns the document and what happened, so the
// adapter can put it in a transaction and the tests can call it directly.
export function nextDoc({ remote, base, local, now }) {
  const localRev = Number(base && base.rev) || 0;
  const remoteRev = remote && remote.exists ? (Number(remote.rev) || 0) : 0;
  const localAt = Number(base && base.updatedAt) || 0;

  if (!remote || !remote.exists) {
    const at = Math.max(Number(now) || Date.now(), localAt + 1);
    return { action: 'push', doc: { v: SYNC_VERSION, rev: 1, updatedAt: at, state: local } };
  }
  if (remoteRev === localRev && remote.state) {
    // Nothing has moved since this phone last synced.
    if (same(local, remote.state)) return { action: 'noop', doc: null };
    const at = Math.max(Number(now) || Date.now(), Number(remote.updatedAt) + 1);
    return { action: 'push', doc: { v: SYNC_VERSION, rev: remoteRev + 1, updatedAt: at, state: local } };
  }
  // The account moved on and this phone changed nothing: just take the account's copy.
  if (base && base.state && same(local, base.state)) {
    return { action: 'pull', doc: null, state: remote.state };
  }
  // Both sides changed: merge rather than overwrite.
  const merged = mergeStates(base && base.state ? base.state : {}, local, remote.state || {});
  const at = Math.max(Number(now) || Date.now(), Number(remote.updatedAt) + 1);
  return { action: 'merge', doc: { v: SYNC_VERSION, rev: remoteRev + 1, updatedAt: at, state: merged }, merged };
}

// A tiny state machine around one adapter. Everything the UI needs is in `get()`.
export function createSync({ adapter, getState, applyState, getUpdatedAt = () => 0, setUpdatedAt = () => {}, getRev = () => 0, setRev = () => {}, getBase = () => null, setBase = () => {}, onChange, now = () => Date.now(), storage = null }) {
  const SNAP_KEY = 'smartattend7.sync.snapshot.v1';
  let status = 'idle';     // idle | syncing | ok | paused
  let reason = '';         // quota | offline | size | denied | other
  // The raw code from the last failure, kept so the card can show it instead of the app guessing.
  // It is the Firebase code, for example auth/operation-not-allowed, or a Firestore one.
  let lastCode = '';
  // Firebase's own words for the same failure. The code says what happened; the message says why.
  let lastMsg = '';
  let user = null;
  // True while `user` came from the device's own storage rather than from the SDK. Nothing may be
  // written to Firestore on a provisional answer.
  let provisional = false;
  // The card says when the phone last synced. Kept on the device so a fresh open can show the
  // real day and time before the pull returns, instead of a placeholder.
  let lastSyncAt = 0;
  try { const v = Number(storage && storage.getItem('smartattend7.lastsync')) || 0; if (v > 0) lastSyncAt = v; } catch (e) {}
  let busy = false;
  // One sign-in at a time. A phone can deliver a tap twice (its own click plus the app's touch
  // shim), and two popups cancel each other with auth/cancelled-popup-request.
  let signingIn = false;
  // Where Google's button is: '' before it is asked for, 'ready' once it is drawn, 'noid' when this
  // build has no client ID, 'failed' when the library could not load. The card says which.
  let gis = '';

  const emit = () => { try { onChange && onChange(get()); } catch (e) {} };
  const set = (s, r) => { status = s; reason = r || ''; emit(); };
  const note = (e) => {
    try {
      const c = String((e && (e.code || e.message)) || '').trim().slice(0, 80);
      const m = String((e && e.message) || '').trim().slice(0, 160);
      if (c) { lastCode = c; lastMsg = m; try { console.info('[SmartAttend] sync error', c, m); } catch (x) {} }
    } catch (x) {}
  };

  function get() {
    return {
      configured: !!(adapter && adapter.isConfigured && adapter.isConfigured()),
      syncEnabled: !!(adapter && adapter.canSync && adapter.canSync()),
      status, reason, busy,
      user: user ? { uid: user.uid, email: user.email || '' } : null,
      // True while the account came from this device's own storage and the SDK has not confirmed
      // it yet. The screen uses it to stay quiet instead of asking someone to sign in who already is.
      provisional,
      lastSyncAt,
      code: lastCode,
      message: lastMsg,
      signingIn,
      gis,
      copy: COPY,
    };
  }

  async function refreshUser() {
    if (!adapter || !adapter.currentUser) return null;
    const wasUid = (user && user.uid) || '';
    user = adapter.currentUser() || null;
    provisional = false;
    // The strip that asks people to sign in is drawn from this user, and the auth state arrives
    // after the first paint. Without this the strip stayed on screen on a phone that was already
    // signed in, until something else happened to redraw the page.
    if (((user && user.uid) || '') !== wasUid) emit();
    // The page Google sends the browser back to carries Firebase's parameters. When the SDK finds
    // no account there, the return leg broke. Saying so is the difference between a dead end and a
    // report, and the code underneath it is whatever the SDK threw, kept instead of discarded.
    if (!user && adapter.returnBroke && adapter.returnBroke()) {
      const p = adapter.returnProblem && adapter.returnProblem();
      if (p && p.code) { lastCode = p.code; lastMsg = p.message || ''; }
      set('paused', 'return');
    }
    return user;
  }

  // Draws Google's button into the card after a render. The widget is an iframe Google owns, so it
  // cannot be part of the HTML string. A failure becomes a state the card can show, never a silence.
  let mounting = false;
  let pendingMount = null;
  async function mountGoogleButton(el, theme) {
    if (!el) return;
    // A theme switch can land while the first draw is still loading. Queue it rather than dropping it,
    // or the card keeps the previous theme's button.
    if (mounting) { pendingMount = { el, theme }; return; }
    // The button looks the same in both themes now, so a slot that already holds one is done: a theme
    // switch must not tear it down and draw it again.
    if (el.dataset.mounted === '1') return;
    if (!adapter || !adapter.mountGoogleButton) { if (gis !== 'noid') { gis = 'noid'; emit(); } return; }
    mounting = true;
    let r;
    try { r = await adapter.mountGoogleButton(el, (token) => { if (token) signInWithGoogle(token); else set('idle', 'cancelled'); }, theme); }
    catch (e) { r = { ok: false, reason: 'load', code: String((e && e.code) || ''), message: String((e && e.message) || '') }; }
    mounting = false;
    const queued = pendingMount; pendingMount = null;
    if (r && r.ok) { el.dataset.mounted = '1'; el.dataset.gisTheme = theme || ''; gis = 'ready'; watchGoogleTap(); if (queued) mountGoogleButton(queued.el, queued.theme); return; }
    gis = (r && r.reason === 'no-client-id') ? 'noid' : 'failed';
    if (r && r.code) { lastCode = r.code; lastMsg = r.message || ''; }
    if (queued) mountGoogleButton(queued.el, queued.theme);
    emit();
  }

  // Google's button is an iframe we cannot listen to, so a tap that opens its chooser is only
  // visible to us as this page losing focus. When focus comes back and neither a credential nor a
  // dismissal followed, the card says so. That is the one case that used to look like a dead button.
  let focusWatch = 0;
  function watchGoogleTap() {
    const onBlur = () => {
      const onFocus = () => {
        try { window.removeEventListener('focus', onFocus); } catch (e) {}
        clearTimeout(focusWatch);
        focusWatch = setTimeout(() => {
          const g = get();
          if (!g.user && !g.signingIn && g.status !== 'paused' && g.reason !== 'cancelled') set('idle', 'noresult');
        }, 4000);
      };
      try { window.addEventListener('focus', onFocus, { once: true }); } catch (e) {}
    };
    try { window.addEventListener('blur', onBlur, { once: true }); } catch (e) {}
  }

  // The token Google's button handed back, exchanged for a Firebase session. There is no popup and
  // no redirect left to leave the button dead, and the guard below still covers a slow exchange.
  async function signInWithGoogle(idToken) {
    if (!adapter || !adapter.isConfigured || !adapter.isConfigured()) return { ok: false, reason: 'not-configured' };
    if (!idToken) { set('idle', 'silent'); return { ok: false, reason: 'no-token' }; }
    if (signingIn) return { ok: false, reason: 'busy' };
    signingIn = true;
    set('signing');
    const guard = setTimeout(() => { signingIn = false; set('idle', 'silent'); }, 15000);
    try {
      const u = await adapter.signInWithGoogleIdToken(idToken);
      user = u; provisional = false;
      lastCode = ''; lastMsg = '';
      if (adapter.canSync && !adapter.canSync()) {
        set('idle');
        return {ok:true,user:{uid:u.uid,email:u.email || ''}};
      }
      // The account this phone last synced with. A different uid means a different Firebase user,
      // so the earlier copy would be left behind under its own document and this phone would start
      // a second one. That is worth a sentence, not a silent fresh start.
      let prev = '';
      try { prev = (storage && storage.getItem(UID_KEY)) || ''; } catch (e) {}
      if (prev && prev !== u.uid) { set('paused', 'switched'); return { ok: true, switched: true, user: { uid: u.uid, email: u.email || '' } }; }
      try { if (storage) storage.setItem(UID_KEY, u.uid); } catch (e) {}
      set('idle');
      await syncNow();
      return { ok: true, user: { uid: u.uid, email: u.email || '' } };
    } catch (e) {
      note(e);
      const r = mapError(e);
      set('paused', r === 'other' ? 'other' : r);
      return { ok: false, reason: r };
    } finally {
      clearTimeout(guard);
      signingIn = false;
    }
  }

  async function signOut() {
    try { if (adapter && adapter.signOut) await adapter.signOut(); } catch (e) { return {ok:false,reason:mapError(e)}; }
    provisional = false;
    user = null;
    set('idle');
    return { ok: true };
  }

  // One reconciliation pass. Safe to call on every open and after every save. The write goes
  // through a transaction so two phones cannot both "win" and lose each other's morning.
  async function syncNow(opts) {
    const resume = !!(opts && opts.resume);
    // A provisional session must never write. The real auth state replaces it before any sync.
    if (provisional) return { ok: false, reason: 'provisional' };
    if (busy) return { ok: false, reason: 'busy' };
    if (!adapter || !adapter.isConfigured || !adapter.isConfigured()) return { ok: false, reason: 'not-configured' };
    if (!user) await refreshUser();
    if (!user) { set('idle'); return { ok: false, reason: 'signed-out' }; }
    if (adapter.canSync && !adapter.canSync()) { set('idle'); return {ok:true,action:'auth-only'}; }
    try { const prev = storage && storage.getItem(UID_KEY); if(prev && prev !== user.uid) {set('paused','switched');return {ok:false,reason:'switched'};} if(storage && !prev) storage.setItem(UID_KEY,user.uid); } catch {set('paused','other');return {ok:false,reason:'storage'};}
    const local = forDoc(getState());
    const size = sizeOf(local);
    if (!size.ok) { set('paused', 'size'); return { ok: false, reason: 'size' }; }
    const base = { rev: Number(getRev()) || 0, updatedAt: Number(getUpdatedAt()) || 0, state: getBase() ? forDoc(getBase()) : null };
    busy = true; set('syncing');
    let action = 'noop', merged = null, pulled = null;
    try {
      await adapter.transact(user.uid, (seen) => {
        const remote = seen && seen.remote !== undefined ? seen.remote : seen;
        const tomb = (seen && seen.tombstone) || null;
        // A deletion somewhere else is final until this phone explicitly turns sync back on.
        // Without this, a phone that was offline when the copy was deleted would put it straight
        // back on the next sync, which would make the delete promise false.
        if (tomb && !resume) { action = 'deleted-elsewhere'; return {}; }
        const d = nextDoc({ remote, base, local, now: Date.now() });
        action = d.action;
        merged = d.merged || null;
        pulled = d.state || null;
        return { doc: d.doc, tombstone: tomb ? 'clear' : null };
      });
      if (action === 'deleted-elsewhere') { busy = false; set('paused', 'deletedElsewhere'); return { ok: false, reason: 'deletedElsewhere' }; }
      const at = Date.now();
      const snap = () => { try { if (storage) storage.setItem(SNAP_KEY, JSON.stringify(getState())); } catch (e) {} };
      if (action === 'push') {
        setRev(base.rev + 1); setUpdatedAt(at); setBase(local);
      } else if (action === 'merge') {
        snap(); applyState(merged); setRev(base.rev + 1); setUpdatedAt(at); setBase(forDoc(merged));
      } else if (action === 'pull' && pulled) {
        snap(); applyState(pulled); setRev(base.rev + 1); setUpdatedAt(at); setBase(forDoc(pulled));
      }
      busy = false; lastSyncAt = now(); lastCode = ''; set('ok');
      try { if (storage) storage.setItem('smartattend7.lastsync', String(lastSyncAt)); } catch (e) {}
      return { ok: true, action };
    } catch (e) {
      busy = false;
      note(e);
      const r = mapError(e);
      set('paused', r);
      return { ok: false, reason: r };
    }
  }

  // Remove this student's copy from their account. Their phone keeps its records; only the
  // cloud copy goes. The next sync then starts from revision 1 with nothing on the server.
  async function removeRemote() {
    if (!adapter || !adapter.isConfigured || !adapter.isConfigured()) return { ok: false, reason: 'not-configured' };
    if (!user) await refreshUser();
    if (!user) return { ok: false, reason: 'signed-out' };
    if (busy) return { ok: false, reason: 'busy' };
    if(adapter.canSync && !adapter.canSync()) return {ok:false,reason:'sync_disabled'};
    try { const prev = storage && storage.getItem(UID_KEY); if(prev && prev !== user.uid) return {ok:false,reason:'switched'}; } catch{return {ok:false,reason:'storage'};}
    busy = true; set('syncing');
    try {
      await adapter.transact(user.uid, () => ({ deleteDoc: true, tombstone: 'set', tombstoneData: { v: 1, deletedAt: Date.now() } }));
      setRev(0); setUpdatedAt(0); setBase(null); lastSyncAt = 0;
      try { if (storage) storage.removeItem('smartattend7.lastsync'); } catch (e) {}
      // Stay paused, so the next automatic sync cannot quietly re-upload what was just deleted.
      busy = false; set('paused', 'deleted');
      return { ok: true };
    } catch (e) {
      busy = false;
      note(e);
      const r = mapError(e);
      set('paused', r);
      return { ok: false, reason: r };
    }
  }

  // The last local copy taken before a pull replaced it. Used by the "undo" path in Settings.
  function lastSnapshot() {
    try { const raw = storage && storage.getItem(SNAP_KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  function clearSnapshot() { try { if (storage) storage.removeItem(SNAP_KEY); } catch (e) {} }

  // Ask the device, not the network, whether someone is signed in here. Used once at start so the
  // SDK is only fetched for phones that actually have a session. The answer is provisional.
  async function probeSession() {
    if (!adapter || !adapter.probeSession) return false;
    try {
      const u = await adapter.probeSession();
      if (!u || !u.uid) return false;
      user = u; provisional = true; emit();
      return true;
    } catch (e) { return false; }
  }

  // Opening the app on a phone that already holds a session must pull once, otherwise the copy
  // never refreshes and the card has no sync time to show. The probe's answer is provisional and
  // may not sync, so this waits for the SDK's own auth state first, then runs the same pass.
  async function pullOnOpen() {
    if (!adapter) return { ok: false, reason: 'no-adapter' };
    if (!adapter.isConfigured || !adapter.isConfigured()) return { ok: false, reason: 'not-configured' };
    // Ask the SDK itself who is signed in. If it cannot answer, the provisional answer from the
    // probe stands and nothing syncs: a phone that is signed in must never be wiped to signed-out
    // because the SDK failed to load.
    let u = null;
    if (adapter.ready) { try { u = await adapter.ready(); } catch (e) { u = null; } }
    if (!u || !u.uid) return { ok: false, reason: 'unconfirmed' };
    user = u; provisional = false; emit();
    return syncNow();
  }

  return { get, mountGoogleButton, signInWithGoogle, signOut, syncNow, removeRemote, refreshUser, lastSnapshot, clearSnapshot, set, probeSession, pullOnOpen };
}
