/* RW.CARS.DESIGN painters: the same geometry (geom.cjs) drawn four ways.
   A flat livery in the logo's language, B technical line drawing, C ink and marker sketch, D soft-shaded and glossy.
   symbols(style) gives one <symbol> per car and size ('A-f1' and the small 'A-f1-s'), plus the style's shared <defs>. */
'use strict';
const g = require('./geom.cjs');
const { S, G, H, M, px, py, PAL, PALKEY, digits } = g;

const INK = '#050B16';
const r1 = (n) => Math.round(n * 10) / 10;
const NAMES = { A: 'Flat livery', B: 'Technical line', C: 'Ink and marker', D: 'Soft gloss' };

function at(o) {
  let a = '', st = '';
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (v === undefined || v === null || v === false) continue;
    if (typeof v === 'string' && v.includes('var(')) st += k + ':' + v + ';'; else a += ' ' + k + '="' + v + '"';
  }
  return a + (st ? ' style="' + st + '"' : '');
}
function shade(c, t) {
  if (c.includes('var(')) return 'color-mix(in srgb,' + c + ' ' + Math.round((1 - Math.abs(t)) * 100) + '%,' + (t < 0 ? '#000' : '#fff') + ')';
  const n = parseInt(c.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(t < 0 ? v * (1 + t) : v + (255 - v) * t)));
  return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('');
}
const mix = (c, pct, bg) => 'color-mix(in srgb,' + c + ' ' + pct + '%,' + bg + ')';
const tags = (l) => l.t || [];
const has = (l, t) => tags(l).includes(t);
const pal = (id) => PAL[PALKEY[id] || id];

