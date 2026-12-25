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

// What the card in Settings says, in one place so the wording is not scattered through the UI.
export const COPY = {
  title: 'Sync across devices',
  signedOut: 'Sign in with Google to keep your attendance on more than one phone. Your records still live on this phone; sync keeps a copy so a new phone can pick them up.',
  signIn: 'Sign in with Google',
  signedIn: 'Sync is on. Changes are copied to your account and picked up on your other phones.',
  offNote: 'Signing out stops sync on this phone. Your records stay here, and the copy in your account stays too until you delete it.',
  deleteBtn: 'Delete my synced copy',
  deleteWhat: 'This removes the copy in your Google account. Your records on this phone stay. It cannot be undone.',
  deleted: 'Cloud copy deleted. Records stay here.',
  pausedQuota: 'Sync is paused: the free daily limit is used up. Nothing is lost, your records are on this phone, and sync starts again by itself tomorrow.',
  pausedOffline: 'Sync is paused: no connection. Your records are on this phone and sync will catch up when you are back online.',
  pausedSize: 'Sync is paused: this save file has grown past what one synced record can hold. Your records are safe on this phone. Backup to a file still works.',
  pausedDenied: 'Sync is paused: the account was refused access. Sign in again to continue.',
  pausedOther: 'Sync is paused after a problem. Your records are safe on this phone.',
  pausedNotEnabled: 'Google sign-in is not switched on for this app yet. That is a setting in the app\u2019s Firebase project, not something on this phone.',
  warming: 'Getting sign-in ready. Tap Sign in with Google once more in a moment.',
  silent: 'Sign-in did not start. Tap Sign in with Google again, or open the site in Chrome and try there.',
  handoff: 'Opening Chrome to finish signing in. Come back to the app when you are done; it picks the account up by itself.',
  signing: 'Waiting for Google. If nothing opens, close it and tap again.',
  pausedDeleted: 'The copy in your account was deleted. Sync stays paused so nothing is uploaded again until you turn it back on.',
  pausedDeletedElsewhere: 'The copy in your account was deleted on another phone. Sync stays paused here so it is not uploaded again until you turn it back on.',
  signedOutData: 'You are signed out. Your records stay on this phone and are not copied anywhere.',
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
    return { bytes: json.length, ok: json.length <= DOC_SAFE_LIMIT, hard: json.length > DOC_HARD_LIMIT };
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
    if (changed || !(k in remote)) out[k] = local[k];
  }
  for (const k of Object.keys(base)) if (!(k in local) && !(k in remote)) delete out[k];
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
    if (!b || !same(b, x) || !byId.has(x.id)) byId.set(x.id, x);
  }
  // keep remote order, then anything only local added
  const order = [...remote.filter(x => x && x.id).map(x => x.id), ...local.filter(x => x && x.id && !byId.has(x.id)).map(x => x.id)];
  const seen = new Set();
  const out = [];
  for (const id of order) { if (seen.has(id)) continue; seen.add(id); if (byId.has(id)) out.push(byId.get(id)); }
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
  const SNAP_KEY = 'smartattend.sync.snapshot.v1';
  let status = 'idle';     // idle | syncing | ok | paused
  let reason = '';         // quota | offline | size | denied | other
  // The raw code from the last failure, kept so the card can show it instead of the app guessing.
  // It is the Firebase code, for example auth/operation-not-allowed, or a Firestore one.
  let lastCode = '';
  // Firebase's own words for the same failure. The code says what happened; the message says why.
  let lastMsg = '';
  let user = null;
  let lastSyncAt = 0;
  let busy = false;
  // One sign-in at a time. A phone can deliver a tap twice (its own click plus the app's touch
  // shim), and two popups cancel each other with auth/cancelled-popup-request.
  let signingIn = false;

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
      status, reason, busy,
      user: user ? { uid: user.uid, email: user.email || '' } : null,
      lastSyncAt,
      code: lastCode,
      message: lastMsg,
      signingIn,
      copy: COPY,
    };
  }

  async function refreshUser() {
    if (!adapter || !adapter.currentUser) return null;
    user = adapter.currentUser() || null;
    return user;
  }

  async function signIn() {
    if (!adapter || !adapter.isConfigured || !adapter.isConfigured()) return { ok: false, reason: 'not-configured' };
    if (signingIn) return { ok: false, reason: 'busy' };
    signingIn = true;
    set('signing');
    // A popup that never settles must not leave the button dead for good: after this the guard is
    // released and the card says the attempt went nowhere.
    const guard = setTimeout(() => { signingIn = false; set('idle', 'silent'); }, 15000);
    try {
      const res = await adapter.signIn();
      if (res && res.handoff) { clearTimeout(guard); set('idle', 'handoff'); return { ok: true, handoff: true }; }
      // The SDK was still loading, so this tap could not open the popup. Nothing failed; ask again.
      if (res && res.warming) { set('idle', 'warming'); return { ok: false, reason: 'warming' }; }
      // On a phone the sign-in leaves the page for Google and comes back to a fresh load, so there
      // is no account yet; the return leg is picked up by the adapter on the next start.
      if (!res || res.redirect) { set('idle'); return { ok: true, redirect: true }; }
      user = res;
      lastCode = '';
      set('idle');
      return { ok: true, user: { uid: user.uid, email: user.email || '' } };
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
    try { if (adapter && adapter.signOut) await adapter.signOut(); } catch (e) {}
    user = null;
    set('idle');
    return { ok: true };
  }

  // One reconciliation pass. Safe to call on every open and after every save. The write goes
  // through a transaction so two phones cannot both "win" and lose each other's morning.
  async function syncNow(opts) {
    const resume = !!(opts && opts.resume);
    if (busy) return { ok: false, reason: 'busy' };
    if (!adapter || !adapter.isConfigured || !adapter.isConfigured()) return { ok: false, reason: 'not-configured' };
    if (!user) await refreshUser();
    if (!user) { set('idle'); return { ok: false, reason: 'signed-out' }; }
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
    busy = true; set('syncing');
    try {
      await adapter.transact(user.uid, () => ({ deleteDoc: true, tombstone: 'set', tombstoneData: { v: 1, deletedAt: Date.now() } }));
      setRev(0); setUpdatedAt(0); setBase(null); lastSyncAt = 0;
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

  return { get, signIn, signOut, syncNow, removeRemote, refreshUser, lastSnapshot, clearSnapshot, set };
}
