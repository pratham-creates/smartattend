// Soft fills for the inside of the ring mark.
//
// Each one is a port of a published React Bits background (github.com/DavidHDev/
// react-bits, MIT + Commons Clause), taken from that component's own shader source
// rather than invented here. The card is painted on a 2D canvas and the ring is about
// 130 units across, so the maths is ported line for line and drawn per pixel; the
// WebGL wrapper around it is not.
//
//   aurora  -> src/content/Backgrounds/Aurora/Aurora.jsx, the FRAGMENT shader:
//              three noise curtains, the same hem/soft/body/lobes/glow terms and the
//              same defaults (amplitude 1, blend .5, height .45, scale 1, glow .6,
//              layers 2), with the palette stops interpolated in sRGB.
//   silk    -> src/content/Backgrounds/Silk/Silk.jsx, the silk() field exactly:
//              rotate, scale twice, shift, the 8x wave term, the 5x fold term with its
//              cosine and the 20x ripple, then n = clamp((p - .2) / .8) and pow(n, 6).
//   threads -> src/content/Backgrounds/Threads/Threads.jsx, the vertex shader: the
//              same Perlin2D, the same per-thread split, fray, wave and taper terms,
//              drawn as 26 strokes.
//
// All three are tuned to sit low: cool tint, soft edge, no heavy colour.

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smootherstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a || 1));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

// ---------------------------------------------------------------- simplex noise
// The 2D simplex noise the Aurora shader calls snoise().
const F2 = 0.5 * (Math.sqrt(3) - 1);
const G2 = (3 - Math.sqrt(3)) / 6;
const GRAD = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
const PERM = (() => {
  const p = new Uint8Array(512);
  let seed = 1337;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const base = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = base[i]; base[i] = base[j]; base[j] = t; }
  for (let i = 0; i < 512; i++) p[i] = base[i & 255];
  return p;
})();
function snoise(xin, yin) {
  const s = (xin + yin) * F2;
  const i = Math.floor(xin + s), j = Math.floor(yin + s);
  const t = (i + j) * G2;
  const x0 = xin - (i - t), y0 = yin - (j - t);
  const i1 = x0 > y0 ? 1 : 0, j1 = x0 > y0 ? 0 : 1;
  const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2;
  const x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
  const ii = i & 255, jj = j & 255;
  let n = 0;
  const corner = (x, y, gi) => {
    const tt = 0.5 - x * x - y * y;
    if (tt < 0) return 0;
    const g = GRAD[gi % 8];
    return tt * tt * tt * tt * (g[0] * x + g[1] * y);
  };
  n += corner(x0, y0, PERM[ii + PERM[jj]]);
  n += corner(x1, y1, PERM[ii + i1 + PERM[jj + j1]]);
  n += corner(x2, y2, PERM[ii + 1 + PERM[jj + 1]]);
  return 70 * n;
}

