// Share Your Journey card kit.
// Nine templates, three styles, three formats, laid out on a 360-wide canvas and
// exported at 3x, following the Naam Jap Counter card system.
import { paletteFor, adjustColor, BLOB_VARIANTS, whiteA } from './palette.js';

export const FORMATS = {
  story: { w: 360, h: 640, ratio: '9:16', label: 'Story' },
  post: { w: 360, h: 450, ratio: '4:5', label: 'Portrait' },
  square: { w: 360, h: 360, ratio: '1:1', label: 'Square' },
};

export const MARGINS = {
  story: { top: 58, lead: 28, trail: 28, bottom: 52 },
  post: { top: 30, lead: 26, trail: 26, bottom: 26 },
  square: { top: 26, lead: 24, trail: 26, bottom: 22 },
};

export const TYPE = {
  story: { hero: 58, giant: 112, headline: 21, statValue: 21, gap: 14, side: 0 },
  post: { hero: 48, giant: 88, headline: 18, statValue: 19, gap: 12, side: 132 },
  square: { hero: 42, giant: 72, headline: 16, statValue: 17, gap: 10, side: 116 },
};

export const KIND_BLOBS = { journey: 0, milestone: 1, day: 1, practice: 2, words: 0, naam: 2, chart: 1, rhythm: 2, year: 0, recap: 1 };

const BASE_SERIF = 'Georgia, "Times New Roman", "DejaVu Serif", serif';
const BASE_SANS = 'system-ui, "Segoe UI", Roboto, Arial, "DejaVu Sans", sans-serif';

// Typography combos. Classic is the system pairing the cards shipped with; the other two use
// the Fraunces and DM Sans files the site already serves from share/fonts, with system fallbacks.
export const TYPEFACES = {
  classic: { serif: BASE_SERIF, sans: BASE_SANS },
  fraunces: { serif: '"SA Fraunces", ' + BASE_SERIF, sans: '"SA DM Sans", ' + BASE_SANS },
  modern: { serif: '"SA DM Sans", ' + BASE_SANS, sans: '"SA DM Sans", ' + BASE_SANS },
};

let SERIF = TYPEFACES.classic.serif;
let SANS = TYPEFACES.classic.sans;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function cssColor(hex) {
  const h = String(hex);
  if (h.length === 9) {
    const a = parseInt(h.slice(7, 9), 16) / 255;
    return `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`;
  }
  return h;
}

function font(size, family, weight = 400, italic = false) {
  return `${italic ? 'italic ' : ''}${weight} ${size}px ${family}`;
}

function measure(ctx, text, f, track = 0) {
  ctx.save();
  ctx.font = f;
  const plain = ctx.measureText(text).width;
  let tracked = plain;
  try {
    ctx.letterSpacing = `${track}px`;
    tracked = ctx.measureText(text).width;
  } catch (e) {}
  ctx.restore();
  if (track) tracked = Math.max(tracked, plain + track * Math.max(0, String(text).length - 1));
  return tracked;
}

function wrap(ctx, text, maxW, f, track = 0, maxLines = 99) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? line + ' ' + word : word;
    if (measure(ctx, next, f, track) <= maxW || !line) line = next;
    else { lines.push(line); line = word; }
    if (lines.length === maxLines) break;
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}

function drawText(ctx, text, x, y, { f, color, align = 'left', track = 0, baseline = 'alphabetic' }) {
  ctx.save();
  ctx.font = f;
  ctx.fillStyle = cssColor(color);
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  try { ctx.letterSpacing = `${track}px`; } catch (e) {}
  ctx.fillText(text, x, y);
  ctx.restore();
}

// A number is the hero: shrink to fit, never wrap.
function fitNumber(ctx, text, size, maxW, family = SERIF, weight = 300) {
  let s = size;
  let f = font(s, family, weight);
  while (s > 12 && measure(ctx, text, f) > maxW) { s -= 1; f = font(s, family, weight); }
  return { size: s, font: f, width: measure(ctx, text, f) };
}

function gradientNumber(ctx, text, x, y, size, maxW, pal, weight = 200) {
  const fit = fitNumber(ctx, text, size, maxW, SERIF, weight);
  const grad = ctx.createLinearGradient(0, y - fit.size * 0.78, 0, y);
  grad.addColorStop(0, cssColor(pal.ink));
  grad.addColorStop(1, cssColor(pal.accent));
  ctx.save();
  ctx.font = fit.font;
  ctx.fillStyle = grad;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
  ctx.restore();
  return fit;
}

// ---------------------------------------------------------------- backdrop

function noiseTile() {
  if (noiseTile.cache) return noiseTile.cache;
  const n = 384;
  const c = document.createElement('canvas');
  c.width = n; c.height = n;
  const x = c.getContext('2d');
  const img = x.createImageData(n, n);
  let seed = 20261214;
  for (let i = 0; i < n * n; i++) {
    seed = (1664525 * seed + 1013904223) >>> 0;
    const v = 128 + ((seed >>> 16) % 96) - 48;
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  noiseTile.cache = c;
  return c;
}

function backdropBase(ctx, w, h, pal, variant) {
  ctx.fillStyle = cssColor(pal.base);
  ctx.fillRect(0, 0, w, h);

  const long = Math.max(w, h);
  ctx.save();
  ctx.globalAlpha = 0.55;
  for (const [fx, fy, fr, ci] of BLOB_VARIANTS[variant]) {
    const cx = w * fx, cy = h * fy, r = long * fr;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    const col = cssColor(pal.blobs[ci]);
    g.addColorStop(0, col);
    g.addColorStop(1, col.replace(/rgba\(([^)]+),[^,]+\)$/, 'rgba($1,0)'));
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  ctx.restore();

  // diagonal band of the base colour
  const band = ctx.createLinearGradient(0, 0, w, h);
  band.addColorStop(0, cssColor(pal.base));
  band.addColorStop(0.25, cssColor(withAlphaHex(pal.base, 0.0)));
  band.addColorStop(0.42, cssColor(withAlphaHex(pal.ink, pal.isLight ? 0.02 : 0.05)));
  band.addColorStop(0.6, cssColor(withAlphaHex(pal.base, 0.0)));
  band.addColorStop(1, cssColor(pal.base));
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, w, h);

  // centre vignette
  const vg = ctx.createRadialGradient(w / 2, h / 2, long * 0.375, w / 2, h / 2, long * 0.8);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, `rgba(0,0,0,${pal.isLight ? 0.05 : 0.38})`);
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);

  // grain
  const tile = noiseTile();
  const s = 0.333;
  ctx.save();
  ctx.globalAlpha = pal.grainOpacity;
  ctx.globalCompositeOperation = pal.isLight ? 'overlay' : 'multiply';
  for (let y = 0; y < h; y += tile.height * s) {
    for (let x = 0; x < w; x += tile.width * s) {
      ctx.drawImage(tile, x, y, tile.width * s, tile.height * s);
    }
  }
  ctx.restore();
}

export const BACKGROUNDS = [
  ['mesh', 'Mesh'],
  ['solid', 'Solid'],
  ['gradient', 'Gradient'],
];