function layersFor(car, style, small) {
  return car.layers.filter((l) => {
    const t = tags(l);
    if (style === 'B') { if (t.includes('deco') || t.includes('hl') || t.includes('roundel')) return false; }
    else if (t.includes('tech')) return false;
    if (small && (t.includes('fine') || t.includes('hl'))) return false;
    return true;
  });
}
const wheelGeo = (w) => ({ cx: px(w.x), cy: r1(G - w.r * S), R: r1(w.r * S) });
const circ = (cx, cy, r, o) => '<circle cx="' + cx + '" cy="' + cy + '" r="' + r1(r) + '"' + at(o) + '/>';
const hmet = (hl) => ({ cx: px(hl.x), cy: r1(py(hl.h)), R: r1(hl.r * S) });
const visorD = (c) => 'M' + r1(c.cx + c.R * 0.12) + ',' + r1(c.cy - c.R * 0.42) + 'C' + r1(c.cx + c.R * 0.6) + ',' + r1(c.cy - c.R * 0.62) + ' ' + r1(c.cx + c.R * 0.98) + ',' + r1(c.cy - c.R * 0.3) + ' ' + r1(c.cx + c.R * 0.97) + ',' + r1(c.cy + c.R * 0.06) + 'L' + r1(c.cx + c.R * 0.2) + ',' + r1(c.cy + c.R * 0.2) + 'Z';
function numTransforms(car, P, small, o) {
  if (small) return '';
  let out = '';
  for (const n of car.nums) {
    const d = digits(n.n, n.x, n.h, n.hm);
    out += '<g' + at(Object.assign({ fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', stroke: P[n.c] || '#fff', 'stroke-width': o.sw || 9 }, o.extra || {})) + '>' +
      d.parts.map((p) => '<path d="' + p.d + '" transform="' + p.tr + '"/>').join('') + '</g>';
  }
  return out;
}

/* ---------- A: flat livery in the logo's language: flat fills, thin dark outline at 55%, white highlight stroke at 32% ---------- */
function paintA(id, car, small) {
  const P = pal(id), sw = small ? 1.5 : 2.1, o = [];
  const ink = { stroke: INK, 'stroke-opacity': 0.55, 'stroke-width': sw, 'stroke-linejoin': 'round' };
  for (const l of layersFor(car, 'A', small)) {
    if (l.wheel) {
      const w = wheelGeo(l.wheel);
      o.push(circ(w.cx, w.cy, w.R, Object.assign({ fill: P.tyre }, ink)));
      o.push(circ(w.cx, w.cy, w.R * 0.84, { fill: 'none', stroke: '#2A2D33', 'stroke-width': r1(w.R * 0.1) }));
      o.push(circ(w.cx, w.cy, w.R * 0.6, Object.assign({ fill: P.rim }, ink, { 'stroke-width': 1.3 })));
      if (l.wheel.cov) o.push(circ(w.cx, w.cy, w.R * 0.64, Object.assign({ fill: P.body }, ink, { 'stroke-width': 1.3 })));
      o.push(circ(w.cx, w.cy, w.R * 0.17, { fill: '#2A2D33' }));
    } else if (l.arch) {
      const c = { cx: px(l.arch.x), cy: r1(G - (l.arch.r - 0.022) * S) };
      o.push(circ(c.cx, c.cy, l.arch.r * S, { fill: '#0A0D12', stroke: INK, 'stroke-opacity': 0.55, 'stroke-width': sw }));
    } else if (l.helmet) {
      const c = hmet(l.helmet);
      o.push(circ(c.cx, c.cy, c.R, Object.assign({ fill: P.helmet }, ink)));
      o.push('<path d="' + visorD(c) + '"' + at({ fill: P.visor }) + '/>');
      o.push('<path d="M' + r1(c.cx - c.R * 0.7) + ',' + r1(c.cy - c.R * 0.3) + 'C' + r1(c.cx - c.R * 0.4) + ',' + r1(c.cy - c.R * 0.8) + ' ' + r1(c.cx + c.R * 0.1) + ',' + r1(c.cy - c.R * 0.9) + ' ' + r1(c.cx + c.R * 0.3) + ',' + r1(c.cy - c.R * 0.8) + '" fill="none" stroke="#fff" stroke-opacity=".32" stroke-width="' + r1(c.R * 0.22) + '" stroke-linecap="round"/>');
    } else if (has(l, 'hl')) {
      o.push('<path d="' + l.d + '" fill="none" stroke="#fff" stroke-opacity=".32" stroke-width="' + r1(l.w * S) + '" stroke-linecap="round"/>');
    } else if (l.k === 'line') {
      o.push('<path d="' + l.d + '"' + at({ fill: 'none', stroke: P[l.c], 'stroke-width': r1(Math.max(1.3, l.w * S)), 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }) + '/>');
    } else if (l.k === 'fill') {
      o.push('<path d="' + l.d + '"' + at({ fill: P[l.c] }) + '/>');
    } else {
      o.push('<path d="' + l.d + '"' + at(Object.assign({ fill: P[l.c] }, ink)) + '/>');
    }
  }
  o.push(numTransforms(car, P, small, { sw: 9 }));
  return o.join('');
}

/* ---------- B: technical line drawing: thin strokes, hidden lines masked, axle crosshairs, dimension lines, no numbers ---------- */
function paintB(id, car, small) {
  const P = pal(id), bg = 'var(--b-bg,#0A1830)', o = [];
  const lw = small ? 1.35 : 1.15;
  const line = (c) => shade(c, c === P.dark || c === P.tyre || c === P.halo || c === P.wing ? 0.62 : 0.28);
  const L = car.L;
  const x0 = px(0), x1 = px(L);
  if (!small) o.push('<path d="M' + (x0 - 4) + ',' + G + 'H' + (x1 + 6) + '" stroke="#9FB4D0" stroke-opacity=".45" stroke-width=".8" stroke-dasharray="5 3"/>');
  for (const l of layersFor(car, 'B', small)) {
    if (l.wheel) {
      const w = wheelGeo(l.wheel);
      o.push(circ(w.cx, w.cy, w.R, { fill: bg, stroke: '#C9D6EA', 'stroke-width': lw }));
      o.push(circ(w.cx, w.cy, w.R * 0.8, { fill: 'none', stroke: '#C9D6EA', 'stroke-opacity': 0.55, 'stroke-width': 0.8 }));
      o.push(circ(w.cx, w.cy, w.R * 0.58, { fill: bg, stroke: '#C9D6EA', 'stroke-width': lw }));
      o.push(circ(w.cx, w.cy, w.R * 0.14, { fill: 'none', stroke: '#C9D6EA', 'stroke-width': lw }));
      if (!small) {
        o.push('<path d="M' + r1(w.cx - w.R * 1.28) + ',' + w.cy + 'H' + r1(w.cx + w.R * 1.28) + 'M' + w.cx + ',' + r1(w.cy - w.R * 1.28) + 'V' + r1(w.cy + w.R * 1.12) + '" stroke="#FF9A3C" stroke-opacity=".85" stroke-width=".8" stroke-dasharray="7 2 1.5 2"/>');
        for (let k = 0; k < 5; k++) { const a = (k * 72 - 90) * Math.PI / 180; o.push('<path d="M' + r1(w.cx + Math.cos(a) * w.R * 0.16) + ',' + r1(w.cy + Math.sin(a) * w.R * 0.16) + 'L' + r1(w.cx + Math.cos(a) * w.R * 0.58) + ',' + r1(w.cy + Math.sin(a) * w.R * 0.58) + '" stroke="#C9D6EA" stroke-opacity=".7" stroke-width=".8"/>'); }
      }
      if (l.wheel.cov) o.push(circ(w.cx, w.cy, w.R * 0.64, { fill: mix(P.body, 20, bg), stroke: line(P.body), 'stroke-width': lw }));
    } else if (l.arch) {
      o.push(circ(px(l.arch.x), r1(G - (l.arch.r - 0.022) * S), l.arch.r * S, { fill: bg, stroke: '#7F93B2', 'stroke-width': 0.9, 'stroke-dasharray': '3 2' }));
    } else if (l.helmet) {
      const c = hmet(l.helmet);
      o.push(circ(c.cx, c.cy, c.R, { fill: bg, stroke: '#C9D6EA', 'stroke-width': lw }));
      o.push('<path d="' + visorD(c) + '" fill="none" stroke="#C9D6EA" stroke-width=".9"/>');
    } else if (l.k === 'line') {
      o.push('<path d="' + l.d + '"' + at({ fill: 'none', stroke: line(P[l.c]), 'stroke-width': r1(Math.max(1, Math.min(2.6, l.w * S * 0.5))), 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }) + '/>');
    } else {
      o.push('<path d="' + l.d + '"' + at({ fill: l.k === 'fill' ? line(P[l.c]) : mix(P[l.c], l.c === 'body' ? 58 : (l.c === 'cover' ? 40 : 16), bg), stroke: line(P[l.c]), 'stroke-width': lw, 'stroke-linejoin': 'round' }) + '/>');
    }
  }
  if (!small) {
    const [a, b] = car.axles, ya = G + 9;
    const dim = (xa, xb, y, k) => '<path d="M' + xa + ',' + (y - 3) + 'V' + (y + 3) + 'M' + xb + ',' + (y - 3) + 'V' + (y + 3) + 'M' + xa + ',' + y + 'H' + xb + '" stroke="#FF9A3C" stroke-width=".9"/>' +
      '<path d="M' + (xa + 6) + ',' + (y - 2) + 'L' + xa + ',' + y + 'L' + (xa + 6) + ',' + (y + 2) + 'M' + (xb - 6) + ',' + (y - 2) + 'L' + xb + ',' + y + 'L' + (xb - 6) + ',' + (y + 2) + '" fill="none" stroke="#FF9A3C" stroke-width=".9"/>';
    o.push(dim(px(a), px(b), ya));
    o.push('<path d="M' + px(a) + ',' + (G - car.rr * S) + 'V' + (ya - 4) + 'M' + px(b) + ',' + (G - car.fr * S) + 'V' + (ya - 4) + '" stroke="#FF9A3C" stroke-opacity=".5" stroke-width=".7" stroke-dasharray="2 2"/>');
    const yt = py(car.hmax) - 10;
    o.push(dim(x0, x1, yt));
    o.push('<path d="M' + x0 + ',' + (yt + 3) + 'V' + (G - 8) + 'M' + x1 + ',' + (yt + 3) + 'V' + (G - 8) + '" stroke="#9FB4D0" stroke-opacity=".35" stroke-width=".7" stroke-dasharray="2 3"/>');
  }
  return o.join('');
}

/* ---------- C: ink and marker sketch: paper-white sticker outline, offset colour fill, wobbling ink line ---------- */
function paintC(id, car, small) {
  const P = pal(id), ls = layersFor(car, 'C', small), st = [], mk = [], ik = [];
  const inkW = small ? 1.9 : 1.6, INKC = '#10131B';
  for (const l of ls) {
    if (l.wheel) {
      const w = wheelGeo(l.wheel);
      st.push(circ(w.cx, w.cy, w.R + 4.5, { fill: '#FBF9F3' }));
      mk.push(circ(w.cx, w.cy, w.R, { fill: '#2B2F38' }));
      mk.push(circ(w.cx, w.cy, w.R * 0.58, { fill: '#C9CED6' }));
      if (l.wheel.cov) mk.push(circ(w.cx, w.cy, w.R * 0.66, { fill: P.body }));
      ik.push(circ(w.cx, w.cy, w.R, { fill: 'none' }));
      ik.push(circ(w.cx, w.cy, w.R * 0.58, { fill: 'none' }));
      ik.push(circ(w.cx, w.cy, w.R * 0.14, { fill: 'none' }));
      if (false) for (let k = 0; k < 5; k++) { const a = (k * 72 - 80) * Math.PI / 180; ik.push('<path d="M' + r1(w.cx + Math.cos(a) * w.R * 0.15) + ',' + r1(w.cy + Math.sin(a) * w.R * 0.15) + 'L' + r1(w.cx + Math.cos(a) * w.R * 0.56) + ',' + r1(w.cy + Math.sin(a) * w.R * 0.56) + '" fill="none"/>'); }
    } else if (l.arch) {
      const c = { cx: px(l.arch.x), cy: r1(G - (l.arch.r - 0.022) * S) };
      mk.push(circ(c.cx, c.cy, l.arch.r * S, { fill: '#171A22' }));
      ik.push(circ(c.cx, c.cy, l.arch.r * S, { fill: 'none' }));
    } else if (l.helmet) {
      const c = hmet(l.helmet);
      st.push(circ(c.cx, c.cy, c.R + 4.5, { fill: '#FBF9F3' }));
      mk.push(circ(c.cx, c.cy, c.R, { fill: P.helmet }));
      mk.push('<path d="' + visorD(c) + '"' + at({ fill: '#1B2A44' }) + '/>');
      ik.push(circ(c.cx, c.cy, c.R, { fill: 'none' }));
    } else if (has(l, 'hl')) {
      continue;
    } else if (l.k === 'line') {
      const w = r1(Math.max(1.6, l.w * S));
      st.push('<path d="' + l.d + '" fill="none" stroke="#FBF9F3" stroke-width="' + r1(w + 8) + '" stroke-linecap="round" stroke-linejoin="round"/>');
      mk.push('<path d="' + l.d + '"' + at({ fill: 'none', stroke: P[l.c], 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }) + '/>');
    } else {
      st.push('<path d="' + l.d + '" fill="#FBF9F3" stroke="#FBF9F3" stroke-width="8" stroke-linejoin="round"/>');
      mk.push('<path d="' + l.d + '"' + at({ fill: P[l.c] }) + '/>');
      if (l.k !== 'fill') ik.push('<path d="' + l.d + '" fill="none"/>');
    }
  }
  const wob = small ? 'C-wob-s' : 'C-wob';
  return '<g filter="url(#' + wob + ')"><g>' + st.join('') + '</g>' +
    '<g transform="translate(2.6 2.2)" opacity=".93">' + mk.join('') + '</g>' +
    '<g fill="none" stroke="' + INKC + '" stroke-width="' + inkW + '" stroke-linecap="round" stroke-linejoin="round">' + ik.join('') + '</g>' +
    numTransforms(car, P, small, { sw: 9.5 }) + '</g>';
}

/* ---------- D: soft shaded and glossy: gradients, blurred highlight streaks, blurred ground shadow ---------- */
const GR = ['body', 'cover', 'wing', 'dark', 'halo', 'acc', 'pink', 'blue'];
function gradId(id, role) { return 'D-' + id + '-' + role; }
function defsD(ids) {
  let d = '<linearGradient id="D-tyre" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4A505B"/><stop offset=".5" stop-color="#1B1E25"/><stop offset="1" stop-color="#090B0F"/></linearGradient>' +
    '<linearGradient id="D-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F4F6FA"/><stop offset=".55" stop-color="#9AA3AF"/><stop offset="1" stop-color="#4D5461"/></linearGradient>' +
    '<linearGradient id="D-glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5F86C0"/><stop offset=".4" stop-color="#1B2F52"/><stop offset="1" stop-color="#0A1426"/></linearGradient>' +
    '<filter id="D-blur" x="-10%" y="-60%" width="120%" height="220%"><feGaussianBlur stdDeviation="1.1"/></filter>' +
    '<filter id="D-shadow" x="-10%" y="-200%" width="120%" height="500%"><feGaussianBlur stdDeviation="5"/></filter>';
  for (const id of ids) {
    const P = pal(id);
    for (const r of GR) {
      const c = P[r]; if (!c) continue;
      const top = r === 'body' ? P.hi : shade(c, 0.3), bot = r === 'body' ? P.lo : shade(c, -0.38);
      d += '<linearGradient id="' + gradId(id, r) + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0"' + at({ 'stop-color': top }) + '/><stop offset=".42"' + at({ 'stop-color': c }) + '/><stop offset="1"' + at({ 'stop-color': bot }) + '/></linearGradient>';
    }
  }
  return d;
}
function paintD(id, car, small) {
  const P = pal(id), o = [];
  const x0 = px(0), x1 = px(car.L);
  o.push('<ellipse cx="' + r1((x0 + x1) / 2) + '" cy="' + (G + 2) + '" rx="' + r1((x1 - x0) * 0.52) + '" ry="7" fill="#000" fill-opacity=".55" filter="url(#D-shadow)"/>');
  const edge = (c) => ({ stroke: shade(c, -0.55), 'stroke-opacity': 0.55, 'stroke-width': small ? 1.1 : 0.9, 'stroke-linejoin': 'round' });
  for (const l of layersFor(car, 'D', small)) {
    if (l.wheel) {
      const w = wheelGeo(l.wheel);
      o.push(circ(w.cx, w.cy, w.R, { fill: 'url(#D-tyre)', stroke: '#050709', 'stroke-width': 1 }));
      o.push(circ(w.cx, w.cy, w.R * 0.86, { fill: 'none', stroke: '#fff', 'stroke-opacity': 0.12, 'stroke-width': r1(w.R * 0.06) }));
      o.push(circ(w.cx, w.cy, w.R * 0.6, { fill: 'url(#D-rim)', stroke: '#2B3038', 'stroke-width': 1 }));
      o.push(circ(w.cx, w.cy, w.R * 0.36, { fill: 'none', stroke: '#2B3038', 'stroke-opacity': 0.5, 'stroke-width': 1 }));
      if (l.wheel.cov) o.push(circ(w.cx, w.cy, w.R * 0.64, Object.assign({ fill: 'url(#' + gradId(id, 'body') + ')' }, edge(P.body))));
      o.push(circ(w.cx, w.cy, w.R * 0.14, { fill: '#2B3038' }));
      o.push('<path d="M' + r1(w.cx - w.R * 0.78) + ',' + r1(w.cy - w.R * 0.34) + 'A' + r1(w.R * 0.86) + ',' + r1(w.R * 0.86) + ' 0 0,1 ' + r1(w.cx - w.R * 0.1) + ',' + r1(w.cy - w.R * 0.85) + '" fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="' + r1(Math.max(1.4, w.R * 0.09)) + '" stroke-linecap="round" filter="url(#D-blur)"/>');
    } else if (l.arch) {
      const c = { cx: px(l.arch.x), cy: r1(G - (l.arch.r - 0.022) * S) };
      o.push(circ(c.cx, c.cy, l.arch.r * S, { fill: '#07090D', stroke: '#000', 'stroke-opacity': 0.6, 'stroke-width': 1 }));
    } else if (l.helmet) {
      const c = hmet(l.helmet);
      o.push('<radialGradient id="D-h-' + id + (small ? 's' : '') + '" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".45"' + at({ 'stop-color': P.helmet }) + '/><stop offset="1"' + at({ 'stop-color': shade(P.helmet, -0.42) }) + '/></radialGradient>');
      o.push(circ(c.cx, c.cy, c.R, Object.assign({ fill: 'url(#D-h-' + id + (small ? 's' : '') + ')' }, edge(P.helmet))));
      o.push('<path d="' + visorD(c) + '" fill="url(#D-glass)"/>');
    } else if (has(l, 'hl')) {
      o.push('<path d="' + l.d + '" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="' + r1(l.w * S * 1.2) + '" stroke-linecap="round" filter="url(#D-blur)"/>');
    } else if (l.k === 'line') {
      o.push('<path d="' + l.d + '"' + at({ fill: 'none', stroke: l.c === 'halo' ? '#232730' : P[l.c], 'stroke-width': r1(Math.max(1.3, l.w * S)), 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }) + '/>');
    } else if (l.k === 'fill') {
      o.push('<path d="' + l.d + '"' + at({ fill: P[l.c] }) + '/>');
    } else {
      const gradient = GR.includes(l.c) ? 'url(#' + gradId(id, l.c) + ')' : (l.c === 'glass' ? 'url(#D-glass)' : P[l.c]);
      o.push('<path d="' + l.d + '"' + at(Object.assign({ fill: gradient }, edge(P[l.c] || '#000'))) + '/>');
    }
  }
  o.push(numTransforms(car, P, small, { sw: 9, extra: { 'stroke-opacity': 0.96 } }));
  return o.join('');
}

const PAINT = { A: paintA, B: paintB, C: paintC, D: paintD };

function defsFor(style, ids) {
  if (style === 'C') {
    const f = (idn, sc) => '<filter id="' + idn + '" filterUnits="userSpaceOnUse" x="-20" y="-20" width="760" height="210"><feTurbulence type="fractalNoise" baseFrequency=".032" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="' + sc + '" xChannelSelector="R" yChannelSelector="G"/></filter>';
    return f('C-wob', 4.2) + f('C-wob-s', 2.4);
  }
  if (style === 'D') return defsD(ids);
  return '';
}

/* all symbols of one style: returns the markup for a hidden <svg> */
function symbols(style, cars) {
  const ids = Object.keys(cars);
  let out = '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>' + defsFor(style, ids) + '</defs>';
  for (const id of ids) {
    const car = cars[id], vbw = Math.ceil(M + car.L * S + 12);
    for (const small of [false, true]) {
      out += '<symbol id="' + style + '-' + id + (small ? '-s' : '') + '" viewBox="0 0 ' + vbw + ' ' + H + '">' + PAINT[style](id, car, small) + '</symbol>';
    }
  }
  return out + '</svg>';
}
function vb(cars, id) { return { w: Math.ceil(M + cars[id].L * S + 12), h: H }; }

module.exports = { symbols, vb, NAMES, shade, pal, INK };