// ---------------------------------------------------------------- colour helpers
const hex2rgb = (h) => {
  const s = String(h).replace('#', '');
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
};
function rampAt(stops, t) {
  const x = clamp01(t) * (stops.length - 1);
  const i = Math.min(Math.floor(x), stops.length - 2);
  const f = x - i;
  const a = hex2rgb(stops[i]), b = hex2rgb(stops[i + 1]);
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

// ---------------------------------------------------------------- aurora
function auroraPixels(w, h, t, opts) {
  const stops = opts.stops;
  const amplitude = 1, blend = 0.5, height = 0.5, scale = opts.scale || 1, glow = 0.6, layers = opts.layers || 2, brightness = opts.brightness;
  const out = new Float32Array(w * h * 4);
  for (let py = 0; py < h; py++) {
    const y = 1 - py / h;
    for (let px = 0; px < w; px++) {
      const u = px / w;
      const X = (px - w * 0.5) / h;
      let g = [0, 0, 0];
      let cover = 0;
      for (let k = 0; k < layers; k++) {
        const seed = k * 13.7;
        const pace = t * (1 - k * 0.18);
        const warp = snoise(X * 0.45 * scale + pace * 0.02 + seed, pace * 0.05 + seed);
        const wave = snoise(X * 0.75 * scale + warp * 0.35 - pace * 0.03 + seed, pace * 0.07 - seed) * 0.72
          + snoise(X * 1.6 * scale + warp * 0.5 + pace * 0.04 - seed, pace * 0.1 + seed * 0.5) * 0.28;
        let hem = height + k * 0.07 + wave * 0.15 * amplitude;
        const soft = (0.04 + blend * 0.16) * (1 + k * 0.9);
        const rise = hem - y;
        const body = Math.pow(smootherstep(-soft - glow * 0.14, 0.26 + soft * 0.6, rise), 1.5 + glow * 0.6);
        const lobes = 0.86 + 0.14 * snoise(X * 0.9 * scale - pace * 0.025 + seed, y * 0.3 + pace * 0.04);
        let alpha = body * lobes * (k < 0.5 ? 1 : 0.32 / (k || 1));
        alpha = clamp01(alpha);
        const tint = rampAt(stops, u + 0.05 * Math.sin(pace * 0.08 + k * 2.3) + k * 0.1 + Math.max(rise, 0) * 0.05);
        for (let c = 0; c < 3; c++) {
          g[c] = 1 - (1 - g[c]) * (1 - (tint[c] / 255) * alpha);
        }
        cover = 1 - (1 - cover) * (1 - alpha);
      }
      const i = (py * w + px) * 4;
      out[i] = g[0] * 255;
      out[i + 1] = g[1] * 255;
      out[i + 2] = g[2] * 255;
      out[i + 3] = Math.min(1, cover) * brightness * 255;
    }
  }
  return out;
}

// ---------------------------------------------------------------- silk
function silkValue(x, y, t, o) {
  const c = Math.cos(o.rotation), s = Math.sin(o.rotation);
  let ux = x * o.scale, uy = y * o.scale;
  const rx = ux * c - uy * s, ry = ux * s + uy * c;
  ux = rx * o.scale + o.shiftX;
  uy = ry * o.scale + o.shiftY;
  uy += 0.03 * o.wave * Math.sin(8 * ux - t);
  const p = 0.6 + 0.4 * o.fold * Math.sin(
    5 * (ux + uy + Math.cos(3 * ux + 5 * uy) + 0.02 * t)
    + o.ripple * Math.sin(20 * (ux + uy - 0.1 * t)),
  );
  return clamp01((p - 0.2) / 0.8);
}

function silkPixels(w, h, t, opts) {
  const out = new Float32Array(w * h * 4);
  const base = hex2rgb(opts.colour);
  const sheen = hex2rgb(opts.sheen);
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const n = silkValue(px / w, py / h, t, opts);
      const v = Math.pow(n, 6);
      const i = (py * w + px) * 4;
      out[i] = base[0] + (sheen[0] - base[0]) * n;
      out[i + 1] = base[1] + (sheen[1] - base[1]) * n;
      out[i + 2] = base[2] + (sheen[2] - base[2]) * n;
      out[i + 3] = v * opts.presence * 255;
    }
  }
  return out;
}

// ---------------------------------------------------------------- threads
function perlin2D(P) {
  const Pi = [Math.floor(P[0]), Math.floor(P[1])];
  const Pf = [P[0] - Pi[0], P[1] - Pi[1]];
  const fade = (v) => v * v * v * (v * (v * 6 - 15) + 10);
  const dot = (gi, dx, dy) => {
    const g = GRAD[((gi % 8) + 8) % 8];
    return g[0] * dx + g[1] * dy;
  };
  const h = (x, y) => PERM[(x & 255) + PERM[y & 255]];
  const n00 = dot(h(Pi[0], Pi[1]), Pf[0], Pf[1]);
  const n10 = dot(h(Pi[0] + 1, Pi[1]), Pf[0] - 1, Pf[1]);
  const n01 = dot(h(Pi[0], Pi[1] + 1), Pf[0], Pf[1] - 1);
  const n11 = dot(h(Pi[0] + 1, Pi[1] + 1), Pf[0] - 1, Pf[1] - 1);
  const u = fade(Pf[0]), v = fade(Pf[1]);
  const a = n00 + (n10 - n00) * u;
  const b = n01 + (n11 - n01) * u;
  return a + (b - a) * v;
}