// Gradient is the backdrop the cards shipped with; the other five are quieter variants of it.
function backdrop(ctx, w, h, pal, variant, mode) {
  if (mode && ['mesh', 'solid', 'gradient'].indexOf(mode) < 0) mode = 'gradient';
  if (!mode || mode === 'gradient') return backdropBase(ctx, w, h, pal, variant);
  const long = Math.max(w, h);
  ctx.fillStyle = cssColor(pal.base);
  ctx.fillRect(0, 0, w, h);
  if (mode === 'mesh' || mode === 'radial') {
    const spots = mode === 'mesh'
      ? [[0.18, 0.16, 0.95], [0.86, 0.3, 0.9], [0.28, 0.86, 0.85], [0.78, 0.92, 0.8]]
      : [[0.74, 0.16, 1.05]];
    ctx.save();
    ctx.globalAlpha = mode === 'mesh' ? 0.42 : 0.5;
    spots.forEach(([fx, fy, fr], i) => {
      const cx = w * fx, cy = h * fy, rr2 = long * fr;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr2);
      const col = cssColor(pal.blobs[i % pal.blobs.length]);
      g.addColorStop(0, col);
      g.addColorStop(1, col.replace(/rgba\(([^)]+),[^,]+\)$/, 'rgba($1,0)'));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    ctx.restore();
    const vg = ctx.createRadialGradient(w / 2, h / 2, long * 0.4, w / 2, h / 2, long * 0.85);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,' + (pal.isLight ? 0.04 : 0.3) + ')');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
  }
  if (mode === 'paper') {
    ctx.save();
    ctx.strokeStyle = withAlphaHex(pal.ink, pal.isLight ? 0.05 : 0.06);
    ctx.lineWidth = 0.6;
    for (let y = 6; y < h; y += 7) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (mode === 'pattern') {
    ctx.save();
    ctx.fillStyle = withAlphaHex(pal.ink, pal.isLight ? 0.06 : 0.07);
    const step = Math.max(14, long * 0.045);
    for (let y = step; y < h; y += step) {
      for (let x = step; x < w; x += step) {
        ctx.beginPath();
        ctx.arc(x, y, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
  const tile = noiseTile();
  const s = 0.333;
  ctx.save();
  ctx.globalAlpha = mode === 'paper' ? Math.min(1, pal.grainOpacity * 1.6) : pal.grainOpacity;
  ctx.globalCompositeOperation = pal.isLight ? 'overlay' : 'multiply';
  for (let y = 0; y < h; y += tile.height * s) {
    for (let x = 0; x < w; x += tile.width * s) {
      ctx.drawImage(tile, x, y, tile.width * s, tile.height * s);
    }
  }
  ctx.restore();
}

function withAlphaHex(hex, a) {
  const h = String(hex);
  if (h.length === 9) return h.slice(0, 7) + Math.round(a * 255).toString(16).padStart(2, '0');
  return h + Math.round(a * 255).toString(16).padStart(2, '0');
}

// ---------------------------------------------------------------- pieces

function glassPanel(ctx, x, y, w, h, pal, radius = 20) {
  rr(ctx, x, y, w, h, radius);
  ctx.fillStyle = cssColor(pal.panelFill);
  ctx.fill();
  ctx.save();
  ctx.lineWidth = 0.8;
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, cssColor(pal.panelStroke[0]));
  g.addColorStop(0.5, cssColor(pal.panelStroke[1]));
  g.addColorStop(1, cssColor(pal.panelStroke[2]));
  ctx.strokeStyle = g;
  ctx.stroke();
  ctx.restore();
}

function glassDisc(ctx, cx, cy, r, pal) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = withAlphaHex(pal.base, 0.2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.97, 0, Math.PI * 2);
  ctx.fillStyle = cssColor(pal.panelFill);
  ctx.fill();
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  glow.addColorStop(0, withAlphaHex(pal.accent, pal.isLight ? 0.12 : 0.24));
  glow.addColorStop(1, withAlphaHex(pal.accent, 0));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.97, 0, Math.PI * 2);
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = cssColor(pal.panelStroke[0]);
  ctx.stroke();
}

function hexPath(ctx, cx, cy, w, h, r) {
  const rx = w / 2, ry = h / 2;
  const pts = [[cx, cy - ry], [cx + rx, cy - ry * 0.52], [cx + rx, cy + ry * 0.52], [cx, cy + ry], [cx - rx, cy + ry * 0.52], [cx - rx, cy - ry * 0.52]];
  const n = pts.length;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n], cur = pts[i], next = pts[(i + 1) % n];
    const d1 = Math.hypot(prev[0] - cur[0], prev[1] - cur[1]) || 1;
    const d2 = Math.hypot(next[0] - cur[0], next[1] - cur[1]) || 1;
    const p1x = cur[0] + (prev[0] - cur[0]) * (r / d1), p1y = cur[1] + (prev[1] - cur[1]) * (r / d1);
    const p2x = cur[0] + (next[0] - cur[0]) * (r / d2), p2y = cur[1] + (next[1] - cur[1]) * (r / d2);
    if (i === 0) ctx.moveTo(p1x, p1y); else ctx.lineTo(p1x, p1y);
    ctx.quadraticCurveTo(cur[0], cur[1], p2x, p2y);
  }
  ctx.closePath();
}
const BADGE = { top: '#F4F1FF', bottom: '#C2B5F2', edge: 'rgba(139,123,196,0.45)', ink: '#2A2344', spark: 'rgba(74,64,118,0.55)', ribTop: '#DBD3FB', ribBot: '#C6B8F1' };
function sparkleMark(ctx, cx, cy, r, pal) {
  ctx.save();
  ctx.strokeStyle = BADGE.spark;
  ctx.lineWidth = Math.max(1, r * 0.26);
  ctx.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const ang = (Math.PI / 4) * i - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.52;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad);
    ctx.stroke();
  }
  ctx.restore();
}
function mixBadge(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(String(a).slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(String(b).slice(i, i + 2), 16));
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
function ribbonTails(ctx, cx, cy, w, drop, pal) {
  const strapW = w * 0.26, splay = w * 0.15;
  for (const dir of [-1, 1]) {
    const topX = cx + dir * w * 0.10, botX = cx + dir * (w * 0.10 + splay);
    const half = strapW / 2;
    ctx.beginPath();
    ctx.moveTo(topX - half, cy);
    ctx.lineTo(topX + half, cy);
    ctx.lineTo(botX + half, cy + drop);
    ctx.lineTo(botX, cy + drop - strapW * 0.45);
    ctx.lineTo(botX - half, cy + drop);
    ctx.closePath();
    const rg = ctx.createLinearGradient(0, cy, 0, cy + drop);
    rg.addColorStop(0, BADGE.ribTop);
    rg.addColorStop(1, BADGE.ribBot);
    ctx.fillStyle = rg;
    ctx.fill();
  }
}

function ornament(ctx, cx, y, pal, maxW = 150) {
  const w = Math.min(maxW, 150);
  const left = cx - w / 2, right = cx + w / 2;
  const g1 = ctx.createLinearGradient(left, 0, cx, 0);
  g1.addColorStop(0, withAlphaHex(pal.ink, 0));
  g1.addColorStop(1, withAlphaHex(pal.ink, 0.35));
  ctx.strokeStyle = g1;
  ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(cx - 8, y); ctx.stroke();
  const g2 = ctx.createLinearGradient(cx, 0, right, 0);
  g2.addColorStop(0, withAlphaHex(pal.ink, 0.35));
  g2.addColorStop(1, withAlphaHex(pal.ink, 0));
  ctx.strokeStyle = g2;
  ctx.beginPath(); ctx.moveTo(cx + 8, y); ctx.lineTo(right, y); ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, y, 2.5, 0, Math.PI * 2);
  ctx.fillStyle = cssColor(pal.accent);
  ctx.fill();
}

// A long subject name shrinks a little instead of losing words to the line cap.
function chipMetrics(ctx, text, maxW, scale) {
  const padX = 11 * scale, padY = 7 * scale, dot = 5 * scale, gap = 7 * scale;
  const inner = Math.max(40, maxW - padX * 2 - dot - gap);
  const flat = String(text).split(/\s+/).filter(Boolean).join(' ');
  let size = 14 * scale;
  let f = font(size, SERIF, 400);
  let lines = wrap(ctx, text, inner, f, 0, 2);
  let guard = 0;
  while (size > 10 * scale && lines.join(' ') !== flat && guard++ < 16) {
    size -= 0.5 * scale;
    f = font(size, SERIF, 400);
    lines = wrap(ctx, text, inner, f, 0, 2);
  }
  if (lines.join(' ') !== flat) lines = wrap(ctx, text, inner, f, 0, 3);
  const lineH = 19 * scale * (size / (14 * scale));
  return { size, f, lines, lineH, padX, padY, dot, gap, h: lines.length * lineH + padY * 2 };
}

function naamChip(ctx, text, x, y, maxW, pal, scale) {
  const m = chipMetrics(ctx, text, maxW, scale);
  const { f, lines, lineH, padX, padY, dot, gap } = m;
  const w = Math.min(maxW, Math.max(...lines.map((l) => measure(ctx, l, f))) + padX * 2 + dot + gap);
  const h = m.h;
  glassPanel(ctx, x, y, w, h, pal, 18 * scale);
  ctx.beginPath();
  ctx.arc(x + padX + dot / 2, y + padY + lineH / 2, dot / 2, 0, Math.PI * 2);
  ctx.fillStyle = cssColor(pal.accent);
  ctx.fill();
  lines.forEach((l, i) => drawText(ctx, l, x + padX + dot + gap, y + padY + lineH * (i + 0.78), { f, color: pal.ink }));
  return { w, h };
}

// The chip's own width decides its centring, so long names do not drift off axis.
function chipWidth(ctx, text, maxW, scale) {
  const m = chipMetrics(ctx, text, maxW, scale);
  return Math.min(maxW, Math.max(...m.lines.map((l) => measure(ctx, l, m.f))) + m.padX * 2 + m.dot + m.gap);
}

