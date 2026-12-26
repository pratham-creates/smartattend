// Share Your Journey — the studio sheet.
// Nine templates, three styles, eight accents, three sizes, per-card details.
import { SITE_URL } from '../config.js';
import { ALL_SUBJECTS, KINDS, KIND_METRICS, KIND_ELEMENTS, ELEMENT_TITLES, METRIC_TITLES, QUOTES, newStudio, snapshot } from './data.js';
import { BACKGROUNDS, FORMATS, paintCard, exportCard } from './art.js';
import { ACCENTS, accentHex, paletteFor, parseHex, toHex } from './palette.js';

console.info('[SmartAttend] share editor v143');
window.__smartattendBuild = 'v143';

const svg = (body, size = 19, stroke = 2.4) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

const ICONS = {
  shuffle: svg('<path d="M3 7h3c4.5 0 5.5 10 10 10h5m-4-4 4 4-4 4M3 17h3c4.5 0 5.5-10 10-10h5m-4-4 4 4-4 4"/>', 15),
  name: svg('<circle cx="12" cy="8" r="3"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/>', 16),
  chip: svg('<path d="M5 5h8l6 6-8 8-6-6z"/><circle cx="9" cy="9" r="1"/>', 19.5, 1.95),
  daysChanted: svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-11 5 2 2 4-4"/>', 19.5, 1.95),
  bestStreak: svg('<path d="M12 3c1 5 5 6 5 11a5 5 0 0 1-10 0c0-3 2-5 3-6 0 3 2 3 2 0z"/>', 19.5, 1.95),
  dailyAverage: svg('<path d="M4 4v16h16M8 16v-3m4 3V9m4 7V6"/>', 19.5, 1.95),
  number: svg('<path d="M5 9h14M5 15h14M10 4 8 20M16 4l-2 16"/>', 19.5, 1.95),
  // Subject carries its own line icon, a closed book with a spine, at the same weight
  // and size as the hash the Main Number row uses, so the two rows stay in step.
  subject: svg('<path d="M12 6.6C10.2 5.2 7.8 4.9 5 5.4v12c2.8-.5 5.2-.2 7 1.2 1.8-1.4 4.2-1.7 7-1.2v-12c-2.8-.5-5.2-.2-7 1.2Z"/><path d="M12 6.6v12"/>', 19.5, 1.95),
  words: svg('<path d="M4 6h13M4 12h16M4 18h9"/>', 19.5, 1.95),
  message: svg('<path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9l-5 4z"/><path d="M8 8.5h8M8 11.5h5"/>', 19.5, 1.95),
  chevrons: svg('<path d="m7 10 5-5 5 5m-10 4 5 5 5-5"/>', 13),
  // The Suggest sparkle, one mark for all three placements so only the position differs.
  sparkle: svg('<path d="M11 3.6l1.55 4.25L16.8 9.4l-4.25 1.55L11 15.2 9.45 10.95 5.2 9.4l4.25-1.55z"/><path d="M17.6 14.4l.75 2.05 2.05.75-2.05.75-.75 2.05-.75-2.05-2.05-.75 2.05-.75z"/>', 16, 1.7),
  date: svg('<rect x="4" y="6" width="16" height="14" rx="2"/><path d="M8 4v4m8-4v4M4 11h16"/>', 19.5, 1.95),
  close: svg('<path d="m6 6 12 12M18 6 6 18"/>', 19),
  save: svg('<path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/>', 17),
  share: svg('<path d="M12 15V4m-4 4 4-4 4 4m-10 4v7h12v-7"/>', 17),
  instagram: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><defs><linearGradient id="njIg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#FEDA75"/><stop offset=".35" stop-color="#FA7E1E"/><stop offset=".62" stop-color="#D62976"/><stop offset=".85" stop-color="#962FBF"/><stop offset="1" stop-color="#4F5BD5"/></linearGradient></defs><g stroke="url(#njIg)" stroke-width="1.9" stroke-linecap="round"><rect x="3.1" y="3.1" width="17.8" height="17.8" rx="5.2"/><circle cx="12" cy="12" r="4.1"/></g><circle cx="17.3" cy="6.8" r="1.15" fill="url(#njIg)"/></svg>`,
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const MONTH_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const dateLabel = (date) => {
  const [year, month, day] = date.split('-');
  return `${Number(day)} ${MONTH_SHORT[Number(month) - 1]} ${year}`;
};

// His rule, 20 Dec: the stat strip is always on, so its switches are gone. Only the three
// things a card can print or drop without losing a number stay switchable.
const TOGGLES = ['message', 'chip', 'date'];

const COLOR_SWATCHES = [
  ['#FF0000', 'Red'],
  ['#00FFFF', 'Cyan'],
  ['#0000FF', 'Blue'],
  ['#00FF00', 'Green'],
  ['#FF00FF', 'Magenta'],
  ['#0D859E', 'Peacock'],
  ['#000000', 'Black'],
  ['#FFFFFF', 'White'],
];

const STYLES = [
  ['colorful', 'Colorful'],
  ['mono', 'Mono'],
  ['duo', 'Duo'],
];

const mixHex = (a, b, t) => {
  const A = parseHex(a), B = parseHex(b);
  return toHex([0, 1, 2].map((i) => A[i] + (B[i] - A[i]) * t));
};
const bgSwatch = (id, pal) => {
  const base = pal.base;
  const a = pal.accent;
  const e = pal.accentEnd;
  if (id === 'solid') return base;
  if (id === 'radial') return `radial-gradient(circle at 74% 16%, ${a} 0%, ${base} 62%)`;
  if (id === 'mesh') return `radial-gradient(circle at 18% 16%, ${a} 0%, transparent 52%), radial-gradient(circle at 84% 30%, ${e} 0%, transparent 50%), radial-gradient(circle at 30% 88%, ${a} 0%, transparent 48%), ${base}`;
  if (id === 'paper') return `repeating-linear-gradient(0deg, rgba(255,255,255,.10) 0 1px, transparent 1px 7px), ${base}`;
  if (id === 'pattern') return `radial-gradient(circle, rgba(255,255,255,.28) 1px, transparent 1.4px) 0 0 / 12px 12px, ${base}`;
  return `linear-gradient(150deg, ${e} 0%, ${base} 58%, ${a} 100%)`;
};

const relLum = (hex) => {
  const [r, g, b] = parseHex(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

function styleSwatch(style) {
  const p = paletteFor(style, accentHex('theme'));
  // v140 colours, untouched: the vivid top, the base, and the bright end.
  // the bright end is a corner glow rather than a hard linear stop, so its transition
  // never reads as a line on the tile edge at any size.
  const end = p.accentEnd;
  return `background-image:radial-gradient(96% 148% at 106% 106%, ${end} 0%, ${mixHex(end, p.base, 0.46)} 32%, ${mixHex(end, p.base, 0.82)} 60%, ${p.base} 88%), linear-gradient(150deg, ${p.storyTop} 0%, ${p.base} 70%)`;
}

function iconTile() {
  // the app mark, drawn small for the card footer
  const c = document.createElement('canvas');
  c.width = 90; c.height = 90;
  const x = c.getContext('2d');
  x.fillStyle = '#6C5CE7';
  x.fillRect(0, 0, 90, 90);
  x.fillStyle = '#FFFFFF';
  x.font = '600 46px system-ui, Arial, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText('SA', 45, 48);
  return c;
}

export function openJourney({ state, subjects, today }) {
  const studio = newStudio(today);
  // A stored or older studio could still point at a template that is no longer in the
  // sheet. It falls back to the first template instead of opening on an empty slot.
  if (!KINDS.some(([id]) => id === studio.kind)) studio.kind = KINDS[0][0];
  // Private preview selector: ordinary app URLs keep the current Duo surface.
  const duoSurface = Number(new URLSearchParams(location.search).get('duoSurface'));
  studio.format = 'story';
  studio.badges = [];
  // His rule, 20 Dec: the name is typed once. It is kept on this device with the rest of
  // the local data, so every card and every later visit opens with it already filled in.
  const NAME_KEY = 'smartattend7.share.name.v1';
  const storedName = () => { try { return String(localStorage.getItem(NAME_KEY) || '').slice(0, 30); } catch (err) { return ''; } };
  const keepName = (value) => { try { if (value) localStorage.setItem(NAME_KEY, value); else localStorage.removeItem(NAME_KEY); } catch (err) {} };
  studio.name = storedName();
  // custom accent: any hex the picker hands back, derived the same deterministic way
  const customHex = () => studio.customAccent || '#A7A0F5';

  const hexAlpha = (hex, a) => { const h = String(hex).replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
  const normaliseHex = (v) => { const s = '#' + String(v || '').trim().replace(/^#/, ''); return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toUpperCase() : null; };
  const applyColour = (hex) => {
    studio.customAccent = hex;
    studio.accent = 'custom';
    const dot = $('[data-accent="custom"]');
    if (dot) dot.style.setProperty('--dot', hex);
    $$('[data-accent]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.accent === studio.accent)));
    paintPreviews({ colour: true });
  };
  const previous = document.activeElement;
  const icon = iconTile();

  const dlg = document.createElement('dialog');
  dlg.className = 'nj-studio';
  dlg.setAttribute('aria-label', 'Share Your Journey');

  const cardFor = (kind) => ({
    kind,
    format: 'story',
    style: studio.style,
    duoSurface,
    accent: studio.accent === 'custom' ? customHex() : accentHex(studio.accent),
    typeface: 'classic',
    // Mono has no background row: it always uses the gradient tile's surface.
    // Duo has no background row either: it is fixed to the mesh surface.
    background: studio.style === 'mono' ? 'gradient'
      : studio.style === 'duo' ? 'mesh'
      : (['solid', 'gradient'].indexOf(studio.background) >= 0 ? studio.background : 'gradient'),
    data: snapshot(state, subjects, studio, kind),
    icon,
  });

  dlg.innerHTML = `
            <div class="nj-color" data-color-dialog hidden role="dialog" aria-modal="true" aria-label="Select colour">
              <style>
                .nj-color{position:fixed;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55);padding:16px}
                .nj-color[hidden]{display:none}
                .nj-color-box{width:min(330px,100%);background:#202024;border:1px solid rgba(255,255,255,.14);border-radius:18px;padding:18px;color:#eee;font:500 14px system-ui;box-shadow:0 18px 60px rgba(0,0,0,.5)}
                .nj-color-box h3{margin:0 0 14px;font-size:17px;font-weight:600}
                .nj-color-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
                .nj-color-grid button{aspect-ratio:1;border-radius:10px;border:2px solid rgba(255,255,255,.2);background:var(--c);cursor:pointer}
                .nj-color-grid button[aria-pressed="true"]{outline:2px solid #fff;outline-offset:2px}
                .nj-color-hex{display:flex;align-items:center;gap:8px;margin-top:14px}
                .nj-color-hex span{font-size:12px;color:rgba(255,255,255,.6)}
                .nj-color-hex input{flex:1;background:#141417;border:1px solid rgba(255,255,255,.16);border-radius:8px;color:#eee;padding:8px 10px;font:500 13px ui-monospace,monospace}
                .nj-color-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}
                .nj-color-actions button{background:transparent;border:1px solid rgba(255,255,255,.18);color:#ddd;border-radius:999px;padding:8px 18px;font:600 13px system-ui;cursor:pointer}
                .nj-color-actions .nj-primary{background:#fff;color:#111;border-color:#fff}
              </style>
              <div class="nj-color-box">
                <h3>Select colour</h3>
                <div class="nj-color-grid" role="group" aria-label="Colours">
                  ${COLOR_SWATCHES.map(([hex, name]) => `<button type="button" data-swatch="${hex}" aria-label="${name}" title="${name}" aria-pressed="false" style="--c:${hex}"></button>`).join("")}
                </div>
                <label class="nj-color-hex"><span>Hex</span><input type="text" data-color-hex value="${customHex()}" maxlength="7" spellcheck="false" aria-label="Hex colour"></label>
                <div class="nj-color-actions"><button type="button" data-color-cancel>Cancel</button><button type="button" data-color-set class="nj-primary">Set</button></div>
              </div>
            </div>
  <div class="nj-top">
    <button class="nj-close" data-command="close" aria-label="Close">${ICONS.close}</button>
    <h2>Share Your Journey</h2>
    <span class="nj-spacer"></span>
  </div>
  <div class="nj-body">
    <div class="nj-stage">
      <div class="nj-carousel" tabindex="0" aria-label="Card templates">
        ${KINDS.map(([id, name], i) => `
          <button type="button" class="nj-slide" data-kind="${id}" aria-label="${esc(name)}" aria-current="${i === 0}">
            <span class="nj-frame"><canvas data-canvas="${id}" role="img" aria-label="${esc(name)} preview"></canvas></span>
            
          </button>`).join('')}
      </div>
      <div class="nj-pager">
        <span class="nj-current" aria-live="polite">Journey</span>
        <span class="nj-dots" aria-hidden="true">${KINDS.map(([id], i) => `<i data-dot="${id}" data-active="${i === 0}"></i>`).join('')}</span>
      </div>
    </div>
    <div class="nj-scroll">
      <div class="nj-controls">
        <div class="nj-suggest-row">
          <button type="button" class="nj-suggest nj-suggest-wide" data-command="suggest" data-suggest-go data-suggest-slot="1">${ICONS.sparkle}<span>Suggest</span></button>
          <button type="button" class="nj-suggest nj-suggest-back" data-command="suggest-back" data-suggest-back aria-label="Previous suggestion" title="Previous suggestion"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 5v14"/><path d="M15 6.2v11.6L6.5 12z" fill="currentColor" stroke="none"/></svg><span>Back</span></button>
        </div>
        <section class="nj-group">
          <h3>Style</h3>
          <div class="nj-tiles nj-styles">
            ${STYLES.map(([id, label]) => `<button type="button" data-style="${id}" aria-pressed="${id === studio.style}"><span class="nj-swatch" style="${styleSwatch(id)}"><b>Aa</b></span><em>${label}</em></button>`).join('')}
          </div>
        </section>

        <section class="nj-group" data-bg-group>
          <h3>Background</h3>
          <div class="nj-tiles nj-styles nj-bg2">
            ${BACKGROUNDS.map(([id, label]) => `<button type="button" data-background="${id}" aria-pressed="${(studio.background || 'gradient') === id}"><span class="nj-swatch" style="background:${bgSwatch(id, paletteFor(studio.style, studio.accent === 'custom' ? customHex() : accentHex(studio.accent)))}"></span><em>${label}</em></button>`).join('')}
          </div>
        </section>

        <section class="nj-group" data-accent-group>
          <h3>Accent</h3>
          <div class="nj-accents" role="group" aria-label="Accent colour">
            <button type="button" data-accent="custom" aria-pressed="${studio.accent === 'custom'}" aria-label="Custom colour" title="Custom colour" style="--dot:${customHex()}"><i></i><em>Custom</em></button>
            ${ACCENTS.map(([id, label, hex]) => `<button type="button" data-accent="${id}" aria-pressed="${id === studio.accent}" aria-label="${esc(label)}" title="${esc(label)}" style="--dot:${hex || accentHex('theme')}"><i></i><em>${esc(label)}</em></button>`).join('')}
          </div>
        </section>

        <section class="nj-group">
          <h3>This Card</h3>
          <div class="nj-panel">
            <div class="nj-setting">
              <span id="nj-metric-label">${ICONS.number} Main Number</span>
              <details class="nj-metric">
                <summary aria-labelledby="nj-metric-label nj-metric-value"><span id="nj-metric-value" data-metric-value></span>${ICONS.chevrons}</summary>
                <div class="nj-metric-menu" role="group" aria-label="Main Number choices" data-metric-menu></div>
              </details>
            </div>
            <div class="nj-setting" data-subject-row hidden>
              <span id="nj-subject-label">${ICONS.subject} Subject</span>
              <details class="nj-metric nj-subject">
                <summary aria-labelledby="nj-subject-label nj-subject-value"><span id="nj-subject-value" data-subject-value></span>${ICONS.chevrons}</summary>
                <div class="nj-metric-menu nj-subject-menu" role="group" aria-label="Subject choices" data-subject-menu></div>
              </details>
            </div>
            <div class="nj-setting nj-words" data-words-row>
              <span>${ICONS.words} Words</span>
              <button type="button" data-command="next-quote" aria-label="Next words">${ICONS.shuffle}<span>Next</span></button>
            </div>
            <div class="nj-setting">
              <label for="nj-until">${ICONS.date} Progress Up To</label>
              <div class="nj-date-pill">
                <span data-date-label aria-hidden="true">${dateLabel(studio.cards[studio.kind].until)}</span>
                <input id="nj-until" type="date" data-field="until" value="${studio.cards[studio.kind].until}" max="${today}">
              </div>
            </div>
          </div>
        </section>

        <section class="nj-group">
          <h3>Show on this card</h3>
          <div class="nj-panel nj-rows">
            <div class="nj-name-row">
              <label class="nj-name-label" for="nj-name">Your name</label>
              <div class="nj-name-entry">
                <input id="nj-name" type="text" maxlength="30" data-field="name" placeholder="Add your name (optional)" value="${esc(studio.name)}"><output data-name-count>0/30</output>
              </div>
            </div>
            <div data-rows></div>
          </div>
        </section>

        <section class="nj-group" data-only="chart" hidden>
          <h3>Chart</h3>
          <div class="nj-seg" data-field="trend">
            <button type="button" data-trend="daily">Daily</button>
            <button type="button" data-trend="total">Total</button>
          </div>
        </section>
      </div>
    </div>
  </div>
  <div class="nj-actions">
    <div class="nj-toast" role="status" data-toast></div>
    <div class="nj-pills">
      <button type="button" data-command="save">${ICONS.save}<span>Save</span></button>
      <button type="button" data-command="share">${ICONS.share}<span>Share</span></button>
      <button type="button" data-command="story" class="nj-primary" aria-label="Share to Instagram Story">${ICONS.instagram}<span>Story</span></button>
    </div>
  </div>`;

  document.body.append(dlg);
  dlg.showModal();

  const $ = (sel, root = dlg) => root.querySelector(sel);
  const $$ = (sel, root = dlg) => [...root.querySelectorAll(sel)];

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const previewCards = new Map();
  let previewQueue = 0;
  let activeSpring;

  function stopSpring() {
    if (!activeSpring) return;
    const { animations, overlays } = activeSpring;
    activeSpring = null;
    animations.forEach((animation) => animation.cancel());
    overlays.forEach((overlay) => overlay.remove());
  }

  function ringSweep(bounds, f) {
    const cx = bounds.x + bounds.width / 2;
    const cy = bounds.y + bounds.height / 2;
    const r = Math.hypot(f.w, f.h);
    const point = (x, y) => `${(100 * x / f.w).toFixed(3)}% ${(100 * y / f.h).toFixed(3)}%`;
    return Array.from({ length: 9 }, (_, i) => {
      const amount = i / 8;
      const points = [point(cx, cy)];
      for (let s = 0; s <= 48; s++) {
        const angle = -Math.PI / 2 + 2 * Math.PI * amount * s / 48;
        points.push(point(cx + r * Math.cos(angle), cy + r * Math.sin(angle)));
      }
      return { clipPath: `polygon(${points.join(',')})`, offset: amount };
    });
  }

  function paintPreviews({ motion = false, colour = false } = {}) {
    stopSpring();
    cancelAnimationFrame(previewQueue);
    const f = FORMATS[studio.format];
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = 168, h = Math.round(w * f.h / f.w);
    const paint = (canvas, card, layer) => {
      if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
      if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      return paintCard(canvas.getContext('2d'), card, { pixelScale: dpr * w / f.w, layer });
    };
    const canvases = $$('[data-canvas]');
    const canvas = canvases.find((item) => item.dataset.canvas === studio.kind);
    const previousCard = previewCards.get(studio.kind);
    const card = cardFor(studio.kind);
    previewCards.set(studio.kind, card);
    if (!motion || reducedMotion.matches || !canvas.animate) {
      paint(canvas, card);
    } else {
      const overlays = [], animations = [];
      const frame = canvas.parentElement;
      const overlay = (layer, value = card) => {
        const element = document.createElement('canvas');
        element.className = 'nj-preview-layer';
        element.setAttribute('aria-hidden', 'true');
        frame.append(element);
        overlays.push(element);
        return { element, bounds: paint(element, value, layer) };
      };
      paint(canvas, card, 'shell');
      if (colour && previousCard?.format === card.format) {
        const { element } = overlay('shell', previousCard);
        animations.push(element.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: 'ease-out', fill: 'both' }));
      }
      const graphic = card.data.visual && card.data.visual.type !== 'mandala' ? overlay('visual') : null;
      const { element: body } = overlay('content');
      animations.push(body.animate([
        { transform: 'scale(.96)', opacity: 0, offset: 0, easing: 'cubic-bezier(.18,.75,.22,1)' },
        { transform: 'scale(1.016)', opacity: 1, offset: .40, easing: 'ease-out' },
        { transform: 'scale(.998)', opacity: 1, offset: .67, easing: 'ease-out' },
        { transform: 'scale(1)', opacity: 1, offset: .82 },
        { transform: 'scale(1)', opacity: 1, offset: 1 },
      ], { duration: 230, fill: 'both' }));
      if (graphic?.bounds) {
        const { bounds, element } = graphic;
        const b = 100 - 100 * (bounds.y + bounds.height) / f.h;
        const t = 100 * bounds.y / f.h;
        const keys = card.data.visual.type === 'ring' ? ringSweep(bounds, f) : [
          { clipPath: `inset(${100 - b}% 0 ${b}% 0)` },
          { clipPath: `inset(${Math.max(0, t - 3)}% 0 0 0)` },
        ];
        animations.push(element.animate(keys, { delay: 183, duration: 77, easing: 'cubic-bezier(.18,.7,.3,1)', fill: 'both' }));
      }
      const spring = { animations, overlays, finish() { paint(canvas, card); stopSpring(); } };
      activeSpring = spring;
      Promise.all(animations.map((animation) => animation.finished)).then(() => {
        if (activeSpring === spring) spring.finish();
      }).catch(() => {});
    }
    const rest = canvases.filter((el) => el !== canvas);
    const drawNext = () => {
      if (!dlg.isConnected) return;
      for (let i = 0; i < 2 && rest.length; i++) {
        const item = rest.shift();
        const data = cardFor(item.dataset.canvas);
        previewCards.set(item.dataset.canvas, data);
        paint(item, data);
      }
      if (rest.length) previewQueue = requestAnimationFrame(drawNext);
    };
    if (motion) previewQueue = requestAnimationFrame(drawNext);
    else while (rest.length) {
      const item = rest.shift();
      const data = cardFor(item.dataset.canvas);
      previewCards.set(item.dataset.canvas, data);
      paint(item, data);
    }
  }

  const onMotionPreference = (event) => { if (event.matches) activeSpring?.finish(); };
  reducedMotion.addEventListener('change', onMotionPreference);

  // The rows are rebuilt only when their markup actually changes. Re-writing the same
  // HTML on every style switch destroyed and recreated the rows under the finger, which
  // is what made the sheet jump when the background row appeared or went away.
  let rowsHTML = null;
  // His rule, 20 Dec: "Kis card me jo setting on na kar paye vaha hi settings mat hi dikhana" -
  // a row that cannot do anything on the card on screen is not shown at all. It used to be
  // listed greyed out, which reads as a broken control. A row is only rendered when turning
  // it on would change this card.
  function availableToggles() {
    const kind = studio.kind;
    const elements = KIND_ELEMENTS[kind];
    const allSubjects = studio.subject === ALL_SUBJECTS;
    return TOGGLES.filter((el) => {
      // the quote is off on Square and on the card that has no message line at all
      if (el === 'message') return elements.includes('message') && studio.format !== 'square';
      // with All subjects picked the card carries no subject name, so there is no chip to show
      if (el === 'chip') return elements.includes('chip') && !allSubjects;
      return true;
    });
  }
  function renderRows() {
    const html = availableToggles().map((el) => {
      const on = !studio.hidden.includes(el);
      return `<label class="nj-row"><span>${ICONS[el]}${esc(ELEMENT_TITLES[el])}</span>
        <input type="checkbox" data-toggle="${el}" ${on ? 'checked' : ''}>
        <i class="nj-switch" aria-hidden="true"></i></label>`;
    }).join('');
    if (html === rowsHTML) return;
    rowsHTML = html;
    $('[data-rows]').innerHTML = html;
  }

  // Text is written only when it changes: a style switch leaves every label exactly as
  // it was, so nothing under the finger is torn down and rebuilt.
  const setText = (el, text) => { if (el && el.textContent !== text) el.textContent = text; };
  let menuCache = null;
  function renderSelectors() {
    const kind = studio.kind;
    const defaultLabel = kind === 'naam' ? 'Subject name' : kind === 'words' ? 'Quote' : '';
    const selected = studio.metrics[kind] || (defaultLabel ? '' : KIND_METRICS[kind][0]);
    const choices = KIND_METRICS[kind].map((id) => [id, METRIC_TITLES[id]]);
    if (defaultLabel) choices.unshift(['', defaultLabel]);
    setText($('[data-metric-value]'), choices.find(([id]) => id === selected)?.[1] || defaultLabel);
    const menuHTML = choices.map(([id, label]) => `<button type="button" data-metric-option="${id}" ${id === selected ? 'aria-current="true"' : ''}><span aria-hidden="true">${id === selected ? '✓' : ''}</span>${esc(label)}</button>`).join('');
    if (menuHTML !== menuCache) { menuCache = menuHTML; $('[data-metric-menu]').innerHTML = menuHTML; }
    // The Subject card can be about any subject: the picker is the same control as Main
    // Number, so the two read as one system. "All subjects" sits at the top as its own
    // row, then every subject ranked by attendance percentage, highest first, with its
    // percentage on the row. The card follows the pick.
    const subjRow = $('[data-subject-row]');
    const subjMenu = $('[data-subject-menu]');
    if (subjRow && subjMenu) {
      // His bug, 20 Dec: the Subject row sat there empty on a card that still printed a
      // subject chip, so the row and the card disagreed about which subject the card was
      // about. The row is the only control for that subject, so it now shows wherever the
      // card can print the name - the naam card prints it as its title, every other card
      // prints it as the chip - and its value is always the subject the card is using.
      // With All subjects picked the card prints no name, and the row stays as the way back.
      const cardNow = snapshot(state, subjects, studio, kind);
      const choices = cardNow.subjects || [];
      const all = studio.subject === ALL_SUBJECTS;
      const chipOn = !studio.hidden.includes('chip');
      const canPrintName = kind === 'naam' || all || (KIND_ELEMENTS[kind].includes('chip') && chipOn);
      subjRow.hidden = !canPrintName || !choices.length;
      // The row reads the subject the card itself resolved, so the row, the chip and the
      // numbers are always the same subject rather than three separate guesses.
      const picked = all ? ALL_SUBJECTS : (cardNow.subject || ALL_SUBJECTS);
      const row = (id, name, pct) => `<button type="button" data-subject-option="${esc(id)}" ${id === picked ? 'aria-current="true"' : ''}><span aria-hidden="true">${id === picked ? '✓' : ''}</span><em>${esc(name)}</em><b>${pct == null ? '' : pct + '%'}</b></button>`;
      const html = [row(ALL_SUBJECTS, 'All subjects', null)].concat(choices.map((c) => row(c.id, c.name, c.p))).join('');
      if (subjMenu.innerHTML !== html) subjMenu.innerHTML = html;
      setText($('[data-subject-value]'), picked === ALL_SUBJECTS ? 'All subjects' : (choices.find((c) => c.id === picked)?.name || 'All subjects'));
    }
    // Words changes the quote, so the row only exists on a card that can print one: the
    // Words template always can, every other card needs its message line and a non-Square
    // format. Otherwise the Next button would change nothing he could see.
    const wordsRow = $('[data-words-row]');
    if (wordsRow) wordsRow.hidden = !(kind === 'words'
      || (KIND_ELEMENTS[kind].includes('message') && !studio.hidden.includes('message') && studio.format !== 'square'));
    const until = studio.cards[kind].until;
    $('[data-field="until"]').value = until;
    setText($('[data-date-label]'), dateLabel(until));
    $('[data-only="chart"]').hidden = kind !== 'chart';
    $('[data-command="next-quote"]').disabled = studio.format === 'square' && kind !== 'words';
    setText($('[data-name-count]'), `${studio.name.length}/30`);
    // Keep the share file ready, so the next tap opens the sheet instead of painting first.
    scheduleWarm();
  }

  function refresh({ previews = true, motion = false, colour = false } = {}) {
    // The Suggest controls take their fill from the accent the card is using right now.
    const accentNow = studio.accent === 'custom' ? customHex() : accentHex(studio.accent);
    // Suggest itself previews the look it will apply next, so its fill is that preset's
    // accent rather than the card's current one.
    const upNext = nextSuggestPlan();
    const goBtn = $('[data-suggest-go]');
    if (goBtn && upNext) goBtn.style.setProperty('--sa-accent', accentOf(upNext.accent, upNext.customAccent));
    dlg.style.setProperty('--sa-accent', accentNow);
    dlg.style.setProperty('--sa-accent-soft', hexAlpha(accentNow, 0.3));
    $$('[data-style]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.style === studio.style)));
    // Only Colorful chooses a background. Duo is fixed to the mesh surface and Mono to
    // the gradient, so the row is not shown for either of them.
    const bgGroup = $('[data-bg-group]');
    if (bgGroup) bgGroup.hidden = studio.style === 'mono' || studio.style === 'duo';
    // His rule, 20 Dec: Mono is the neutral ramp, so the accent cannot change the card.
    // The row is not shown at all rather than sitting there doing nothing - the same rule
    // the settings rows follow.
    const accentGroup = $('[data-accent-group]');
    if (accentGroup) accentGroup.hidden = studio.style === 'mono';
    $$('[data-background]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.background === (studio.background || 'gradient'))));
    $$('[data-accent]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.accent === studio.accent)));
    $$('[data-trend]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.trend === (studio.cards[studio.kind].trend || 'daily'))));
    $$('.nj-slide').forEach((b) => b.setAttribute('aria-current', String(b.dataset.kind === studio.kind)));
    $$('[data-dot]').forEach((d) => d.setAttribute('data-active', String(d.dataset.dot === studio.kind)));
    const name = KINDS.find(([id]) => id === studio.kind)[1];
    setText($('.nj-current'), name);
    renderRows();
    renderSelectors();
    syncShareReady();
    if (previews) paintPreviews({ motion, colour });
  }

  function select(kind, { scroll = true } = {}) {
    studio.kind = kind;
    const slide = $(`.nj-slide[data-kind="${kind}"]`);
    if (scroll && slide) slide.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    refresh();
  }

  function toast(text) {
    const el = $('[data-toast]');
    el.textContent = text;
    el.classList.add('is-on');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => el.classList.remove('is-on'), 2200);
  }

  async function blobFor(kind) {
    const canvas = exportCard(cardFor(kind), { scale: 3 });
    return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG unavailable'))), 'image/png'));
  }

  // His bug, 20 Dec: the sheet arrived late and then said "Sharing is not available here."
  // The cause was that the card was painted after the tap, so the await spent the
  // user-gesture window and navigator.share refused. The card is now painted ahead of
  // time, keyed by everything that changes what it looks like, and the tap only hands the
  // ready file to the sheet. A stale key can never be shared: the tap checks the key.
  const blobCache = new Map();
  let warmTimer = null;
  const blobKey = () => JSON.stringify([studio.kind, studio.format, studio.style, studio.background || '', studio.accent, customHex(),
    studio.cards[studio.kind], studio.metrics[studio.kind] || '', studio.hidden || [], studio.name, studio.quote,
    studio.subject, studio.badges || [], studio.customAccent || '']);
  // His fix, 23 Dec: Share and Story stay disabled until a file for the card on screen exists,
  // so a tap that cannot open a sheet is not possible. A settings change invalidates the key and
  // disables them again until the new card is ready.
  function setShareReady(on) {
    for (const sel of ['[data-command="share"]', '[data-command="story"]']) {
      const b = $(sel);
      if (!b) continue;
      b.disabled = !on;
      b.setAttribute('aria-disabled', on ? 'false' : 'true');
    }
  }
  // Readiness follows the card on screen only. A file kept for the previous settings is a
  // different card, so it must not re-enable the buttons: sharing it would post the design the
  // person just left. The cache holds one card, keyed by everything that changes how it looks.
  function syncShareReady() { setShareReady(blobCache.has(blobKey())); }
  function warmBlob() {
    const key = blobKey();
    if (blobCache.has(key)) { syncShareReady(); return Promise.resolve(blobCache.get(key)); }
    setShareReady(false);
    return blobFor(studio.kind).then((blob) => {
      // keep only the current card: an older render is dead weight on a phone
      if (key === blobKey()) { blobCache.clear(); blobCache.set(key, blob); }
      syncShareReady();
      return blob;
    }).catch(() => { syncShareReady(); return null; });
  }
  function scheduleWarm() {
    clearTimeout(warmTimer);
    warmTimer = setTimeout(warmBlob, 120);
  }

  // The app address every card and every copy carries. It is the live app, not this copy,
  // so a story posted from anywhere still lands people in the right place.
  const APP_LINK = SITE_URL;

  // Copying the link is the one automatic step a browser can take towards a link sticker:
  // Instagram still has to be told to add the sticker, but the address is already on the
  // clipboard, so iOS offers it as a paste suggestion instead of him typing it.
  async function copyAppLink() {
    // The clipboard API can refuse for reasons the page cannot see, so a refusal falls
    // through to the older selection copy before anything is called a failure.
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(APP_LINK);
        return true;
      }
    } catch (err) { /* fall through to the selection copy */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = APP_LINK;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, APP_LINK.length);
      const ok = document.execCommand('copy');
      ta.remove();
      if (ok) { return true; }
    } catch (err) { /* fall through to the message */ }
    toast('Copy the link: ' + APP_LINK);
    return false;
  }

  // One share path for Story and Share: the image goes to the OS share sheet with the app
  // link already on the clipboard, because no web page can hand an image to a named app
  // directly and no share carries our link with it. The clipboard is the part that helps:
  // on Instagram the link sticker becomes a paste suggestion instead of typing.
  // Where a downloaded image actually lands, per platform. Saying "Photos" sent people to
  // their gallery to find nothing, which is the dead end in his recordings.
  function savedLine(linkCopied) {
    const ua = navigator.userAgent || '';
    const head = /Android/i.test(ua) ? 'Image saved to Downloads.'
      : /iPhone|iPad|iPod/i.test(ua) ? 'Image saved. Find it in Files, or in the download sheet.'
      : 'Image saved to your downloads.';
    return head + (linkCopied ? ' The app link is copied.' : '');
  }
  async function shareCard() {
    // Everything before navigator.share is synchronous when the card is warm, so the sheet
    // opens inside the same tap. Nothing is awaited before the share call.
    const key = blobKey();
    const ready = blobCache.get(key) || null;
    // The button is disabled until a card exists; this stays as the last guard, and it says
    // something instead of doing nothing.
    if (!ready) { warmBlob(); toast('Getting the card ready. Tap again in a second.'); return; }
    const file = new File([ready], `smartattend-${studio.kind}.png`, { type: 'image/png' });
    const canShareFiles = !!(navigator.canShare && navigator.canShare({ files: [file] }));
    const copied = copyAppLink();
    if (canShareFiles) {
      try {
        await navigator.share({ files: [file], title: 'Share Your Journey', text: 'Tracked with SmartAttend.' });
        return;
      } catch (err) {
        // A cancel is not a failure: the person closed the sheet on purpose.
        if (err && err.name === 'AbortError') return;
      }
    }
    // No sheet: the image is saved and the message says exactly where it went.
    try {
      await saveBlob(ready, `smartattend-${studio.kind}.png`);
      let linkCopied = false;
      try { linkCopied = await copied; } catch (err) { linkCopied = false; }
      toast(savedLine(linkCopied));
    } catch (err) {
      toast("The card couldn't be prepared.");
    }
  }

  function saveBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 45000);
  }

  async function download(kind) {
    const key = blobKey();
    const ready = blobCache.get(key);
    saveBlob(ready || await blobFor(kind), `smartattend-${kind}-${studio.format}.png`);
  }

  // the reference blooms a soft white bubble from the point you touch, then the choice lands
  const BLOOM_TARGET = '.nj-pills button, .nj-close, .nj-tiles button, .nj-accents button, .nj-row, .nj-setting button, .nj-metric-menu button, .nj-metric summary, .nj-seg button';
  function bloom(event) {
    if (reducedMotion.matches) return;
    const { clientX: x, clientY: y } = event;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const dot = document.createElement('span');
    dot.className = 'nj-bloom';
    dot.setAttribute('aria-hidden', 'true');
    dot.style.left = x + 'px';
    dot.style.top = y + 'px';
    dlg.append(dot);
    const anim = dot.animate([
      { transform: 'translate(-50%, -50%) scale(0.45)', opacity: 0.88 },
      { transform: 'translate(-50%, -50%) scale(1.15)', opacity: 0.5, offset: 0.45 },
      { transform: 'translate(-50%, -50%) scale(1.8)', opacity: 0 },
    ], { duration: 300, easing: 'cubic-bezier(.16,.68,.32,1)' });
    anim.finished.then(() => dot.remove()).catch(() => dot.remove());
  }
  // Every selector in the sheet opens the same way: the menu is placed against the
  // viewport, never against the row, so it cannot run off either edge, and it opens
  // upwards over the card area when there is no room under its row. A long list scrolls
  // inside itself instead of growing past the screen.
  const MENU_MARGIN = 12;
  function placeMenu(d) {
    const m = d.querySelector('.nj-metric-menu');
    if (!m) return;
    if (!d.open) { m.removeAttribute('style'); return; }
    const vw = window.innerWidth, vh = window.innerHeight;
    const r = d.getBoundingClientRect();
    // measure at its natural size, off screen, before placing it
    m.style.cssText = 'position:fixed;left:0;top:-9999px;right:auto;bottom:auto;visibility:hidden;max-height:none;overflow:visible;';
    const w = Math.min(m.offsetWidth || 0, vw - MENU_MARGIN * 2);
    m.style.width = w + 'px';
    const h = m.offsetHeight || 0;
    const bar = document.querySelector('.nj-actions');
    const below = (bar ? bar.getBoundingClientRect().top : vh) - 8;
    const spaceBelow = below - (r.bottom + 6);
    const spaceAbove = r.top - 6 - MENU_MARGIN;
    let top, cap;
    if (h <= spaceBelow) { top = r.bottom + 6; cap = h; }
    else if (h <= spaceAbove) { top = r.top - 6 - h; cap = h; }
    else {
      // no room on either side: take the roomier one and scroll inside the menu
      const up = spaceAbove > spaceBelow;
      cap = Math.max(120, Math.min(up ? spaceAbove : spaceBelow, vh - MENU_MARGIN * 2));
      top = up ? Math.max(MENU_MARGIN, r.top - 6 - cap) : r.bottom + 6;
    }
    m.style.maxHeight = cap + 'px';
    m.style.overflowY = h > cap ? 'auto' : 'visible';
    m.style.overscrollBehavior = 'contain';
    const left = Math.max(MENU_MARGIN, Math.min(r.right - w, vw - MENU_MARGIN - w));
    m.style.left = left + 'px';
    m.style.top = top + 'px';
    m.style.visibility = '';
  }
  dlg.addEventListener('toggle', (e) => {
    const d = e.target;
    if (!d || d.tagName !== 'DETAILS') return;
    placeMenu(d);
  }, true);
  // A menu is anchored to the viewport, so a scroll or a resize puts it back where it
  // belongs instead of leaving it floating away from its row.
  const replaceMenus = (e) => {
    if (e && e.target && e.target.closest && e.target.closest('.nj-metric-menu')) return;
    $$('.nj-metric').forEach((d) => { if (d.open) placeMenu(d); });
  };
  dlg.addEventListener('scroll', replaceMenus, true);
  window.addEventListener('resize', replaceMenus);

  dlg.addEventListener('pointerdown', (e) => { if (e.target.closest(BLOOM_TARGET)) bloom(e); }, true);

  // ---- Suggest ---------------------------------------------------------------
  // One tap opens the three best looks for the template on screen, best first. Rank 1
  // is the release look: Colorful on the surface that template's content reads best on,
  // the app's own accent, and the number that carries its story. Ranks 2 and 3 change
  // the colour direction and the surface, so the pick is a real choice, not a nudge.
  // Applying a row is the only effect: the button always reads Suggest, and nothing
  // holds a stale copy of settings to restore.
  // Named looks, his call 20 Dec: the look he screenshotted - Duo surface, Peacock accent -
  // is a preset in its own right rather than a one-off, so it can be reached again exactly.
  // His final order, 20 Dec: the three looks he screenshotted in the order 1, 3, 2, then
  // Peacock Duo, then Mono. The green is a Custom pick, so its preset carries its own hex
  // rather than reading whatever Custom currently holds. Mono has no colour of its own -
  // it is the neutral ramp, so its accent is only there to leave the row in a sane place.
  const SUGGEST_PRESETS = [
    { id: 'themeMesh', name: 'App Theme Mesh', style: 'colorful', background: 'mesh', accent: 'theme' },
    { id: 'greenSolid', name: 'Green Solid', style: 'colorful', background: 'solid', accent: 'custom', customAccent: '#00FF00' },
    { id: 'themeSolid', name: 'App Theme Solid', style: 'colorful', background: 'solid', accent: 'theme',
      message: { headline: 'Every class attended is a quiet step closer.', subline: 'Small steps, kept daily.' } },
    { id: 'monoLook', name: 'Mono', style: 'mono', background: 'gradient', accent: 'theme' },
    { id: 'peacockDuo', name: 'Peacock Duo', style: 'duo', background: 'gradient', accent: 'peacock',
      message: { headline: 'Wherever the timetable puts you, be there.', subline: 'The room is where it counts.' } },
    // His call, 20 Dec (app chat 6:07pm): the mesh surface with the Lotus accent - the pink
    // and maroon combination in his screenshot - as a look Suggest can reach.
    { id: 'lotusMesh', name: 'Lotus Mesh', style: 'colorful', background: 'mesh', accent: 'lotus' },
  ];
  // The number each look carries per card: his look keeps the number it was picked with,
  // the others take the card's other lead numbers so the five do not print the same figure.
  const SUGGEST_METRICS = {
    journey: ['daysChanted', 'dailyAverage', 'bestStreak', 'lifetime', 'bestDay', 'daysChanted'],
    milestone: ['lifetime', 'bestStreak', 'daysChanted', 'currentStreak', 'bestDay', 'lifetime'],
    day: ['dayGoal', 'dayCount', 'dayCount', 'dayCount', 'dayGoal', 'dayGoal'],
    practice: ['recentDays', 'currentStreak', 'bestStreak', 'daysChanted', 'lifetime', 'recentDays'],
    words: ['lifetime', 'currentStreak', 'daysChanted', 'dailyAverage', 'bestStreak', 'lifetime'],
    naam: ['lifetime', 'daysChanted', 'dayCount', 'lifetime', 'bestStreak', 'lifetime'],
    chart: ['rangeTotal', 'rangeDays', 'rangeAverage', 'rangeTotal', 'rangeDays', 'rangeTotal'],
    rhythm: ['rangeTotal', 'rangeAverage', 'rangeAverage', 'rangeTotal', 'rangeDays', 'rangeTotal'],
    year: ['yearTotal', 'yearDays', 'lifetime', 'yearTotal', 'bestStreak', 'yearTotal'],
  };
  const suggestPlansFor = (kind) => {
    const metrics = SUGGEST_METRICS[kind] || [];
    return SUGGEST_PRESETS.map((preset, i) => ({ ...preset, metric: metrics[i] || SUGGEST_PRESETS[i].metric }));
  };
  // Tapping Suggest steps through the ranked looks for the card on screen: the first tap
  // applies rank 1, the next rank 2, then rank 3, and the fourth goes back to rank 1, so
  // the button keeps doing something useful instead of going dead. Every control moves
  // with it, accent included, so the colour change is visible on the sheet itself.
  // The step resets to the top for a different card, and also whenever the card no longer
  // matches what the last tap set - after a manual change the next tap is the best one again.
  let suggestStep = 0;
  let suggestKind = null;
  let suggestState = '';
  const suggestSignature = () => JSON.stringify([studio.style, studio.background || 'gradient', studio.accent, studio.customAccent || '', studio.metrics[studio.kind]]);

  // The next look a forward tap will apply, so the button can wear its colour. It is read
  // off the same preset object the apply step uses, so the button and the card cannot end
  // up on two close values.
  function nextSuggestPlan() {
    const plans = suggestPlansFor(studio.kind);
    if (!plans.length) return null;
    const atCurrent = suggestKind === studio.kind && suggestSignature() === suggestState;
    return plans[(atCurrent ? suggestStep : 0) % plans.length];
  }
  const accentOf = (id, hex) => (id === 'custom' ? (hex || customHex()) : accentHex(id));

  // delta +1 is the forward tap, -1 is the back control: the previous look in the same
  // rotation, not an undo of everything.
  function stepSuggest(delta = 1) {
    const plans = suggestPlansFor(studio.kind);
    if (!plans.length) return;
    const atCurrent = suggestKind === studio.kind && suggestSignature() === suggestState;
    const applied = atCurrent ? (suggestStep - 1 + plans.length) % plans.length : 0;
    const idx = delta > 0 ? (atCurrent ? suggestStep : 0) % plans.length : (applied - 1 + plans.length) % plans.length;
    const plan = plans[idx];
    studio.style = plan.style;
    studio.background = plan.background;
    studio.accent = plan.accent;
    // A Custom look carries its own hex, so the accent row shows that green rather than
    // whatever Custom happened to hold, and the hex field opens on it.
    if (plan.accent === 'custom' && plan.customAccent) studio.customAccent = plan.customAccent;
    const customDot = $('[data-accent="custom"]');
    if (customDot) customDot.style.setProperty('--dot', customHex());
    studio.metrics[studio.kind] = plan.metric;
    // His call, 20 Dec: two of the five looks carry the card's message line and three do
    // not, so the rotation shows the card with and without it rather than one way only.
    // Everything else the user turned off stays off.
    const hidden = new Set(studio.hidden);
    if (plan.message) { hidden.delete('message'); studio.presetMessage = plan.message; }
    else { hidden.add('message'); delete studio.presetMessage; }
    studio.hidden = [...hidden];
    suggestKind = studio.kind;
    suggestStep = (idx + 1) % plans.length;
    suggestState = suggestSignature();
    refresh({ motion: true, colour: true });
  }

  // Closing a pick hands focus back to its summary so a keyboard user is not dropped at
  // the top of the sheet. A tap does not take focus, so no ring is left sitting on the row.
  const backToSummary = (details, e) => {
    const sum = details && details.querySelector('summary');
    if (!sum) return;
    if (e && e.detail > 0) { sum.blur(); return; }
    sum.focus({ preventScroll: true });
  };

  dlg.addEventListener('click', async (e) => {
    $$('.nj-metric').forEach((m) => { if (m.open && !m.contains(e.target)) m.open = false; });
    const menu = $('.nj-metric');
    const t = e.target.closest('button, .nj-slide');
    if (!t) return;
    if (t.dataset.kind) { if (t.dataset.kind !== studio.kind) select(t.dataset.kind); return; }
    if ('subjectOption' in t.dataset) {
      const value = t.dataset.subjectOption;
      studio.subject = value;
      const subj = $('.nj-subject');
      if (subj) { subj.open = false; backToSummary(subj, e); }
      refresh({ motion: true });
      return;
    }
    if ('metricOption' in t.dataset) {
      const value = t.dataset.metricOption;
      studio.metrics[studio.kind] = value;
      menu.open = false;
      backToSummary(menu, e);
      refresh({ motion: true });
      return;
    }
    if (t.dataset.command === 'suggest') { stepSuggest(1); return; }
    if (t.dataset.command === 'suggest-back') { stepSuggest(-1); return; }
    if (t.dataset.command === 'close') { dlg.close(); return; }
    if (t.dataset.command === 'next-quote') { delete studio.presetMessage; studio.quote = (studio.quote + 1 + Math.floor(Math.random() * (QUOTES.length - 1))) % QUOTES.length;
      if (studio.kind === 'words') delete studio.metrics.words;
      else studio.hidden = studio.hidden.filter((x) => x !== 'message');
      refresh({ motion: true }); return; }
    if (t.dataset.command === 'save') {
      try { await download(studio.kind); toast('Saved'); } catch (err) { toast("The card couldn't be prepared."); }
      return;
    }
    if (t.dataset.command === 'share' || t.dataset.command === 'story') {
      await shareCard();
      return;
    }
    if (t.dataset.background) {
      if (studio.background === t.dataset.background) return;
      studio.background = t.dataset.background;
      refresh({ motion: true });
      return;
    }
    // A style switch inserts or removes a row and repaints the card where it stands. It
    // does not replay the card's entrance animation: the preview stays put.
    if (t.dataset.style) { if (studio.style !== t.dataset.style) { studio.style = t.dataset.style; refresh({ motion: false }); } return; }
    if (t.hasAttribute('data-swatch')) {
      const hx = $('[data-color-hex]');
      if (hx) hx.value = t.dataset.swatch;
      $$('[data-swatch]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.swatch === t.dataset.swatch)));
      return;
    }
    if (t.hasAttribute('data-color-cancel')) { const cd = $('[data-color-dialog]'); if (cd) cd.hidden = true; return; }
    if (t.hasAttribute('data-color-set')) {
      const hx = $('[data-color-hex]');
      const v = normaliseHex(hx && hx.value);
      if (!v) return;
      applyColour(v);
      const cd = $('[data-color-dialog]');
      if (cd) cd.hidden = true;
      return;
    }
    if (t.dataset.accent) { if (t.dataset.accent === 'custom') { const cd = $('[data-color-dialog]'); if (cd) { const hx = $('[data-color-hex]'); if (hx) hx.value = customHex(); $$('[data-swatch]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.swatch === customHex().toUpperCase()))); cd.hidden = false; } return; } if (studio.accent !== t.dataset.accent) { studio.accent = t.dataset.accent; refresh({ motion: true, colour: true }); } return; }
    if (t.dataset.trend) { studio.cards[studio.kind].trend = t.dataset.trend; refresh({ motion: true }); return; }
  });

  dlg.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.toggle) {
      const el2 = el.dataset.toggle;
      studio.hidden = el.checked ? studio.hidden.filter((x) => x !== el2) : [...new Set([...studio.hidden, el2])];
      // Turning Message on by hand asks for the card's own line, not the last look's.
      if (el2 === 'message') delete studio.presetMessage;
      // A switch can take another row away with it - turning the subject chip off leaves
      // the Subject row with nothing to print - so the whole sheet refreshes, not just the
      // card. Otherwise the row would sit there doing nothing until the next repaint.
      refresh({ motion: true });
      return;
    }
    if (el.dataset.field === 'until') { studio.cards[studio.kind].until = el.value || today; refresh({ motion: true }); return; }
  });

  dlg.addEventListener('input', (e) => {
    if (e.target.dataset.field === 'name') {
      studio.name = e.target.value.slice(0, 30);
      keepName(studio.name);
      $('[data-name-count]').textContent = `${studio.name.length}/30`;
      paintPreviews({ motion: true });
    }
  });

  $('.nj-metric').addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !$('.nj-metric').open) return;
    event.preventDefault();
    $('.nj-metric').open = false;
    $('.nj-metric summary').focus();
  });

  // A touch swipe never reaches us as a pointerup: the browser hands the gesture to the
  // carousel's own scrolling and cancels the pointer, which is why swiping used to move
  // the cards while the selected card, the name, the dot and every control stayed on
  // Journey. Selection follows the scroll instead. Whichever card settles nearest the
  // centre becomes the selected card, and the settings below repoint at it.
  const carousel = $('.nj-carousel');
  let settleTimer = 0;
  const centredKind = () => {
    const box = carousel.getBoundingClientRect();
    const mid = box.left + box.width / 2;
    let best = null;
    let bestD = Infinity;
    $$('.nj-slide').forEach((b) => {
      const r = b.getBoundingClientRect();
      const d = Math.abs(r.left + r.width / 2 - mid);
      if (d < bestD) { bestD = d; best = b.dataset.kind; }
    });
    return best;
  };
  carousel.addEventListener('scroll', () => {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      const kind = centredKind();
      if (kind && kind !== studio.kind) select(kind, { scroll: false });
    }, 130);
  }, { passive: true });
  carousel.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = KINDS.findIndex(([id]) => id === studio.kind);
    const next = Math.min(KINDS.length - 1, Math.max(0, i + (e.key === 'ArrowRight' ? 1 : -1)));
    select(KINDS[next][0]);
  });

  dlg.addEventListener('close', () => {
    stopSpring();
    clearTimeout(settleTimer);
    cancelAnimationFrame(previewQueue);
    reducedMotion.removeEventListener('change', onMotionPreference);
    dlg.remove();
    if (previous && previous.focus) previous.focus();
  });

  refresh();
  select('journey', { scroll: false });
  // warm the card straight away: the first tap should already have a file to hand over.
  // It runs after refresh() because warmBlob() reads blobKey/blobCache, which are declared
  // further down: calling it next to showModal() threw a TDZ error and killed the whole sheet.
  warmBlob();
  setTimeout(() => dlg.classList.add('is-ready'), 20);
}