function drawThreads(ctx, size, t, opts) {
  const count = opts.count, amp = 0.5 * opts.amplitude, waves = opts.waves;
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const perc = i / count;
    const split = opts.split + perc * opts.fray;
    const alpha = (1 - Math.pow(perc, 0.3) * opts.taper) * opts.presence;
    ctx.strokeStyle = `rgba(${opts.rgb[0]},${opts.rgb[1]},${opts.rgb[2]},${Math.max(0, alpha).toFixed(3)})`;
    ctx.lineWidth = Math.max(0.6, 1.2 * (1 - perc));
    ctx.beginPath();
    for (let sx = 0; sx <= 40; sx++) {
      const x = sx / 40;
      const ampNormal = smootherstep(split, Math.max(0.7, split + 0.2), x);
      const finalAmp = ampNormal * amp;
      const ts = t / 10;
      const xnoise = perlin2D([ts * 2.5 + opts.seed, (x * waves + perc) * 2.5]) * (1 - x * 0.3)
        + perlin2D([ts * 3.5 + opts.seed, (x * waves + ts) * 3.5]) / 1.5 * (x * 0.3);
      const y = 0.5 + (perc - 0.5) * opts.distance + xnoise / 2 * finalAmp;
      const px = x * size;
      const py = y * size;
      if (sx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
}

// ---------------------------------------------------------------- orb glow
// React Bits, src/content/Backgrounds/Orb/Orb.jsx: the two light falloffs that
// component is built on, kept exactly as written in its shader.
//   light1(i, a, d) = i / (1 + d * a)
//   light2(i, a, d) = i / (1 + d * d * a)
// The orb itself is a filled sphere of light rather than a ring shell, so this uses
// light2 for the body falloff and the component's bloom term for the halo, with the
// swirl and noise terms left at zero: the reference has no texture in it.
function orbPixels(w, h, opts) {
  const out = new Float32Array(w * h * 4);
  const core = hex2rgb(opts.core);
  const tint = hex2rgb(opts.tint);
  const light2 = (i, a, d) => i / (1 + d * d * a);
  for (let py = 0; py < h; py++) {
    const dy = (py - h / 2) / (h / 2);
    for (let px = 0; px < w; px++) {
      const dx = (px - w / 2) / (w / 2);
      const d = Math.hypot(dx, dy);
      const body = light2(1, opts.attenuation, d);
      const bloom = light2(1, opts.bloomAttenuation, Math.max(d - 0.35, 0)) * opts.bloom;
      const i = (py * w + px) * 4;
      const k = smootherstep(0, 0.92, d);
      out[i] = core[0] + (tint[0] - core[0]) * k;
      out[i + 1] = core[1] + (tint[1] - core[1]) * k;
      out[i + 2] = core[2] + (tint[2] - core[2]) * k;
      out[i + 3] = Math.min(1, (body + bloom) * opts.opacity) * 255;
    }
  }
  return out;
}

// ---------------------------------------------------------------- orb marble
// The reference he sent is a sphere, not a haze: a body a little deeper than the card,
// a hot point of light at its centre, a fine bright rim at its edge and a soft bloom
// outside it. Built on React Bits' Orb (src/content/Backgrounds/Orb/Orb.jsx): its
// light1 / light2 attenuation for the core and the bloom, and its shell radius r0 = 0.8
// as the rim. Its noise and swirl terms are off, because the reference has no texture.
function marblePixels(w, h, opts) {
  const out = new Float32Array(w * h * 4);
  const body = hex2rgb(opts.body);
  const core = hex2rgb(opts.core);
  const rim = hex2rgb(opts.rim);
  const light1 = (i, a, d) => i / (1 + d * a);
  const light2 = (i, a, d) => i / (1 + d * d * a);
  for (let py = 0; py < h; py++) {
    const dy = (py - h / 2) / (h / 2);
    for (let px = 0; px < w; px++) {
      const dx = (px - w / 2) / (w / 2);
      const d = Math.hypot(dx, dy);
      // The core is a point, the way the reference's is: a tight gaussian rather than a
      // broad inverse falloff, with a small glow around it.
      const g = (r) => Math.exp(-(d / r) * (d / r));
      const hot = Math.min(1, (g(opts.coreR) + g(opts.coreR * 2.6) * opts.coreGlow) * opts.coreStrength);
      const ringD = (d - opts.rimAt) / opts.rimWidth;
      const ring = Math.exp(-ringD * ringD) * opts.rimStrength;
      const halo = light2(1, opts.bloomAttenuation, Math.max(d - 1, 0)) * opts.bloom;
      const bodyA = 1 - smootherstep(0.94, 1.02, d);
      const k = Math.min(1, hot + ring);
      const i = (py * w + px) * 4;
      out[i] = body[0] + (core[0] - body[0]) * hot + (rim[0] - body[0]) * ring;
      out[i + 1] = body[1] + (core[1] - body[1]) * hot + (rim[1] - body[1]) * ring;
      out[i + 2] = body[2] + (core[2] - body[2]) * hot + (rim[2] - body[2]) * ring;
      out[i + 3] = Math.min(1, bodyA * opts.bodyAlpha + halo) * 255;
      void k;
    }
  }
  return out;
}

// ---------------------------------------------------------------- entry
// variant 6 = aurora, 7 = silk, 8 = threads. Returns nothing; draws into ctx.
export function paintMarkFill(ctx, box, variant, accentTint, time, stage, bodyFill) {
  if (typeof document === 'undefined') return;
  const size = Math.max(8, Math.round(box.w));
  const ss = 2;
  const px = size * ss;
  const off = document.createElement('canvas');
  off.width = px; off.height = px;
  const c = off.getContext('2d');
  const t = time || 0;
  if (variant === 6) {
    const data = auroraPixels(px, px, t, { stops: ['#8FA6F2', '#C8D4FF', '#7C8FE6'], brightness: 0.55, scale: 3.0, layers: 3 });
    const img = c.createImageData(px, px);
    for (let i = 0; i < data.length; i++) img.data[i] = data[i];
    c.putImageData(img, 0, 0);
  } else if (variant === 7) {
    const data = silkPixels(px, px, t, {
      colour: '#AFC0F5', sheen: '#E9EEFF', presence: 0.5,
      scale: 1.5, rotation: 0.5, fold: 0.45, ripple: 0.22, wave: 0.35, shiftX: 0.2, shiftY: 0.1,
    });
    const img = c.createImageData(px, px);
    for (let i = 0; i < data.length; i++) img.data[i] = data[i];
    c.putImageData(img, 0, 0);
  } else if (variant === 9) {
    const data = orbPixels(px, px, { core: '#FFFFFF', tint: '#C1D0FF', attenuation: 6, bloomAttenuation: 22, bloom: 0.35, opacity: 0.9 });
    const img = c.createImageData(px, px);
    for (let i = 0; i < data.length; i++) img.data[i] = data[i];
    c.putImageData(img, 0, 0);
  } else if (variant === 10) {
    const data = orbPixels(px, px, { core: '#FFFFFF', tint: '#AFC0F5', attenuation: 14, bloomAttenuation: 30, bloom: 0.3, opacity: 0.95 });
    const img = c.createImageData(px, px);
    for (let i = 0; i < data.length; i++) img.data[i] = data[i];
    c.putImageData(img, 0, 0);
  } else if (variant === 15 && stage === 'core') {
    // His call, 19 Dec: "Ye blow dot ki border pe hai bo bs dot me rakho" - the light
    // belongs at the dot, not out on the mark's edge. So the glow is tight: white at
    // the point and spent inside the dot's own radius, with nothing reaching the border.
    const R = px / 2;
    const core = c.createRadialGradient(R, R, 0, R, R, R * 0.11);
    core.addColorStop(0, 'rgba(255,255,255,1)');
    core.addColorStop(0.34, 'rgba(255,255,255,1)');
    core.addColorStop(0.70, 'rgba(255,255,255,0.38)');
    core.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = core;
    c.beginPath(); c.arc(R, R, R * 0.13, 0, Math.PI * 2); c.fill();
  } else if (variant === 15) {
    // Matched to the reference frame, measured rather than guessed. Radial profile of
    // the reference mark, averaged over 72 angles, from its centre outward:
    //   r 0     (255,254,255)   the hot point
    //   r 2     (229,220,188)   its glow, already 86% of white
    //   r 6     (177,165,95)    glow ends about here, 13% of the radius
    //   r 8-46  (152,142,70)    the body, a steady 86% of the card's luminance
    //   r 48-56 rises to (179,168,69)   a soft rim, about 1% over the card
    //   r 58+   (177,166,65)    the card again, with no bloom past the edge
    // So the body is a 14% darkening of whatever is behind it, the rim is a soft light
    // line at the edge, and the core is a point with a glow a tenth of the radius wide.
    const R = px / 2;
    c.save();
    c.beginPath(); c.arc(R, R, R * 0.995, 0, Math.PI * 2); c.clip();
    c.fillStyle = bodyFill || 'rgba(0,0,0,0.16)';
    c.fillRect(0, 0, px, px);
    c.restore();
    // No rim and no bloom on the border. His call, 19 Dec: "border normal kardo..and 2
    // big rings shades mat rakho". The body runs flat to a single soft edge, so the mark
    // carries one ring, not two bands of light.
  } else if (variant >= 12) {
    const accent = hex2rgb(accentTint || '#6C5CE7');
    const dark = [accent[0] * 0.40 + 14, accent[1] * 0.40 + 14, accent[2] * 0.40 + 26];
    const preset = {
      12: { coreR: 0.075, coreGlow: 0.42, coreStrength: 1, rimAt: 0.94, rimWidth: 0.04, rimStrength: 0.20, bloomAttenuation: 26, bloom: 0.5, bodyAlpha: 0.9 },
      13: { coreR: 0.075, coreGlow: 0.42, coreStrength: 1, rimAt: 0.94, rimWidth: 0.04, rimStrength: 0.20, bloomAttenuation: 15, bloom: 0.8, bodyAlpha: 0.9 },
      14: { coreR: 0.14, coreGlow: 0.55, coreStrength: 1, rimAt: 0.93, rimWidth: 0.05, rimStrength: 0.22, bloomAttenuation: 22, bloom: 0.55, bodyAlpha: 0.88 },
    }[variant] || {};
    const data = marblePixels(px, px, {
      body: `#${dark.map((v) => Math.round(Math.min(255, v)).toString(16).padStart(2, '0')).join('')}`,
      core: '#FFFFFF', rim: '#E9EEFF', ...preset,
    });
    const img = c.createImageData(px, px);
    for (let i = 0; i < data.length; i++) img.data[i] = data[i];
    c.putImageData(img, 0, 0);
  } else if (variant === 11) {
    const data = orbPixels(px, px, { core: '#EDF2FF', tint: '#8FA6F2', attenuation: 3, bloomAttenuation: 14, bloom: 0.4, opacity: 0.72 });
    const img = c.createImageData(px, px);
    for (let i = 0; i < data.length; i++) img.data[i] = data[i];
    c.putImageData(img, 0, 0);
  } else {
    c.fillStyle = 'rgba(20,22,45,0.0)';
    c.fillRect(0, 0, px, px);
    drawThreads(c, px, t, {
      count: 14, amplitude: 0.85, waves: 2.2, split: 0.05, fray: 0.5, taper: 0.6,
      distance: 1.0, presence: 0.34, seed: 3.1, rgb: [200, 212, 255],
    });
  }
  // Soft edge, so the fill melts into the card instead of ending on a circle. Variant 15
  // holds the body flat to 92% of the radius and fades only in the last 8%, the single
  // edge the reference has, so there is no second band shading the inside of the ring.
  c.globalCompositeOperation = 'destination-in';
  const m = c.createRadialGradient(px / 2, px / 2, 0, px / 2, px / 2, px / 2);
  if (variant === 15) {
    m.addColorStop(0, 'rgba(0,0,0,1)');
    m.addColorStop(0.92, 'rgba(0,0,0,1)');
    m.addColorStop(0.985, 'rgba(0,0,0,0.55)');
    m.addColorStop(1, 'rgba(0,0,0,0)');
  } else {
    m.addColorStop(0, 'rgba(0,0,0,1)');
    m.addColorStop(0.62, 'rgba(0,0,0,0.95)');
    m.addColorStop(0.9, 'rgba(0,0,0,0.35)');
    m.addColorStop(1, 'rgba(0,0,0,0)');
  }
  c.fillStyle = m;
  c.fillRect(0, 0, px, px);
  ctx.drawImage(off, box.x, box.y, box.w, box.w);
}