function statsPanel(ctx, stats, x, y, w, pal, scale, type, duoRef = false) {
  if (!stats.length) return 0;
  // a single stat sizes to itself instead of stretching across the whole card
  if (stats.length === 1) {
    const ww = w * 0.42;
    x = x + (w - ww) / 2;
    w = ww;
  }
  // The reference panel keeps its four cells at full size with no rules between them
  // and a little more air inside, so the Duo Journey card drops the shrink and the rules.
  const shrink = stats.length > 3 && !duoRef ? 0.85 : 1;
  const s = scale * shrink;
  const padV = (duoRef ? 14.8 : 12) * s, padH = 4 * s;
  const valueSize = (type.statValue - (duoRef ? 1 : 2)) * s;
  const labelTrack = duoRef ? -0.35 : 0;
  let labelSize = (duoRef ? 10.2 : 10.5) * s;
  const inner = w - padH * 2;
  const cellW = inner / stats.length;
  const room = cellW - (duoRef ? 1 : 6) * s;
  // The reference keeps every label on one line; shrink the shared size just enough
  // for the longest one rather than letting a cell wrap to two.
  if (duoRef) {
    const widest = Math.max(...stats.map((st) => measure(ctx, st.label, font(labelSize, SANS, 500)) + labelTrack * (st.label.length - 1)));
    if (widest > room) labelSize *= room / widest;
  }
  const vf = font(valueSize, SERIF, 400);
  const lf = font(labelSize, SANS, 500);
  const labelLines = stats.map((st) => wrap(ctx, st.label, room - labelTrack * (st.label.length - 1), lf, 0, 2));
  // Measured off the reference: a clear band of air between the number and its label,
  // and a line box only as tall as the label itself.
  const gap = (duoRef ? 5.4 : 3) * s;
  const labelH = Math.max(...labelLines.map((l) => l.length)) * (duoRef ? 9.2 : 13.5) * s;
  const h = padV * 2 + valueSize * 1.02 + gap + labelH;
  if (duoRef) {
    // The reference panel sits raised on the card: a soft shadow all round, a touch
    // heavier below, and a hair of white rim just inside its edge. Measured off his
    // card: the paper reads 237, the row under the panel 233, the rim 247, the fill 245.
    ctx.save();
    ctx.shadowColor = 'rgba(23,28,75,0.10)';
    ctx.shadowBlur = 2.2 * s;
    ctx.shadowOffsetY = 0.25 * s;
    rr(ctx, x, y, w, h, 18 * s);
    ctx.fillStyle = '#F0F3FC';
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.40)';
    ctx.lineWidth = 1 * s;
    rr(ctx, x + 0.5 * s, y + 0.5 * s, w - 1 * s, h - 1 * s, 17.5 * s);
    ctx.stroke();
  } else {
    glassPanel(ctx, x, y, w, h, pal, 20 * s);
  }
  if (duoRef) {
    // The reference does rule between its cells, just very faintly: a 1px line about
    // 10 lum under the panel fill, inset 13 from the panel top and 15 from the bottom,
    // easing in and out at each end. Measured off his card row by row.
    const top = y + 14.2 * s, bot = y + h - 16.6 * s;
    for (let i = 1; i < stats.length; i++) {
      // Snap to the nearest half device pixel so the rule stays a crisp single pixel
      // at preview scale instead of splitting across two.
      const lx = (Math.round((x + padH + cellW * i) * s - 0.5) + 0.5) / s;
      const lg = ctx.createLinearGradient(0, top, 0, bot);
      lg.addColorStop(0, 'rgba(230,232,241,0)');
      lg.addColorStop(.20, 'rgba(230,232,241,1)');
      lg.addColorStop(.90, 'rgba(230,232,241,1)');
      lg.addColorStop(1, 'rgba(230,232,241,0)');
      ctx.strokeStyle = lg;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(lx, top); ctx.lineTo(lx, bot); ctx.stroke();
    }
  }
  stats.forEach((st, i) => {
    const cx = x + padH + cellW * (i + 0.5);
    drawText(ctx, String(st.value), cx, y + padV + valueSize * 0.92, { f: vf, color: pal.ink, align: 'center' });
    labelLines[i].forEach((line, li) => {
      drawText(ctx, line, cx, y + padV + valueSize * 1.02 + gap + labelSize * (li + 0.95), { f: lf, color: duoRef ? '#5C5E72' : (pal.inkMuted || pal.inkSecondary), align: 'center', track: labelTrack });
    });
    if (i && !duoRef) {
      ctx.strokeStyle = withAlphaHex(pal.ink, 0.12);
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(x + padH + cellW * i, y + padV + 4 * s);
      ctx.lineTo(x + padH + cellW * i, y + h - padV - 4 * s);
      ctx.stroke();
    }
  });
  return h;
}

function appMark(ctx, x, y, size) {
  // the SmartAttend mark, drawn from the app icon: rounded tile, the arc,
  // the slash and the two dots. Fixed brand colours, like any logo.
  const s = size / 256;
  rr(ctx, x, y, size, size, 56 * s);
  ctx.fillStyle = '#0F5E57';
  ctx.fill();
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#F4EFE6';
  ctx.lineWidth = 36 * s;
  ctx.beginPath();
  ctx.arc(x + 128 * s, y + 128 * s, 96 * s, -Math.PI / 2, Math.PI * 1.2);
  ctx.stroke();
  ctx.lineWidth = 24 * s;
  ctx.beginPath();
  ctx.moveTo(x + 168 * s, y + 86 * s);
  ctx.lineTo(x + 88 * s, y + 170 * s);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + 102 * s, y + 100 * s, 24 * s, 0, Math.PI * 2);
  ctx.fillStyle = '#F2A93B';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 154 * s, y + 156 * s, 24 * s, 0, Math.PI * 2);
  ctx.fillStyle = '#1FB5A6';
  ctx.fill();
  ctx.restore();
}

function footer(ctx, x, y, w, pal, copy, icon, duoRef = false) {
  // The reference has nothing between the panel and the credit row, so the Duo card
  // drops the hairline the other cards use.
  if (!duoRef) {
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, withAlphaHex(pal.ink, 0.22));
    g.addColorStop(1, withAlphaHex(pal.ink, 0.04));
    ctx.strokeStyle = g;
    ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.stroke();
  }

  const top = y + 12;
  const size = duoRef ? 29 : 30;
  appMark(ctx, x, top, size);
  const tx = x + size + 11;
  const smallSize = duoRef ? 11.8 : 9.6;
  const bigSize = duoRef ? 14 : 13;
  const fSmall = font(smallSize, SANS, 500);
  const fBig = font(bigSize, SANS, 600);
  const gap = duoRef ? 2.4 : 3.4;
  const lines = copy || [];
  const heights = lines.map((parts) => (parts.some((p) => p.bold) ? bigSize : smallSize));
  const blockH = heights.reduce((a, b) => a + b, 0) + gap * Math.max(0, lines.length - 1);
  let cy = top + (size - blockH) / 2;
  lines.forEach((parts, i) => {
    const lh = heights[i];
    let cx = tx;
    for (const part of parts) {
      const f = part.bold ? fBig : fSmall;
      drawText(ctx, part.text, cx, cy + lh / 2, { f, color: part.bold ? pal.ink : (duoRef ? withAlphaHex(pal.ink, .79) : (pal.inkMuted || pal.inkSecondary)), baseline: 'middle' });
      cx += measure(ctx, part.text, f);
    }
    cy += lh + gap;
  });
  return top + size - y;
}

// ---------------------------------------------------------------- figures

function mandala(ctx, cx, cy, side, weeks, pal) {
  const r = side / 2;
  glassDisc(ctx, cx, cy, r * 0.75, pal);
  const maxW = Math.max(1, ...weeks.map((w) => w.value));
  const width = Math.max(1.2, side * 0.0115);
  weeks.forEach((wk, i) => {
    const a = -Math.PI / 2 + (Math.PI * 2 * i) / weeks.length;
    const fill = 0.16 + 0.84 * Math.sqrt(maxW ? wk.value / maxW : 0);
    const inner = r * 0.46, outer = inner + r * 0.34 * fill;
    const g = ctx.createLinearGradient(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner, cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
    g.addColorStop(0, cssColor(pal.accent));
    g.addColorStop(1, cssColor(pal.accentEnd));
    ctx.save();
    ctx.globalAlpha = 0.45 + 0.55 * fill;
    ctx.strokeStyle = g;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
    ctx.stroke();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer, width * 0.62, 0, Math.PI * 2);
    ctx.fillStyle = cssColor(pal.unlit);
    ctx.fill();
  });
  ctx.beginPath();
  ctx.arc(cx, cy, r - 2.2 * width, 0, Math.PI * 2);
  ctx.strokeStyle = withAlphaHex(pal.ink, 0.18);
  ctx.lineWidth = 0.7;
  ctx.stroke();
  ctx.save();
  ctx.shadowColor = cssColor(pal.accent);
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = cssColor(pal.accent);
  ctx.fill();
  ctx.restore();
}

