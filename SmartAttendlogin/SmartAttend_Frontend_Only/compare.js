// Friend comparison without a server: one person's numbers travel inside a link fragment, and the
// app on the other phone reads them from there. Nothing is uploaded, nothing is polled, and the
// fragment never reaches GitHub Pages. The link is also drawn as a QR so two people in the same
// room can scan instead of messaging.
import * as L from './logic.js';

const KEY = 'smartattend7.compare.v1';
export const FORMAT = 1;

// djb2, base36: a short stable id for a payload, so a repeat of the same numbers updates the peer
// instead of adding a second one.
export const idOf = text => {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
};

// The fragment out of anything a person might paste: a full link, a link with the hash lost, a
// bare payload, or a payload with a leading ? or #.
export function payloadText(raw) {
  let t = String(raw || '').trim();
  if (!t) return '';
  const h = t.indexOf('#');
  if (h >= 0) t = t.slice(h + 1);
  else {
    const q = t.indexOf('cmp=');
    if (q > 0) t = t.slice(q);
  }
  return t.replace(/^[#?]+/, '').trim();
}

// { ok, peer } or { ok: false, reason: 'empty' | 'version' | 'broken' }
export function parsePayload(raw) {
  const text = payloadText(raw);
  if (!text) return { ok: false, reason: 'empty' };
  const p = new URLSearchParams(text);
  const v = +p.get('cmp');
  if (!v || v > FORMAT) return { ok: false, reason: 'version' };
  const o = parseFloat(p.get('o'));
  const d = (p.get('d') || '').trim();
  const s = {};
  for (const part of (p.get('s') || '').split(',')) {
    const m = part.match(/^\s*([A-Za-z0-9-]+)\s*:\s*(\d{1,4})\s*\/\s*(\d{1,4})\s*$/);
    if (!m) continue;
    const a = +m[2], c = +m[3];
    if (c > 0 && a <= c) s[m[1].toUpperCase()] = [a, c];
  }
  if (!isFinite(o) || !Object.keys(s).length) return { ok: false, reason: 'broken' };
  const st = p.get('st');
  return {
    ok: true,
    peer: {
      id: idOf(text),
      name: (p.get('n') || 'Classmate').slice(0, 24),
      dir: 'in',
      at: Date.now(),
      d: /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : '',
      o: Math.round(o * 10) / 10,
      st: st === null || st === '' ? null : Math.max(0, Math.min(999, +st || 0)),
      s,
    },
  };
}

// The longest run of attended lectures in a row, in lecture order, as the app already counts it.
export function bestStreak(records) {
  const ordered = Object.values(records || {}).sort((a, b) => (a.date === b.date ? String(a.start || '').localeCompare(String(b.start || '')) : a.date.localeCompare(b.date)));
  let run = 0, best = 0;
  for (const r of ordered) {
    if (r.status === 'present') { run += 1; if (run > best) best = run; }
    else if (r.status === 'absent') run = 0;
  }
  return best;
}

// One person's whole comparison snapshot, about 120 characters for seven subjects.
export function buildPayload(state, name, today) {
  const subs = (state.subjects || []).filter(s => s.code);
  const recs = Object.values(state.records || {});
  const tally = code => { let a = 0, c = 0; for (const r of recs) { const s = subs.find(x => x.id === r.subjectId); if (!s || String(s.code).toUpperCase() !== code) continue; if (r.status === 'present') { a++; c++; } else if (r.status === 'absent') c++; } return [a, c]; };
  const s = subs.map(x => { const code = String(x.code).toUpperCase(); const [a, c] = tally(code); return c ? `${code}:${a}/${c}` : ''; }).filter(Boolean).join(',');
  const all = L.tally(recs);
  const o = L.pct(all.attended, all.conducted);
  const p = new URLSearchParams();
  p.set('cmp', String(FORMAT));
  if (name) p.set('n', String(name).slice(0, 24));
  p.set('d', today);
  p.set('o', (o === null ? 0 : Math.round(o * 10) / 10).toFixed(1));
  const st = bestStreak(recs);
  if (st) p.set('st', String(st));
  if (s) p.set('s', s);
  return p.toString();
}

export const linkFor = (payload, base) => `${String(base || location.href.split('#')[0]).replace(/#.*$/, '')}#${payload}`;

export function loadStore() {
  try {
    const raw = localStorage.getItem(KEY);
    const d = raw ? JSON.parse(raw) : null;
    if (d && d.v === 1 && Array.isArray(d.peers)) return d;
  } catch (err) {}
  return { v: 1, peers: [] };
}

export function saveStore(store) {
  try { localStorage.setItem(KEY, JSON.stringify({ v: 1, peers: (store.peers || []).slice(0, 8) })); } catch (err) {}
}

// A repeat payload replaces the same peer; anything else is added.
export function putPeer(peer) {
  const store = loadStore();
  const i = store.peers.findIndex(p => p.id === peer.id);
  if (i >= 0) store.peers[i] = { ...peer, dir: peer.dir || store.peers[i].dir };
  else store.peers.unshift(peer);
  saveStore(store);
  return store;
}

export const peers = () => loadStore().peers;
export const latestPeer = () => loadStore().peers[0] || null;
