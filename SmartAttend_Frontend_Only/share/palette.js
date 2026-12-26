// Colour maths for the Share Your Journey card kit.
// Mirrors the Naam Jap Counter helpers: hexToHsv, adjustColor, withAlpha, grey.

import { RADIX } from './scales.js';

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const round = (v) => Math.max(0, Math.min(255, Math.floor(v + 0.5 - 1e-9)));
const hex2 = (v) => round(v).toString(16).padStart(2, '0');

export function parseHex(hex) {
  let h = String(hex || '').trim().replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (h.length === 8) h = h.slice(0, 6);
  if (!/^[0-9a-fA-F]{6}$/.test(h)) h = 'A78BFA';
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

export function toHex([r, g, b]) {
  return '#' + hex2(r) + hex2(g) + hex2(b);
}

export function hexToHsv(hex) {
  const [r0, g0, b0] = parseHex(hex);
  const r = r0 / 255, g = g0 / 255, b = b0 / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
    if (h < 0) h += 1;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

export function hsvToRgb(h, s, v) {
  h = ((h % 1) + 1) % 1;
  const i = Math.floor(h * 6), f = h * 6 - i;
  const p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
  let r, g, b;
  switch (i % 6) {
    case 0: r = v; g = t; b = p; break;
    case 1: r = q; g = v; b = p; break;
    case 2: r = p; g = v; b = t; break;
    case 3: r = p; g = q; b = v; break;
    case 4: r = t; g = p; b = v; break;
    default: r = v; g = p; b = q;
  }
  return [r * 255, g * 255, b * 255];
}

export function adjustColor(hex, { hueShift = 0, s, sScale, v, vScale } = {}) {
  const c = hexToHsv(hex);
  const hh = ((c.h + hueShift) % 1 + 1) % 1;
  const ss = clamp(s != null ? s : c.s * (sScale != null ? sScale : 1));
  const vv = clamp(v != null ? v : c.v * (vScale != null ? vScale : 1));
  return toHex(hsvToRgb(hh, ss, vv));
}

export function withAlpha(hex, a) {
  const [r, g, b] = parseHex(hex);
  return '#' + hex2(r) + hex2(g) + hex2(b) + hex2(clamp(a) * 255);
}

export function grey(level, a) {
  const g = hex2(clamp(level) * 255);
  return '#' + g + g + g + (a != null ? hex2(clamp(a) * 255) : '');
}

export const WHITE = '#FFFFFF';
export const whiteA = (a) => withAlpha(WHITE, a);

// The Duo Journey card is under review: it can keep the look it shipped with (v191,
// pale periwinkle paper and a lavender-grey disc) or follow the Colorful rebuild
// (creamy off-white field, accent blush). One line switches it; both states are kept
// working so either choice can go out without another round of edits.
export const DUO_AS_SHIPPED = true;

export const ACCENTS = [
  ['theme', 'App Theme', null],
  ['gold', 'Gold', '#CC9E33'],
  ['kumkum', 'Kumkum', '#D6294A'],
  ['lotus', 'Lotus', '#E3619E'],
  ['peacock', 'Peacock', '#0D859E'],
  ['tulsi', 'Tulsi', '#33945C'],
];

// The app accent that "App Theme" resolves to. SmartAttend's own accent is the
// indigo used by the app chrome, so App Theme follows it.
export const APP_THEME_ACCENT = '#6C5CE7';

export function accentHex(id) {
  const row = ACCENTS.find((a) => a[0] === id);
  return (row && row[2]) || APP_THEME_ACCENT;
}

// ---------------------------------------------------------------- open scales
// Every colour below comes from a documented step of a published scale, so a theme
// and an accent cannot clash: the card is coherent by construction, not by eye.

const HUE_BY_ACCENT = {
  '#6C5CE7': 'indigo', // App Theme
  '#CC9E33': 'amber',  // Gold
  '#D6294A': 'red',    // Kumkum
  '#E3619E': 'pink',   // Lotus
  '#0D859E': 'teal',   // Peacock
  '#33945C': 'green',  // Tulsi
};

// A custom hex picks the scale whose solid step is nearest, so a hand-picked colour
// still lands on a full scale rather than becoming a one-off.
function hueFor(accent) {
  const hex = String(accent || APP_THEME_ACCENT).toUpperCase();
  if (HUE_BY_ACCENT[hex]) return HUE_BY_ACCENT[hex];
  const target = parseHex(hex);
  let best = 'indigo', bestD = Infinity;
  for (const [hue, entry] of Object.entries(RADIX)) {
    const [r, g, b] = parseHex(entry.light[8]);
    const d = (r - target[0]) ** 2 + (g - target[1]) ** 2 + (b - target[2]) ** 2;
    if (d < bestD) { bestD = d; best = hue; }
  }
  return best;
}

// The Journey card's palette, straight off the scales. Mono is the neutral ramp so it
// stays colourless; Colorful and Duo take the accent's own hue.
export function journeyPalette(style, accent) {
  const hue = hueFor(accent);
  const neutral = style === 'mono';
  const mode = neutral ? 'slate' : hue;
  const light = style === 'duo';
  const s = (RADIX[mode] || RADIX.indigo)[light ? 'light' : 'dark'];
  const a = (RADIX[hue] || RADIX.indigo)[light ? 'light' : 'dark'];
  // On the two gradient styles the type sits on the accent, not on a paper, so the
  // secondary inks have to be the same family as the primary or they disappear.
  const grad = style === 'colorful' || style === 'duo';
  const sec = style === 'colorful' ? '#FFFFFF' : withAlpha(a[11], 0.92);
  const tert = style === 'colorful' ? 'rgba(255,255,255,0.88)' : withAlpha(a[11], 0.84);
  return {
    base: s[0],
    isLight: light,
    grainOpacity: (style === 'colorful' || style === 'duo') ? 0.07 : 0,
    blobs: [withAlpha(s[2], 0.55), withAlpha(s[3], 0.45), withAlpha(a[8], 0.06), whiteA(0.06)],
    ink: grad && style === 'colorful' ? '#FFFFFF' : s[11],
    inkSecondary: grad ? sec : s[10],
    inkMuted: grad ? sec : s[10],
    inkTertiary: grad ? tert : s[8],
    accent: neutral ? s[9] : a[8],
    accentEnd: neutral ? s[10] : a[9],
    unlit: withAlpha(s[11], 0.13),
    panelFill: s[1],
    panelStroke: [whiteA(light ? 0.9 : 0.12), withAlpha(s[11], 0.06), withAlpha(s[11], 0.12)],
    storyTop: s[1],
    storyBottom: s[0],
  };
}

export function paletteFor(style, accent, opts = {}) {
  const hex = accent || APP_THEME_ACCENT;
  const { s, v } = hexToHsv(hex);

  if (style === 'mono') {
    return {
      base: grey(0.045), isLight: false, grainOpacity: 0.08,
      blobs: [whiteA(0.22), whiteA(0.12), grey(0.55, 0.18), whiteA(0.08)],
      ink: WHITE, inkSecondary: whiteA(0.7), inkTertiary: whiteA(0.46),
      accent: WHITE, accentEnd: grey(0.82),
      unlit: whiteA(0.14), panelFill: whiteA(0.07),
      panelStroke: [whiteA(0.36), whiteA(0.05), whiteA(0.08)],
      storyTop: grey(0.16), storyBottom: grey(0.045),
    };
  }

  if (style === 'duo') {
    // The Message-off Journey card keeps the Duo palette it shipped with.
    if (!opts.duoReference) {
      const sl = Math.max(0.45, s);
      const L = adjustColor(hex, { s: Math.min(1, 1.05 * sl), v: 0.3 });
      return {
        base: adjustColor(hex, { s: 0.075, v: 0.975 }), isLight: true, grainOpacity: 0.07,
        blobs: [
          withAlpha(adjustColor(hex, { s: 0.55 * sl, v: 0.96 }), 0.55),
          withAlpha(adjustColor(hex, { s: 0.35 * sl, v: 1 }), 0.7),
          withAlpha(L, 0.1),
          whiteA(0.7),
        ],
        ink: L, inkSecondary: withAlpha(L, 0.72), inkTertiary: withAlpha(L, 0.5),
        accent: L, accentEnd: adjustColor(hex, { s: sl, v: 0.62 }),
        unlit: withAlpha(L, 0.13), panelFill: whiteA(0.42),
        panelStroke: [whiteA(0.95), withAlpha(L, 0.06), withAlpha(L, 0.12)],
        storyTop: adjustColor(hex, { s: 0.3 * sl, v: 0.95 }),
        storyBottom: adjustColor(hex, { s: 0.55 * sl, v: 0.85 }),
      };
    }
    // Measured off the reference Duo card: deep navy ink (#171C4B) on periwinkle
    // paper. That card sits about 12 degrees bluer than the app accent, so the
    // whole Duo surface is turned that far round the wheel.
    const H = adjustColor(hex, { hueShift: -0.035 });
    const s0 = Math.max(0.45, hexToHsv(H).s);
    const D = adjustColor(H, { s: 0.74, v: 0.29 });
    return {
      base: adjustColor(H, { s: 0.14, v: 0.93 }), isLight: true, grainOpacity: 0.09,
      blobs: [
        withAlpha(adjustColor(H, { s: 0.09, v: 0.95 }), 0.6),
        withAlpha(adjustColor(H, { s: 0.12, v: 0.94 }), 0.6),
        withAlpha(D, 0.07),
        whiteA(0.3),
      ],
      markGlow: 'white',
      ink: D,
      // The reference sets its secondary text as a desaturated slate rather than
      // a transparent ink, so these are mixed from the hue at lower saturation.
      inkSecondary: adjustColor(H, { s: 0.43, v: 0.295 }),
      inkMuted: adjustColor(H, { s: 0.25, v: 0.48 }),
      inkTertiary: adjustColor(H, { s: 0.27, v: 0.65 }),
      accent: D, accentEnd: adjustColor(H, { s: s0, v: 0.62 }),
      unlit: withAlpha(D, 0.13), panelFill: whiteA(0.45),
      panelStroke: [whiteA(0.95), withAlpha(D, 0.06), withAlpha(D, 0.14)],
      storyTop: adjustColor(H, { s: 0.3 * s0, v: 0.95 }),
      storyBottom: adjustColor(H, { s: 0.55 * s0, v: 0.85 }),
    };
  }

  const s0 = Math.max(0.55, s);
  const M = adjustColor(hex, { s: s0, v: Math.max(0.75, v) });
  return {
    base: adjustColor(M, { s: Math.min(1, 1.05 * s0), v: 0.13 }), isLight: false, grainOpacity: 0.11,
    blobs: [
      withAlpha(adjustColor(M, { v: 0.92 }), 0.95),
      withAlpha(adjustColor(M, { hueShift: 0.075, sScale: 0.95, v: 0.9 }), 0.8),
      withAlpha(adjustColor(M, { hueShift: -0.085, v: 0.78 }), 0.85),
      withAlpha(adjustColor(M, { hueShift: 0.03, sScale: 0.55, v: 1 }), 0.55),
    ],
    ink: WHITE, inkSecondary: whiteA(0.74), inkTertiary: whiteA(0.5),
    accent: adjustColor(M, { sScale: 0.45, v: 1 }), accentEnd: WHITE,
    unlit: whiteA(0.16), panelFill: whiteA(0.09),
    panelStroke: [whiteA(0.42), whiteA(0.06), whiteA(0.16)],
    storyTop: adjustColor(M, { v: 0.42 }), storyBottom: adjustColor(M, { s: Math.min(1, 1.05 * s0), v: 0.13 }),
  };
}

// ---------------------------------------------------------------- Dec 16 surface
// His call, 19 Dec: "Colours, gradients etc old version se copy karlo..same to same..
// just ring same rakhna". This is the Colorful palette exactly as it stood in the last
// 16 December build (e6c3239), copied character for character from that file, so the
// card's surface is the one he is comparing against and not a re-derivation of it.
// The ring is not built from this palette: journeyReference derives the disc, rays and
// dot from the accent's own scale, so the mark is untouched by the swap.
// One value for the card's two glass surfaces: the stats pill and the body of the ring
// mark are the same material, so they carry the same colour.
export const PANEL_TINT = 'rgba(0,0,0,0.16)';

export function legacyColorfulPalette(accent) {
  const hex = accent || APP_THEME_ACCENT;
  const { s, v } = hexToHsv(hex);
  const s0 = Math.max(0.55, s);
  const M = adjustColor(hex, { s: s0, v: Math.max(0.75, v) });
  return {
    base: adjustColor(M, { s: Math.min(1, 1.05 * s0), v: 0.13 }), isLight: false, grainOpacity: 0.11,
    blobs: [
      withAlpha(adjustColor(M, { v: 0.92 }), 0.95),
      withAlpha(adjustColor(M, { hueShift: 0.075, sScale: 0.95, v: 0.9 }), 0.8),
      withAlpha(adjustColor(M, { hueShift: -0.085, v: 0.78 }), 0.85),
      withAlpha(adjustColor(M, { hueShift: 0.03, sScale: 0.55, v: 1 }), 0.55),
    ],
    ink: WHITE, inkSecondary: whiteA(0.74), inkTertiary: whiteA(0.5),
    accent: adjustColor(M, { sScale: 0.45, v: 1 }), accentEnd: WHITE,
    unlit: whiteA(0.16), panelFill: whiteA(0.09),
    panelStroke: [whiteA(0.42), whiteA(0.06), whiteA(0.16)],
    storyTop: adjustColor(M, { v: 0.42 }), storyBottom: adjustColor(M, { s: Math.min(1, 1.05 * s0), v: 0.13 }),
  };
}

// The Journey card's structure, measured off the reference card and now shared by
// every style and every accent. Duo on the app theme keeps the exact colours that
// shipped; everything else takes the same relationships in its own light.
const DUO_JOURNEY = {
  paper: '#E6E7FB',
  panel: '#F0F3FC',
  panelRim: 'rgba(255,255,255,0.40)',
  panelShadow: 'rgba(23,28,75,0.10)',
  label: '#5C5E72',
  divider: '#E6E8F1',
  disc: ['#C0C2DB', '#C5C7DE', '#D8D8E4', '#E1E1EC', '#E7E7F1', '#EDEDF8', '#E8E8F9', '#E6E7FB'],
  discCarriesBlush: true,
};

// The white field inside the ring, as luminance offsets from the paper at
// 0, .10, .20, .40, .60, .80, .95 and 1 of the ring radius. Measured on the reference.
const DISC_OFFSETS = [-41, -38, -21, -12, -4, 2, 1, 0];

function mixHex(a, b, t) {
  const [r1, g1, b1] = parseHex(a);
  const [r2, g2, b2] = parseHex(b);
  const k = clamp(t);
  return toHex([r1 + (r2 - r1) * k, g1 + (g2 - g1) * k, b1 + (b2 - b1) * k]);
}

const lumOf = (hex) => {
  const [r, g, b] = parseHex(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

// Move a colour by a luminance offset, toward white above the paper and toward the
// theme ink below it, so the field keeps the theme's hue at every step.
function shiftLum(base, ink, offset) {
  const lb = lumOf(base);
  if (offset >= 0) return mixHex(base, WHITE, offset / Math.max(1, 255 - lb));
  const span = Math.max(1, lb - lumOf(ink));
  return mixHex(base, ink, Math.min(1, -offset / span));
}

// The Colorful gradient is not designed off the accent scale: it is sampled from the
// reference recording, four stops from the top of the card to the bottom. Each value is
// the card's own pixels in the 480x1040 frames, read as a row median across the card at
// 10%, 34%, 66% and 90% of its height, so text and the pill cannot skew it.
export const VIDEO_GRADIENT = {
  amber:   ['#AF7A1A', '#B47B33', '#BF753E', '#995C44'], // Gold, frames 5-6
  red:     ['#BC4036', '#B14E52', '#BD4B6A', '#A2366B'], // Kumkum, frame 11
  magenta: ['#B55C77', '#B15F78', '#BE7098', '#9B5089'], // Lotus, frame 13
  teal:    ['#156EAA', '#2A79AE', '#3A97AE', '#398686'], // Peacock, frame 15
  indigo:  ['#5B53B4', '#6054B2', '#6B70BE', '#5A76A1'], // App Theme, frame 17
  // The recording never shows a green card. Tulsi keeps the teal family's structure and
  // takes its hue turned to green with each stop's saturation and lightness unchanged.
  green:   ['#15AA60', '#2AAE6C', '#3AAE74', '#398660'],
};

const GRADIENT_FAMILY = {
  amber: 'amber', red: 'red', crimson: 'red', pink: 'magenta', plum: 'magenta',
  teal: 'teal', cyan: 'teal', green: 'green', grass: 'green',
  indigo: 'indigo', violet: 'indigo', slate: 'indigo',
};

// Ring colour studies, 19 Dec: "Bs ring bohot white hai abhi..inta white nahi chahiye..
// bs ring ka colour change karna hai". Each entry changes only the four colours the
// mark is painted with: the disc field, the dotted arc, the rays and the centre dot.
// Radius, stroke weight, glow shape and position are untouched, and the surface is the
// 16 December one, unchanged.
export function ringStudy(accent, n) {
  const hue = hueFor(accent);
  const l = (RADIX[hue] || RADIX.indigo).light;
  const g = RADIX.slate.light;
  switch (Number(n)) {
    // 1. Lavender field: the disc takes the accent's own pale step instead of white.
    case 1: return { discCore: l[4], dotted: withAlpha(l[6], 0.55), rays: l[5], dot: '#FFFFFF' };
    // 2. Warm ivory: the disc leaves blue behind and goes warm, so it stops reading as
    // white light and reads as paper instead.
    case 2: return { discCore: '#F4EEE2', dotted: withAlpha('#D9CDB8', 0.50), rays: '#DCD3C4', dot: '#FFFFFF' };
    // 3. Tinted linework: a light disc, but the dotted arc and rays take the accent.
    case 3: return { discCore: l[3], dotted: withAlpha(l[7], 0.60), rays: l[7], dot: '#FFFFFF' };
    // 4. Deep lens: a disc with real colour in it, the dot left as the one bright point.
    case 4: return { discCore: l[6], dotted: withAlpha('#FFFFFF', 0.35), rays: l[7], dot: '#FFFFFF' };
    // 5. Smoke: no colour at all, a neutral light grey that sits quietly on any accent.
    default: return { discCore: g[4], dotted: withAlpha(g[7], 0.45), rays: g[6], dot: '#FFFFFF' };
  }
}

// The Colorful surface, measured off his 1 Dec card. The recording's frames give the
// ramp's shape (brightest two thirds down, then a hard fall at the bottom); his card sits
// darker than those frames, so each stop is pulled toward a deep ink by the factor that
// lands on his own pixels at the same four heights: 10%, 34%, 66% and 90% of the card.
// Every Colorful card takes this ramp, so the surface is one thing across the set.
export function colourfulGradient(accent) {
  const hue = hueFor(accent);
  const family = GRADIENT_FAMILY[hue] || 'amber';
  const raw = VIDEO_GRADIENT[family];
  const hueBase = raw[0];
  const DEEP = '#150E33';
  const K = [0.62, 0.42, 0.42, 0.80];
  const stops = raw.map((c, i) => mixHex(i < 2 ? c : mixHex(c, hueBase, 0.75), DEEP, K[i]));
  return { stops, at: [0.10, 0.34, 0.66, 0.90] };
}

export function journeyReference(style, pal, accent) {
  const hue = hueFor(accent);
  const neutral = style === 'mono';
  const light = style === 'duo';
  const s = (RADIX[neutral ? 'slate' : hue] || RADIX.indigo)[light ? 'light' : 'dark'];
  const a = (RADIX[hue] || RADIX.indigo)[light ? 'light' : 'dark'];
  const paper = s[0];
  const ink = s[11];

  // Colorful and Duo are full-bleed gradient cards, the way the reference app draws
  // them: bright at the top, deep at the bottom, no paper and no separate panel.
  // Mono keeps its own surface. The gradient is built from the accent's own scale, so
  // the card and the accent always belong to each other.
  if (style === 'colorful' || style === 'duo') {
    // Every accent gets its own partner hue, chosen per accent rather than by one
    // formula, so each gradient is a designed pair instead of the same ramp tinted.
    const PARTNER = {
      indigo: 'violet', violet: 'indigo', amber: 'red', red: 'crimson',
      crimson: 'red', pink: 'plum', plum: 'pink', teal: 'cyan', cyan: 'teal',
      green: 'grass', grass: 'green', slate: 'slate',
    };
    const partnerHue = PARTNER[hue] || hue;
    const p = (RADIX[partnerHue] || RADIX[hue]).light;
    const pd = (RADIX[partnerHue] || RADIX[hue]).dark;
    // Radix runs 1..12, so the array index is the step minus one.
    // Colorful takes the stops sampled off the recording for this accent's family;
    // Duo keeps its own cream-to-accent surface.
    const family = GRADIENT_FAMILY[hue] || 'amber';
    // The sampled stops carry the recording's own drift: the lower ones slide toward a
    // blue-grey that belongs to the video's light, not to the accent. Each stop below the
    // top two is pulled back to the hue of the first, so the card deepens in its own
    // colour instead of turning grey-blue at the bottom.
    const raw = VIDEO_GRADIENT[family];
    const hueBase = raw[0];
    const surface = light
      // Duo: cream at the top into the accent held at low saturation. Two hues only.
      ? [a[1], a[3], a[4]]
      // His call, 20 Dec: the card carries a visible gradient, bright at the top and
      // deeper at the bottom, so the lower stops are pulled toward a deep ink as well
      // as back to the accent's own hue.
      : colourfulGradient(accent).stops;
    const text = light ? a[11] : '#FFFFFF';
    const soft = light ? withAlpha(a[11], 0.70) : 'rgba(255,255,255,0.86)';
    return {
      paper,
      surface,
      // His call, 20 Dec 6:52pm: the darker purple gradient is back on Colorful. The flat
      // accent surface read as dead colour. Duo keeps its pale paper, since it is the light
      // card of the two.
      flat: light ? paper : null,
      // The sampled heights: 10%, 34%, 66% and 90% of the card.
      surfaceAt: light ? null : [0.10, 0.34, 0.66, 0.90],
      ink: text,
      label: soft,
      panel: null,
      // The card is its own gradient, so no scrim sits over the header.
      noScrim: true,
      // The stats block is the same off-white family as the inside of the ring, so the
      // card has two off-white surfaces that agree. That flips its type to dark ink.
      // His call, 20 Dec: the metrics strip is dark glass on the gradient card, not an
      // off-white panel, so the card reads as one surface with one light on it.
      pill: {
        fill: 'rgba(12,10,24,0.26)',
        rim: 'rgba(255,255,255,0.22)',
        shine: 'rgba(255,255,255,0.16)',
        value: '#FFFFFF',
        label: 'rgba(255,255,255,0.74)',
        // The hairline between cells: the pill's own ink at low alpha, so it reads as a
        // rule inside the off-white rather than a box around each number.
        divider: 'rgba(255,255,255,0.18)',
      },
      // A luminous disc rather than a dark field: bright at the centre and fading into
      // the card, so it has no hard edge and reads as light sitting on the gradient.
      // Lit from within: a warm core, a field that fades before the ring, then a bloom
      // that bleeds past it into the card.
      // The inside of the ring is an off-white that belongs to the card: the accent's
      // palest step mixed into white, warm on warm cards and cool on cool ones. Never
      // pure white, never a dark field.
      // The ring's off-white, and the same off-white for the fine line work around it:
      // the rays, the ticks and the dotted arc all take it, not the accent.
      // His call, 20 Dec: a dark translucent disc with a fine light dotted ring on its edge
      // and the accent dot at its centre, the way his own card draws it.
      // His call, 20 Dec 6:34pm: the dark disc read as an empty ring on the card. The field
      // inside the ring is the card's own off-white again - the accent's palest step mixed
      // into white - so the ring, the rays and the dot all read on it, as they did on the
      // card he approved on 1 Dec.
      discCore: mixHex('#FFFDF6', a[2], 0.18),
      discAlpha: 1,
      discInk: mixHex('#FFFDF6', a[2], 0.18),
      grip: mixHex('#FFFDF6', a[2], 0.18),
      // On the pale Duo card a saturated wash reads as a spot of pigment, not light, so
      // the Duo blush is a paler tint drawn as a lamp (art.js adds the bright core).
      // On the dark disc the blush is a quiet accent glow around the dot, not a bright
      // rim: it is pulled toward the disc's own darkness.
      blush: light ? mixHex(a[8], '#FFFFFF', 0.30) : mixHex(a[8], '#0B0817', 0.55),
      // The one dot at the centre carries the selected colour itself, the exact accent
      // the card was set to, not a paler or more vivid step of its scale.
      // His card: a small bright dot at the centre of the dark disc, not an accent pupil.
      blushDot: '#FFFFFF',
      blushLight: light,
      disc: light
        ? [mixHex('#FFFDF6', a[2], 0.18), mixHex('#FFFFFF', a[2], 0.13), mixHex('#FFFFFF', a[2], 0.09), withAlpha('#FFFFFF', 0.42), withAlpha('#FFFFFF', 0)]
        : [mixHex('#FFFFFF', a[2], 0.18), mixHex('#FFFFFF', a[2], 0.15), mixHex('#FFFFFF', a[2], 0.10), withAlpha('#FFFFFF', 0.42), withAlpha('#FFFFFF', 0)],
      discCarriesBlush: false,
      // No disc field: the card shows through the mark, only the dot keeps its blush.
      noField: true,
      // Light on the bright Colorful card, dark on the pale Duo card, with fixed alphas
      // because the ring sits on a gradient and not on a flat paper.
      rays: mixHex('#FFFDF6', a[2], 0.18),
      ringInk: mixHex('#FFFDF6', a[2], 0.18),
      ringAlphas: light ? [0.42, 0.58] : [0.34, 0.48],
      arcAlpha: light ? 0.26 : 0.30,
      // The centre is the hot core of the light, never a dark pupil: a deep accent dot
      // on the pale card reads as an eye. White on both, with the accent in the halo.
      dot: '#FFFFFF',
      divider: null,
      panelRim: null,
      panelShadow: null,
      dotted: null,
    };
  }

  // Step roles straight from Radix: 1 app background, 2 subtle background,
  // 6 subtle border, 9 solid, 11 low-contrast text, 12 high-contrast text.
  return {
    paper,
    panel: apart(paper, s[1], 9),
    panelRim: light ? 'rgba(255,255,255,0.40)' : withAlpha(s[7], 0.55),
    panelShadow: light ? withAlpha(s[11], 0.10) : 'rgba(0,0,0,0.45)',
    label: s[10],
    divider: apart(apart(paper, s[1], 9), s[5], 4),
    disc: light
      ? DISC_OFFSETS.map((off, i) => (i < 2
          ? mixHex(shiftLum(paper, ink, off), a[6], 0.45)
          : shiftLum(paper, ink, off)))
      : (() => {
          const lit = neutral ? s[3] : a[3];
          return [0.45, 0.55, 0.68, 0.80, 0.92, 1, 1, 1].map((t) => mixHex(paper, lit, t));
        })(),
    discCarriesBlush: light,
    // Mono has no white disc: the field sits on the card's own dark surface and the mark
    // is carried by the rings, the rays and a light dot. Charcoal, grey and white only.
    discCore: mixHex(paper, s[3], 0.55),
    // The disc's own circle and the dotted circle outside it, both light enough to read
    // on the dark interior: the same two circles the reference cards carry.
    discCircle: withAlpha(s[11], 0.85),
    dotted: withAlpha(s[10], 0.50),
    rays: s[10],
    ringInk: s[10],
    dot: s[11],
    blushDot: null,
  };
}

// ------------------------------------------------------------- separation
// The only hard rule the card's colours obey: the panel and the ring have to sit
// visibly apart from the paper. Everything else is picked by eye off a scale.
export function colourGap(aHex, bHex) {
  const a = parseHex(aHex), b = parseHex(bHex);
  return (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2])) / 3;
}

export function apart(fromHex, hex, floor) {
  if (colourGap(fromHex, hex) >= floor) return hex;
  const from = parseHex(fromHex);
  const target = parseHex(hex);
  const toWhite = from[0] + from[1] + from[2] < 382;
  const dir = toWhite ? [255, 255, 255] : [0, 0, 0];
  let lo = 0, hi = 1, out = hex;
  for (let i = 0; i < 18; i++) {
    const t = (lo + hi) / 2;
    const mixed = '#' + target.map((v, k) => Math.round(v + (dir[k] - v) * t).toString(16).padStart(2, '0')).join('');
    if (colourGap(fromHex, mixed) >= floor) { out = mixed; hi = t; } else { lo = t; }
  }
  return out;
}

export function ringAlpha(paperHex, inkHex, startAlpha, floor) {
  let a = startAlpha;
  while (a < 0.9) {
    const mix = mixHex(paperHex, inkHex, a);
    if (colourGap(paperHex, mix) >= floor) return a;
    a += 0.02;
  }
  return 0.9;
}

export const BLOB_VARIANTS = [
  [[0.05, 0.02, 0.85, 0], [1, 0.3, 0.7, 1], [0.2, 0.95, 0.75, 2], [0.75, 0.7, 0.45, 3]],
  [[0.95, 0, 0.85, 0], [0, 0.45, 0.7, 2], [0.85, 1, 0.8, 1], [0.35, 0.25, 0.4, 3]],
  [[0.5, -0.05, 0.9, 0], [0, 0.75, 0.7, 0], [1, 0.85, 0.7, 2], [0.6, 0.45, 0.35, 3]],
];