// Compress the same chronological weekly window, without dropping any week.
// A band's mean, not its total, avoids favoring a band merely for containing more weeks.
export function duoMarkBands(weeks) {
  const count = Math.min(7, weeks.length);
  return Array.from({ length: count }, (_, i) => {
    const slice = weeks.slice(Math.floor(i * weeks.length / count), Math.floor((i + 1) * weeks.length / count));
    return { average: slice.reduce((sum, week) => sum + week.value, 0) / slice.length, weeks: slice.length };
  });
}

function duoMandala(ctx, cx, cy, side, weeks, pal, strokeSide = side, opts = {}) {
  const r = side / 2;
  const ringRadius = r * .33;
  const ink = pal.accent; // Dark version of the selected Duo hue, not white on a light card.
  const dot = pal.accentEnd;
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, .34 * r);
  if (opts.whiteGlow) {
    // The reference keeps a white field inside the ring: white-grey near the ring,
    // shading back through a violet cast toward the dot. These stops are sampled
    // off his card at 0, .10, .20, .40, .60, .80 and .95 of the ring radius, and
    // the last one settles into the card paper so there is no edge.
    const disc = ctx.createRadialGradient(cx, cy, 0, cx, cy, ringRadius);
    disc.addColorStop(0, '#C0C2DB');
    disc.addColorStop(.10, '#C5C7DE');
    disc.addColorStop(.20, '#D8D8E4');
    disc.addColorStop(.40, '#E1E1EC');
    disc.addColorStop(.60, '#E7E7F1');
    disc.addColorStop(.80, '#EDEDF8');
    disc.addColorStop(.95, '#E8E8F9');
    disc.addColorStop(1, '#E6E7FB');
    ctx.fillStyle = disc;
    ctx.beginPath(); ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2); ctx.fill();
  } else {
    glow.addColorStop(0, withAlphaHex(dot, .28));
    glow.addColorStop(.45, withAlphaHex(dot, .065));
    glow.addColorStop(1, withAlphaHex(dot, 0));
  }
  if (!opts.whiteGlow) { ctx.fillStyle = glow; ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r); }
  for (const [radius, opacity] of [[.30, .04], [.33, .07]]) {
    ctx.strokeStyle = withAlphaHex(ink, opacity); ctx.lineWidth = Math.max(.45, r * .008);
    ctx.beginPath(); ctx.arc(cx, cy, r * radius, 0, Math.PI * 2); ctx.stroke();
  }
  // A spaced, dotted arc, not another solid ring.
  const arc = r * .355;
  ctx.fillStyle = withAlphaHex(ink, .13);
  for (let i = 0; i < 66; i++) {
    const a = (-112 + i * (360 / 66)) * Math.PI / 180;
    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * arc, cy + Math.sin(a) * arc, Math.max(.34, .0042 * r), 0, Math.PI * 2); ctx.fill();
  }
  // Length ratios measured from visible endpoints against the reference's
  // outer solid ring (~46px). Attendance continues to set each ray's opacity.
  const shapes = [
    [-98, 32 / 46, .96], [-124, 31 / 46, .91], [-151, 33 / 46, .86], [-178, 6 / 46, .29],
    [-193, 7 / 46, .34], [-225, 16 / 46, .58], [-232, 23 / 46, .72],
  ];
  const bands = duoMarkBands(weeks);
  const peak = Math.max(1, ...bands.map(b => b.average));
  bands.forEach(({ average }, i) => {
    const [deg, ratio, prominence] = shapes[i];
    const amount = Math.sqrt(average / peak);
    const a = deg * Math.PI / 180, x = Math.cos(a), y = Math.sin(a);
    const from = r * .352, to = from + ringRadius * ratio;
    // Reference ink runs 0.53-0.98 alpha: a high floor keeps a quiet week's ray
    // dark instead of washing it out, attendance still shades the top of the range.
    const alpha = .52 + .46 * prominence * amount;
    ctx.strokeStyle = withAlphaHex(ink, alpha);
    // 0.039 of the ring radius, measured off the reference's ray stroke.
    ctx.lineWidth = ringRadius * .039;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(cx + x * from, cy + y * from);
    ctx.lineTo(cx + x * to, cy + y * to);
    ctx.stroke();
  });
  if (opts.blush && !opts.whiteGlow) {
    // The reference dot carries a soft violet blush out into the field around it.
    const blushR = .16 * r;
    const blush = ctx.createRadialGradient(cx, cy, 0, cx, cy, blushR);
    blush.addColorStop(0, withAlphaHex(dot, .24));
    blush.addColorStop(.5, withAlphaHex(dot, .10));
    blush.addColorStop(1, withAlphaHex(dot, 0));
    ctx.fillStyle = blush;
    ctx.beginPath(); ctx.arc(cx, cy, blushR, 0, Math.PI * 2); ctx.fill();
  }
  // One solid dot, like the reference's: no white pinhole in the middle.
  ctx.fillStyle = cssColor(dot);
  ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, Math.PI * 2); ctx.fill();
}

function progressRing(ctx, cx, cy, size, progress, pal, centre, layer, bold) {
  if (layer !== 'content') {
    const r = size / 2;
    glassDisc(ctx, cx, cy, r * 0.83, pal);
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
    ctx.strokeStyle = withAlphaHex(pal.ink, bold ? 0.17 : 0.12);
    ctx.lineWidth = size * 0.035;
    ctx.stroke();
    const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    g.addColorStop(0, cssColor(pal.accent));
    g.addColorStop(1, cssColor(pal.accentEnd));
    ctx.save();
    ctx.shadowColor = cssColor(pal.accent);
    ctx.shadowBlur = size * 0.08;
    ctx.beginPath();
    const shown = bold ? clamp(progress, 0, 1) * 0.965 : clamp(progress, 0, 1);
    ctx.arc(cx, cy, r * 0.86, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * shown);
    ctx.strokeStyle = g;
    ctx.lineWidth = size * (bold ? 0.06 : 0.035);
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }
  if (centre && layer !== 'visual') {
    const vs = size * 0.2;
    const vy = cy - size * 0.025 + (centre.caption ? 0 : size * 0.075);
    drawText(ctx, centre.value, cx, vy, { f: font(vs, SERIF, 300), color: pal.ink, align: 'center' });
    if (centre.caption) {
      drawText(ctx, centre.caption, cx, vy + Math.max(9, size * 0.052) + 6, { f: font(Math.max(9, size * 0.052), SANS, 500), color: pal.inkSecondary, align: 'center' });
    }
  }
}

function pillBars(ctx, x, y, w, h, values, pal) {
  const n = values.length || 1;
  const gap = 2;
  const bw = Math.max(1, (w - gap * (n - 1)) / n);
  values.forEach((v, i) => {
    const bx = x + i * (bw + gap);
    rr(ctx, bx, y, bw, h, Math.min(bw / 2, 3));
    ctx.fillStyle = cssColor(pal.unlit);
    ctx.fill();
    const bh = Math.max(2, h * clamp(v, 0, 1));
    const g = ctx.createLinearGradient(0, y + h - bh, 0, y + h);
    g.addColorStop(0, cssColor(pal.accent));
    g.addColorStop(1, cssColor(pal.accentEnd));
    rr(ctx, bx, y + h - bh, bw, bh, Math.min(bw / 2, 3));
    ctx.fillStyle = g;
    ctx.fill();
  });
}

function growthLine(ctx, x, y, w, h, values, pal) {
  if (values.length < 2) return;
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const pt = (i, v) => [x + (w * i) / (values.length - 1), y + h - ((v - min) / span) * h * 0.92 - h * 0.04];
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  values.forEach((v, i) => { const [px, py] = pt(i, v); ctx.lineTo(px, py); });
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  const wash = ctx.createLinearGradient(0, y, 0, y + h);
  wash.addColorStop(0, withAlphaHex(pal.accent, 0.15));
  wash.addColorStop(1, withAlphaHex(pal.accent, 0));
  ctx.fillStyle = wash;
  ctx.fill();
  ctx.beginPath();
  values.forEach((v, i) => { const [px, py] = pt(i, v); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
  ctx.strokeStyle = cssColor(pal.accent);
  ctx.lineWidth = 1.6;
  ctx.stroke();
  const [ex, ey] = pt(values.length - 1, values[values.length - 1]);
  ctx.beginPath();
  ctx.arc(ex, ey, 2.6, 0, Math.PI * 2);
  ctx.fillStyle = cssColor(pal.accent);
  ctx.fill();
}

function weekdayBars(ctx, x, y, w, h, days, pal) {
  const n = 7;
  const bw = Math.min(14, w / n);
  const step = w / n;
  const max = Math.max(1, ...days.map((d) => d.value));
  days.forEach((d, i) => {
    const bx = x + step * i + (step - bw) / 2;
    rr(ctx, bx, y, bw, h, Math.min(bw / 2, 3));
    ctx.fillStyle = cssColor(pal.unlit);
    ctx.fill();
    const bh = Math.max(2, h * (d.value / max));
    const g = ctx.createLinearGradient(0, y + h - bh, 0, y + h);
    g.addColorStop(0, cssColor(withAlphaHex(pal.accent, 0.55)));
    g.addColorStop(1, cssColor(pal.accentEnd));
    rr(ctx, bx, y + h - bh, bw, bh, bw / 2);
    ctx.fillStyle = g;
    ctx.fill();
    drawText(ctx, d.label, bx + bw / 2, y + h + 11, { f: font(10, SANS, d.hot ? 700 : 500), color: d.hot ? pal.ink : pal.inkTertiary, align: 'center' });
  });
}

function monthStrands(ctx, x, y, w, h, months, pal) {
  const n = months.length || 12;
  const step = w / n;
  const bw = Math.min(14, step * 0.5);
  const max = Math.max(1, ...months.map((m) => m.value));
  ctx.strokeStyle = withAlphaHex(pal.ink, 0.18);
  ctx.lineWidth = 0.6;
  ctx.beginPath(); ctx.moveTo(x, y + h); ctx.lineTo(x + w, y + h); ctx.stroke();
  months.forEach((m, i) => {
    const bx = x + step * i + (step - bw) / 2;
    const bh = Math.max(2, (h - 14) * (m.value / max));
    const g = ctx.createLinearGradient(0, y + h - bh, 0, y + h);
    g.addColorStop(0, cssColor(pal.accent));
    g.addColorStop(1, cssColor(pal.accentEnd));
    rr(ctx, bx, y + h - bh, bw, bh, Math.min(bw / 2, 3));
    ctx.fillStyle = g;
    ctx.fill();
    drawText(ctx, m.label.slice(0, 1), bx + bw / 2, y + h + 11, { f: font(9, SANS, 600), color: pal.inkTertiary, align: 'center' });
  });
}

// Surface studies for Duo Journey. Layout, content and mark drawing reuse the
// existing renderer. Coordinates below only drive the background lighting.
function duoSurfaceFor(card, original) {
  const accent = card.accent || '#6C5CE7';
  if (card.duoSurface === 1) return {
    colors: ['#F8F8F5', '#D9DADB', '#9DA3A9'], light: [.42, .34], grain: .13,
    panelFill: '#FFFDFD55', panelStroke: ['#FFFFFFDC', '#51596125', '#51596155'],
    ink: '#22262B', inkSecondary: '#343B43', inkMuted: '#5A626B', inkTertiary: '#424B54', edge: '#4C555B57',
  };
  if (card.duoSurface === 2) return {
    colors: ['#FFF8F0', mixBadge('#EDEAF9', accent, .27), mixBadge('#D4CEE7', accent, .36)], light: [.19, .27], grain: .055,
    panelFill: '#FFFFFF64', panelStroke: ['#FFFFFFEF', '#4C3F6022', '#4C3F604B'],
    ink: original.ink, inkSecondary: '#4E4057', inkTertiary: '#52465F', edge: '#6253704D',
  };
  if (card.duoSurface === 3) return {
    colors: ['#EDF4F7', '#B8CFDA', '#738F9F'], light: [.64, .38], grain: .10,
    panelFill: '#2037431F', panelStroke: ['#EFFCFFD0', '#25465535', '#2546556E'],
    ink: '#172D37', inkSecondary: '#203943', inkMuted: '#3D5866', inkTertiary: '#263E4A', edge: '#1B37457D',
  };
  // Default Duo paper, measured off the reference card: a periwinkle field that is
  // lightest just above the middle and deepens towards the edges and the top.
  const hue = original.ink;
  return {
    colors: [
      adjustColor(hue, { s: 0.045, v: 0.95 }),
      adjustColor(hue, { s: 0.115, v: 0.932 }),
      adjustColor(hue, { s: 0.17, v: 0.918 }),
    ],
    light: [.45, .42], radius: .60, grain: .09, vignette: .035,
    core: [.45, .45, .29, .31, .82],
    edge: withAlphaHex(hue, 0.10),
  };
}

function paintDuoCore(ctx, w, h, color, alpha, box) {
  const [cx0, cy0, rx, ry] = box;
  ctx.save();
  ctx.translate(w * cx0, h * cy0);
  ctx.scale(w * rx, h * ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, withAlphaHex(color, alpha));
  g.addColorStop(.62, withAlphaHex(color, alpha * .55));
  g.addColorStop(1, withAlphaHex(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function paintDuoSurface(ctx, w, h, surface, mode, pal) {
  if (mode === 'solid') {
    ctx.fillStyle = surface.colors[1];
  } else if (mode === 'mesh') {
    backdrop(ctx, w, h, { ...pal, base: surface.colors[1], grainOpacity: surface.grain }, 0, mode);
  } else {
    const [x,y] = surface.light;
    const g = ctx.createRadialGradient(w*x, h*y, w*(surface.inner || .07), w*.52, h*.49, h*(surface.radius || .72));
    g.addColorStop(0, surface.colors[0]); g.addColorStop(.57, surface.colors[1]); g.addColorStop(1, surface.colors[2]);
    ctx.fillStyle = g;
  }
  if (mode !== 'mesh') ctx.fillRect(0, 0, w, h);
  // A soft white core behind the mark and the hero number, like the reference card.
  if (mode !== 'mesh' && surface.core) paintDuoCore(ctx, w, h, surface.colors[0], surface.core[4], surface.core);
  if (mode !== 'mesh' && surface.vignette) {
    const long = Math.max(w, h);
    const vg = ctx.createRadialGradient(w * .44, h * .40, long * .20, w * .5, h * .5, long * .80);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,' + surface.vignette + ')');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
  }
  if (mode !== 'mesh' && surface.grain) {
    ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = surface.grain;
    const tile = noiseTile();
    for (let y=0; y<h; y+=128) for (let x=0; x<w; x+=128) ctx.drawImage(tile,x,y,128,128);
    ctx.restore();
  }
  ctx.strokeStyle = cssColor(surface.edge); ctx.lineWidth = .65;
  rr(ctx, .5, .5, w-1, h-1, 22); ctx.stroke();
}

// ---------------------------------------------------------------- card

export function paintCard(ctx, card, opts = {}) {
  const format = FORMATS[card.format] ? card.format : 'story';
  const { w, h } = FORMATS[format];
  const m = MARGINS[format];
  const t = TYPE[format];
  const duoJourney = card.kind === 'journey' && card.style === 'duo' && format === 'story';
  const duoHasMessage = !!(card.data && card.data.message);
  // Only the Duo Journey card carries the reference colours, and only with a message
  // on. Every other card, style and format keeps the palette it shipped with.
  const duoReference = duoJourney && duoHasMessage;
  const duoLegacy = duoJourney && !duoHasMessage;
  const markPal = paletteFor(card.style, card.accent, { duoReference });
  const surface = duoReference ? duoSurfaceFor(card, markPal) : null;
  const pal = surface ? { ...markPal, ...surface } : markPal;
  const typeface = TYPEFACES[card.typeface] || TYPEFACES.classic;
  SERIF = typeface.serif;
  SANS = typeface.sans;
  const scale = opts.scale || 1;
  const px = opts.pixelScale || 1;
  const layer = opts.layer;
  let visualBounds = null;
  const recordVisual = (x, y, width, height) => { visualBounds = { x, y, width, height }; };
  const shell = !layer || layer === 'shell';
  const content = !layer || layer === 'content';

  ctx.save();
  ctx.scale(px, px);
  ctx.clearRect(0, 0, w, h);
  // The reference paper is one flat periwinkle, #E6E7FB everywhere, with no gradient,
  // halo or vignette. The Duo Journey card copies that paper exactly.
  const duoFlat = duoJourney && (!card.background || card.background === 'gradient');
  if (shell && duoFlat) {
    ctx.fillStyle = '#E6E7FB';
    ctx.fillRect(0, 0, w, h);
  } else if (shell && surface) paintDuoSurface(ctx, w, h, surface, card.background, pal);
  else if (shell) backdrop(ctx, w, h, pal, KIND_BLOBS[card.kind] != null ? KIND_BLOBS[card.kind] : 0, card.background);
  if (shell && duoLegacy && !duoFlat) paintDuoCore(ctx, w, h, '#FFFFFF', 0.6, [.45, .45, .29, .31]);

  const left = m.lead, right = w - m.trail, cw = right - left;
  const d = card.data || {};

  // header
  let y = m.top;
  const eyeF = font(10.5, SANS, 700);
  const dateF = font(10.5, SANS, 600);
  const dateW = d.date ? measure(ctx, d.date.toUpperCase(), dateF, 1.2) : 0;
  const eyeMax = cw - (d.date ? dateW + 24 : 0);
  const eyeText = (d.eyebrow || '').toUpperCase();
  let eyeSize = 10.5;
  let eyeFont = eyeF;
  while (eyeSize > 8.6 && measure(ctx, eyeText, eyeFont, 1.8) > eyeMax) {
    eyeSize -= 0.5;
    eyeFont = font(eyeSize, SANS, 700);
  }
  const eyeLines = wrap(ctx, eyeText, eyeMax, eyeFont, 1.8, 2);
  if (shell) {
    drawText(ctx, eyeLines[0] || '', left, y + 10, { f: eyeFont, color: pal.inkMuted || pal.inkSecondary, track: 1.8 });
    if (eyeLines.length > 1) drawText(ctx, eyeLines[1], left, y + 10 + 13, { f: eyeFont, color: pal.inkMuted || pal.inkSecondary, track: 1.8 });
    if (d.date) drawText(ctx, d.date.toUpperCase(), right, y + 10, { f: dateF, color: pal.inkTertiary, align: 'right', track: 1.2 });
  }
  y += 14 * Math.max(1, eyeLines.length);

  if (d.name) {
    y += 6;
    if (shell) drawText(ctx, d.name, left, y + 20, { f: font(23, SERIF, 400, true), color: pal.ink });
    y += 30;
  }

  // footer is measured from the bottom
  const footerCopy = d.footer || [];
  const footerH = 12 + (duoJourney ? 29 : 30);
  const bodyTop = y + t.gap;
  const bodyBottom = h - m.bottom - footerH - t.gap;
  const avail = bodyBottom - bodyTop;

  if (layer === 'shell') {
    footer(ctx, left, h - m.bottom - footerH, cw, pal, footerCopy, card.icon || null, duoJourney);
    ctx.restore();
    return;
  }

  const centred = format === 'story' || card.kind === 'milestone' || card.kind === 'words' || card.kind === 'day' || card.kind === 'naam' || card.kind === 'recap';
  const row = !centred;

  const blocks = buildBlocks(ctx, card, d, { pal, markPal, w: cw, t, scale, format, layer, recordVisual, avail });
  // at 1:1 the naam card drops the ring and keeps its stat panel
  if (card.kind === 'naam' && format === 'square') blocks.visual = null;

  if (row) {
    // hero on the left, caption and chip in the column beside it, optional side figure.
    // Wide graphics (pills, line, weekday, strands) are sized for the full content width,
    // so they run as a full-width block under the hero row instead of a side column.
    const wideVisual = blocks.visual && ['pills', 'line', 'weekday', 'strands'].includes(blocks.visual.type);
    const side = wideVisual ? null : blocks.visual;
    const sideMaxW = side ? Math.min(t.side, cw * 0.46) : 0;
    const statsBlockH = blocks.stats ? blocks.stats.h + t.gap : 0;
    const msgBlockH = blocks.message ? blocks.message.h + t.gap : 0;
    const heroSize = d.hero.giant ? t.giant : t.hero;
    const heroMax = (cw - (side ? sideMaxW + 14 : 0)) * 0.52;
    const fit = fitNumber(ctx, d.hero.value, heroSize, heroMax, SERIF, d.hero.weight || 300);
    const heroH = fit.size * 0.98;
    const heroW = Math.min(heroMax, measure(ctx, d.hero.value, fit.font));
    // caption sits beside the number when there is room for a readable column, otherwise under it
    const besideW = right - (left + heroW + 16) - (side ? sideMaxW + 14 : 0);
    const stackUnder = besideW < 108;
    const colX = stackUnder ? left : left + heroW + 16;
    const colW = Math.max(72, stackUnder ? right - left - (side ? sideMaxW + 14 : 0) : besideW);
    const capF = font(13 * scale, SANS, 400);
    const capLines = wrap(ctx, d.hero.caption || '', colW, capF, 0, 4);
    const capH = capLines.length * 17 * scale;
    const chip = blocks.chip;
    const chipW = Math.min(colW, cw * 0.62);
    const chipH = chip ? chipMetrics(ctx, d.chip, chipW, scale).h : 0;
    const rowH = stackUnder
      ? heroH + (capLines.length ? 4 + capH : 0) + (chip ? chipH + 6 : 0)
      : Math.max(heroH, capH + (chip ? chipH + 6 : 0));
    // shrink the wide graphic, then the message, so the column never runs past the footer
    let visH = wideVisual ? blocks.visual.h : 0;
    let showMessage = !!blocks.message;
    const fixedH = () => rowH + (wideVisual ? t.gap + visH : 0) + (showMessage ? msgBlockH : 0) + statsBlockH;
    if (fixedH() > avail && wideVisual) visH = Math.max(44, visH - (fixedH() - avail));
    if (fixedH() > avail && showMessage) showMessage = false;
    if (fixedH() > avail && wideVisual) visH = Math.max(32, visH - (fixedH() - avail));
    const usedH = fixedH();
    let ry = bodyTop + Math.max(0, (avail - usedH) / 2);
    const rowTop = ry;
    if (content) {
      if (d.hero.gradient) {
        const grad = ctx.createLinearGradient(0, ry, 0, ry + heroH);
        grad.addColorStop(0, cssColor(pal.ink));
        grad.addColorStop(1, cssColor(pal.accent));
        ctx.save();
        ctx.font = fit.font;
        ctx.fillStyle = grad;
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(d.hero.value, left, ry + heroH * 0.82);
        ctx.restore();
      } else {
        drawText(ctx, d.hero.value, left, ry + heroH * 0.82, { f: fit.font, color: pal.ink });
      }
      const cy = stackUnder
        ? ry + heroH + 4
        : ry + Math.max(0, (heroH - capH - (chip ? chipH + 6 : 0)) / 2);
      capLines.forEach((line, i) => {
        drawText(ctx, line, colX, cy + 12 * scale + i * 17 * scale, { f: capF, color: pal.inkSecondary });
      });
      if (chip) {
        naamChip(ctx, d.chip, colX, cy + capH + 6, chipW, pal, scale);
      }
    }
    ry += rowH;
    if (wideVisual && visH > 0) {
      ry += t.gap;
      blocks.visual.draw(left, ry, cw, visH);
      ry += visH;
    }
    if (side && sideMaxW) {
      // the side figure never grows past the hero row, or it runs down into the stats panel
      const sideH = Math.min(sideMaxW, rowH, Math.max(60, avail - statsBlockH - msgBlockH));
      side.draw(left + cw - sideMaxW, rowTop + Math.max(0, (rowH - sideH) / 2), sideMaxW, sideH);
    }
    if (content && blocks.message && showMessage) {
      ry += t.gap;
      blocks.message.draw(left, ry);
      ry += blocks.message.h;
    }
    if (content && blocks.stats) {
      ry += t.gap;
      statsPanel(ctx, d.stats, left, ry, cw, pal, scale, t, duoJourney);
    }
  } else {
    // centred stack with a simple drop-and-shrink composer
    const stack = [];
    const push = (b, priority) => { if (b) stack.push({ ...b, priority, visual: b === blocks.visual }); };
    push(blocks.chip, 5);
    push(blocks.title, 6);
    push(blocks.hero, 9);
    if (card.kind !== 'day') push(blocks.message, 3);
    push(blocks.ornament, 4);
    push(blocks.visual, card.kind === 'day' ? 9 : 1);
    if (card.kind === 'day') push(blocks.message, 3);
    push(blocks.stats, 7);
    push(blocks.badges, 2);
    const gap = t.gap;
    const total = (list) => list.reduce((s, b) => s + b.h, 0) + gap * Math.max(0, list.length - 1);
    let list = stack.slice();
    let guard = 0;
    while (total(list) > avail && guard++ < 14) {
      // shrink the figure to fit before anything is dropped
      const over = total(list) - avail;
      if (blocks.dropStats && list.some((b) => b.priority === 7)) { list = list.filter((b) => b.priority !== 7); continue; }
      // the recap gives up its badge row before it gives up ring size
      if (card.kind === 'recap') { const badge = list.find((b) => b.priority === 2); if (badge) { list = list.filter((b) => b !== badge); continue; } }
      // off story the recap also gives up its stat strip before the ring loses size
      if (card.kind === 'recap' && format !== 'story') { const panel = list.find((b) => b.priority === 7); if (panel) { list = list.filter((b) => b !== panel); continue; } }
      const minFig = Math.max(format === 'square' ? 48 : 60, cw * (format === 'square' ? 0.17 : 0.32));
      const shrinkable = list.find((b) => b.visual && b.priority <= 3 && b.h - over >= minFig);
      if (shrinkable) { shrinkable.h = Math.max(minFig, shrinkable.h - over - 10); continue; }
      const droppable = list.filter((b) => b.priority <= 3);
      if (!droppable.length) break;
      const victim = droppable.reduce((a, b) => (b.h > a.h ? b : a));
      list = list.filter((b) => b !== victim);
    }
    const used = total(list);
    const spare = Math.max(0, avail - used);
    const extra = list.length > 1 ? Math.min(spare / (list.length - 1), gap * 3.6) : 0;
    const blockGap = gap + extra;
    const filled = used + extra * Math.max(0, list.length - 1);
    let cy = bodyTop + Math.max(0, (avail - filled) / 2);
    let markOffset = 0;
    if (card.kind === 'journey' && card.style === 'duo' && format === 'story') {
      // Reorder only after sizing, so the chip, stats, and total stack height stay anchored.
      const heroIndex = list.findIndex(b => b.draw === blocks.hero?.draw);
      const markIndex = list.findIndex(b => b.visual && b.type === 'mandala');
      if (heroIndex >= 0 && markIndex > heroIndex) {
        const [mark] = list.splice(markIndex, 1);
        markOffset = mark.h * .065; // Balance the extra height of the rays above the center.
        list.splice(heroIndex, 0, mark);
      }
    }
    list.forEach((b, i) => {
      const off = b.visual ? markOffset : 0;
      if (content || b.visual) b.draw(left, cy + off, cw, b.h, blockGap + off);
      cy += b.h + (i < list.length - 1 ? blockGap : 0);
    });
  }

  if (shell) footer(ctx, left, h - m.bottom - footerH, cw, pal, footerCopy, card.icon || null, duoJourney);
  ctx.restore();
  return visualBounds;
}

function buildBlocks(ctx, card, d, { pal, markPal, w, t, scale, format, layer, recordVisual, avail }) {
  const out = {};
  const kind = card.kind;
  const duoMessageOff = kind === 'journey' && card.style === 'duo' && format === 'story' && !d.message;

  if (d.chip) {
    const chipMax = w * 0.72;
    out.chip = {
      h: chipMetrics(ctx, d.chip, chipMax, scale).h,
      draw: (x, y) => naamChip(ctx, d.chip, x + (w - chipWidth(ctx, d.chip, chipMax, scale)) / 2, y, chipMax, pal, scale),
    };
  }

  if (kind === 'recap' && d.tablet) {
    const tfit = fitNumber(ctx, d.tablet, t.hero * 0.62 * scale, w, SERIF, 400);
    const th = tfit.size * 1.2 + 26;
    out.title = {
      h: th,
      draw: (x, y) => {
        let ty = y + 6;
        ornament(ctx, x + w / 2, ty, pal, Math.min(w, 150));
        ty += 12;
        drawText(ctx, d.tablet, x + w / 2, ty + tfit.size * 0.9, { f: tfit.font, color: pal.ink, align: 'center' });
      },
    };
  }
  if (kind === 'naam' && d.tablet) {
    const chars = Array.from(d.tablet).length;
    const size = (t.hero * 0.86) * Math.max(0.46, Math.sqrt(12 / Math.max(12, chars))) * (chars > 12 ? 0.82 : 1) * scale;
    const f = font(size, SERIF, 400);
    const lines = wrap(ctx, d.tablet, w, f, 0, 3);
    const capH = format === 'story' ? 0 : 34; // the figure caption is drawn below this block, so reserve its room
    const h = lines.length * size * 1.32 + 40 + capH;
    out.hero = {
      h,
      draw: (x, y) => {
        let yy = y + 10;
        ornament(ctx, x + w / 2, yy, pal, Math.min(w, 150));
        yy += 14;
        lines.forEach((line, i) => drawText(ctx, line, x + w / 2, yy + size * (0.92 + i * 1.32), { f, color: pal.ink, align: 'center' }));
        yy += lines.length * size * 1.32 + 10;
        ornament(ctx, x + w / 2, yy, pal, Math.min(w, 150));
        if (d.figure) {
          drawText(ctx, d.figure.value + '  ' + d.figure.caption, x + w / 2, yy + 30, { f: font(13, SANS, 500), color: pal.inkSecondary, align: 'center' });
        }
      },
    };
  } else if (kind === 'words' && d.quote) {
    const qSize = (format === 'story' ? 30 : format === 'post' ? 25 : 22) * scale;
    const qf = font(qSize, SERIF, 400);
    const lines = wrap(ctx, d.quote.text, w, qf, 0, 6);
    const h = qSize * 1.3 * 1.2 + lines.length * qSize * 1.36 + 40;
    out.hero = {
      h,
      draw: (x, y) => {
        drawText(ctx, '\u201C', x, y + qSize * 1.2, { f: font(qSize * 2.4, SERIF, 400), color: pal.accent });
        let yy = y + qSize * 1.3 * 1.2;
        lines.forEach((line, i) => drawText(ctx, line, x, yy + qSize * (0.98 + i * 1.36), { f: qf, color: pal.ink }));
        ornament(ctx, x + w / 2, yy + lines.length * qSize * 1.36 + 16, pal, Math.min(w, 150));
      },
    };
  } else if (kind === 'milestone' && d.hero && d.hero.value) {
    const capF = font(13 * scale, SANS, 400);
    const belowLines = wrap(ctx, 'MILESTONE REACHED', w, capF, 0, 4);
    const capH = belowLines.length ? 8 + belowLines.length * 17 * scale : 0;
    const reserve = (d.chip ? 33 : 0) + 8 + t.gap * 3;
    const statsH = d.stats && d.stats.length ? 58 : 0;
    const legible = w * 0.30;
    let bw = Math.min(w * 0.54, 165 * scale, (avail - reserve - statsH - capH - 25) / 1.28);
    let dropStats = false;
    if (bw < legible) {
      const fitNo = Math.min(w * 0.54, 165 * scale, (avail - reserve - capH - 25) / 1.28);
      if (fitNo > bw) { bw = fitNo; dropStats = true; }
    }
    if (!(bw > 40)) bw = Math.max(40, w * 0.3);
    const bh = bw * 1.02;
    const rib = bw * 0.34;
    const labText = String(d.hero.caption || 'classes attended').toUpperCase();
    const labWords = labText.split(' ');
    const labHalf = Math.ceil(labWords.length / 2);
    const labLineA = labWords.slice(0, labHalf).join(' ');
    const labLineB = labWords.slice(labHalf).join(' ') || labLineA;
    const maxLabW = bw * 0.70;
    const labCap = bw * 0.085;
    let sSingle = labCap;
    while (sSingle > 3 * scale && measure(ctx, labText, font(sSingle, SANS, 600), 0.6) > maxLabW) sSingle -= 0.2;
    let sTwo = labCap;
    while (sTwo > 3 * scale && (measure(ctx, labLineA, font(sTwo, SANS, 600), 0.6) > maxLabW || measure(ctx, labLineB, font(sTwo, SANS, 600), 0.6) > maxLabW)) sTwo -= 0.2;
    const twoLines = sSingle < 9 * scale;
    const labSize = twoLines ? sTwo : sSingle;
    const labF = font(labSize, SANS, 600);
    const numFit = fitNumber(ctx, d.hero.value, bw * 0.66, bw * 0.58, SERIF, d.hero.weight || 300);
    const numCap = numFit.size * 0.70;
    const gapLab = bw * 0.045;
    const labBlockH = twoLines ? labSize * 2.2 : labSize * 0.95;
    const groupH = numCap + gapLab + labBlockH;
    window.__nf = numFit.font; window.__lab = labSize; window.__two = twoLines; window.__bw = bw;
    out.dropStats = dropStats;
    out.hero = {
      h: bh + rib + capH,
      draw: (x, y) => {
        const cx = x + w / 2;
        const top = y;
        ribbonTails(ctx, cx, top + bh * 0.62, bw, bh * 0.38 + rib * 0.9, pal);
        hexPath(ctx, cx, top + bh / 2, bw, bh, bw * 0.055);
        const bg2 = ctx.createLinearGradient(0, top, 0, top + bh);
        bg2.addColorStop(0, BADGE.top);
        bg2.addColorStop(1, BADGE.bottom);
        ctx.fillStyle = bg2;
        ctx.fill();
        ctx.strokeStyle = BADGE.edge;
        ctx.lineWidth = Math.max(1, 1.1 * scale);
        ctx.stroke();
        const groupTop = top + bh / 2 - groupH / 2 - bh * 0.012;
        sparkleMark(ctx, cx, groupTop - bw * 0.105, bw * 0.040, pal);
        drawText(ctx, d.hero.value, cx, groupTop + numCap, { f: numFit.font, color: BADGE.ink, align: 'center' });
        if (twoLines) {
          drawText(ctx, labLineA, cx, groupTop + numCap + gapLab + labSize * 0.85, { f: labF, color: BADGE.ink, align: 'center', track: 0.6 });
          drawText(ctx, labLineB, cx, groupTop + numCap + gapLab + labSize * 2.0, { f: labF, color: BADGE.ink, align: 'center', track: 0.6 });
        } else {
          drawText(ctx, labText, cx, groupTop + groupH, { f: labF, color: BADGE.ink, align: 'center', track: 0.6 });
        }
        belowLines.forEach((line, i) => drawText(ctx, line, cx, top + bh + rib + 8 + 12 * scale + i * 17 * scale, { f: capF, color: pal.inkSecondary, align: 'center' }));
      },
    };
  } else if (d.hero && d.hero.value) {
    const size = (duoMessageOff ? 69 : d.hero.giant ? t.giant : t.hero) * scale;
    const weight = d.hero.weight || 300;
    const fit = fitNumber(ctx, d.hero.value, size, w, SERIF, weight);
    const capSize = duoMessageOff ? 15 : 13;
    const capLead = duoMessageOff ? 19 : 17;
    const capF = font(capSize * scale, SANS, 400);
    const capLines = wrap(ctx, d.hero.caption || '', w, capF, 0, 4);
    const h = fit.size * 1.02 + (capLines.length ? 4 + capLines.length * capLead * scale : 0);
    out.hero = {
      h,
      draw: (x, y) => {
        if (d.hero.gradient) {
          const grad = ctx.createLinearGradient(0, y, 0, y + fit.size);
          grad.addColorStop(0, cssColor(pal.ink));
          grad.addColorStop(1, cssColor(pal.accent));
          ctx.save();
          ctx.font = fit.font;
          ctx.fillStyle = grad;
          ctx.textAlign = 'center';
          ctx.fillText(d.hero.value, x + w / 2, y + fit.size * 0.82);
          ctx.restore();
        } else {
          drawText(ctx, d.hero.value, x + w / 2, y + fit.size * 0.82, { f: fit.font, color: pal.ink, align: 'center' });
        }
        capLines.forEach((line, i) => {
          drawText(ctx, line, x + w / 2, y + fit.size * 1.02 + 4 + (capSize - 1) * scale + i * capLead * scale, { f: capF, color: pal.inkSecondary, align: 'center' });
        });
      },
    };
  }

  if (d.visual) {
    const v = d.visual;
    const aspect = v.aspect || 1;
    const maxH = v.maxH || 240;
    const dayLimit = kind === 'day' ? Math.max(75, avail - (d.message ? 225 : 140)) : Infinity;
    const size = Math.min(w / aspect, maxH, dayLimit);
    const fitVisual = (W, cap) => Math.min(W / aspect, maxH, dayLimit, cap || Infinity);
    out.visual = {
      h: size,
      type: v.type,
      draw: (x, y, ww, hh, clearAbove) => {
        const W = ww || w;
        const s = fitVisual(W, hh);
        const cx = x + W / 2;
        if (layer === 'content' && v.type !== 'ring' && v.type !== 'mandala') return;
        if (layer === 'visual' && v.type === 'mandala') return;
        if (layer === 'visual') recordVisual(v.type === 'ring' ? cx - s / 2 : x, y, v.type === 'ring' ? s : W, s);
        if (v.type === 'mandala') {
          if (card.kind === 'journey' && card.style === 'duo' && format === 'story') {
            // 64px ring radius, shrunk when the layout leaves less room: the longest ray
            // must keep clear daylight above the block, never touch the chip or the edge.
            const day = 6;
            const maxRing = ((s / 2) + (clearAbove || 0) - day) / 1.853;
            const fitRing = Math.min(70, Math.max(26, maxRing));
            // Message on sits a touch smaller than the fit, so the mark reads lighter
            // beside the message; the fit already keeps every ray clear of the chip.
            const ring = card.data && card.data.message ? fitRing * .9 : fitRing;
            duoMandala(ctx, cx, y + s / 2, ring * 2 / .33, v.weeks, markPal, s * ring / 70, { whiteGlow: true, blush: true });
          } else if (card.kind === 'journey' && card.style === 'duo') {
            duoMandala(ctx, cx, y + s / 2, s, v.weeks, markPal, s);
          } else mandala(ctx, cx, y + s / 2, s, v.weeks, markPal);
        }
        else if (v.type === 'ring') progressRing(ctx, cx, y + s / 2, s, v.progress, pal, v.centre, layer, v.bold);
        else if (v.type === 'pills') pillBars(ctx, x, y, W, s, v.values, pal);
        else if (v.type === 'line') growthLine(ctx, x, y + 4, W, s - 8, v.values, pal);
        else if (v.type === 'weekday') weekdayBars(ctx, x, y, W, s - 22, v.days, pal);
        else if (v.type === 'strands') monthStrands(ctx, x, y, W, s - 22, v.months, pal);
      },
    };
  }

  if (kind === 'milestone') {
    out.ornament = { h: 8, draw: (x, y) => ornament(ctx, x + w / 2, y + 4, pal, Math.min(w, 150)) };
  }

  if (d.message) {
    const hf = font(t.headline * scale, SERIF, 400, true);
    const sf = font(12.5 * scale, SANS, 400);
    const hl = wrap(ctx, d.message.headline, w - 12, hf, 0, 3);
    const sl = d.message.subline ? wrap(ctx, d.message.subline, w - 12, sf, 0, 2) : [];
    const h = hl.length * t.headline * 1.3 * scale + 5 + sl.length * 16.5 * scale;
    out.message = {
      h,
      draw: (x, y) => {
        let yy = y;
        hl.forEach((line, i) => drawText(ctx, line, x + w / 2, yy + t.headline * scale * (0.95 + i * 1.3), { f: hf, color: pal.ink, align: 'center' }));
        yy += hl.length * t.headline * 1.3 * scale + 5;
        sl.forEach((line, i) => drawText(ctx, line, x + w / 2, yy + 11 * scale + i * 16.5 * scale, { f: sf, color: pal.inkSecondary, align: 'center' }));
      },
    };
  }

  if (d.stats && d.stats.length) {
    const s = scale * (d.stats.length > 3 ? 0.85 : 1);
    const cellW = (w - 8 * s) / d.stats.length;
    const lf = font(10.5 * s, SANS, 500);
    const labelH = Math.max(...d.stats.map((st) => wrap(ctx, st.label, cellW - 6 * s, lf, 0, 2).length)) * 13.5 * s;
    const h = 24 * s + (t.statValue - 2) * s * 1.02 + 3 * s + labelH;
    const duoStats = card.kind === 'journey' && card.style === 'duo' && format === 'story';
    out.stats = { h, draw: (x, y) => statsPanel(ctx, d.stats, x, y, w, pal, scale, t, duoStats) };
  }

  return out;
}

export function exportCard(card, { scale = 3 } = {}) {
  const format = FORMATS[card.format] ? card.format : 'story';
  const { w, h } = FORMATS[format];
  const canvas = document.createElement('canvas');
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext('2d');
  paintCard(ctx, card, { pixelScale: scale, scale: 1 });
  return canvas;
}
