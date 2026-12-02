/* RW.CARS.DESIGN geometry: the series' cars as side profiles, authored in metres (x from the rear tip, h above the ground)
   and turned into SVG path data. Colours, shapes and numbers only: no logo, no wordmark, no sponsor mark.
   One geometry per car; styles.cjs paints it four ways. */
'use strict';

const S = 116;          // px per metre
const G = 152;          // ground line (tyre bottom) in px
const H = 168;          // canvas height in px
const M = 12;           // left margin in px

const r1 = (n) => Math.round(n * 10) / 10;
const px = (x) => r1(M + x * S);
const py = (h) => r1(G - h * S);
const pt = (x, h) => px(x) + ',' + py(h);

/* smooth path through points [x, h, 'c'?] (a 'c' point is a corner); Catmull-Rom turned into cubic curves */
function smooth(pts, closed) {
  const P = pts.map((p) => ({ x: M + p[0] * S, y: G - p[1] * S, c: p[2] === 'c' }));
  const n = P.length;
  const get = (i) => (closed ? P[((i % n) + n) % n] : P[Math.max(0, Math.min(n - 1, i))]);
  let d = 'M' + r1(P[0].x) + ',' + r1(P[0].y);
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const c1 = p1.c ? [p1.x + (p2.x - p1.x) / 3, p1.y + (p2.y - p1.y) / 3] : [p1.x + (p2.x - p0.x) / 6, p1.y + (p2.y - p0.y) / 6];
    const c2 = p2.c ? [p2.x - (p2.x - p1.x) / 3, p2.y - (p2.y - p1.y) / 3] : [p2.x - (p3.x - p1.x) / 6, p2.y - (p3.y - p1.y) / 6];
    d += 'C' + r1(c1[0]) + ',' + r1(c1[1]) + ' ' + r1(c2[0]) + ',' + r1(c2[1]) + ' ' + r1(p2.x) + ',' + r1(p2.y);
  }
  return d + (closed ? 'Z' : '');
}
/* straight polygon or polyline */
function poly(pts, closed) {
  return 'M' + pts.map((p) => pt(p[0], p[1])).join('L') + (closed ? 'Z' : '');
}

/* stroked digits (no font): 36 wide, 60 high boxes */
const DIG = {
  '0': 'M18 2C6 2 4 14 4 30C4 46 6 58 18 58C30 58 32 46 32 30C32 14 30 2 18 2Z',
  '1': 'M6 14L20 2L20 58',
  '2': 'M5 16C6 7 12 3 19 3C28 3 33 9 33 18C33 27 26 35 5 57L34 57',
  '3': 'M5 8C10 3 15 2 19 2C29 2 32 8 32 15C32 23 27 29 16 29C28 29 34 35 34 44C34 53 28 58 18 58C12 58 7 56 3 51',
  '4': 'M28 58L28 2L3 40L36 40',
  '5': 'M31 3L8 3L5 29C10 25 15 24 19 24C29 24 34 30 34 41C34 52 28 58 18 58C11 58 6 55 3 50',
  '6': 'M34 8C29 2 23 0 18 0C6 0 0 14 0 32L0 40C0 52 7 60 18 60C29 60 36 52 36 41C36 30 29 23 18 23C7 23 0 30 0 40',
  '7': 'M3 3L34 3L14 58',
  '8': 'M18 2C8 2 4 8 4 15C4 23 10 28 18 29C27 30 33 36 33 44C33 53 27 58 18 58C9 58 3 53 3 44C3 36 9 30 18 29C27 28 32 23 32 15C32 8 28 2 18 2Z',
  '9': 'M2 52C7 58 13 60 18 60C30 60 36 46 36 28L36 20C36 8 29 0 18 0C7 0 0 8 0 19C0 30 7 37 18 37C29 37 36 30 36 20'
};
/* number as one path, left edge x (m), baseline-bottom h (m), height hm (m) */
function digits(text, x, h, hm) {
  const k = (hm * S) / 60, adv = 48;
  let out = '';
  [...String(text)].forEach((ch, i) => {
    out += '<path d="' + DIG[ch] + '" transform="translate(' + r1(px(x) + i * adv * k) + ' ' + r1(py(h + hm)) + ') scale(' + k.toFixed(4) + ')"/>';
  });
  return { svg: out, wpx: (String(text).length * adv - 12) * k, k };
}

/* ---------- the cars ---------- */
/* layer: { c: palette key, d: path, k: 'fill' | 'line' | 'fl' (fill and outline), w: line width in m, t: tags }
   t tags: 'fine' (dropped at small sizes), 'deco' (flat style only), 'tech' (line style only)
   wheel layer: { wheel: { x, r, w (tyre width m), cov (covered by body, rim shown small) } } */

function f1() {
  const L = 5.5;
  const layers = [];
  // rear wing: pillar, planes, endplate (black, like the SF-26's wings)
  layers.push({ c: 'wing', k: 'line', w: 0.05, d: smooth([[1.32, 0.50, 'c'], [1.00, 0.63], [0.66, 0.80, 'c']]) });
  layers.push({ c: 'wing', k: 'line', w: 0.028, d: smooth([[0.30, 0.43, 'c'], [0.62, 0.43, 'c']]) });
  layers.push({ c: 'wing', k: 'fl', d: smooth([[0.05, 0.84, 'c'], [0.70, 0.80, 'c'], [0.72, 0.84, 'c'], [0.08, 0.89, 'c']], true) });
  layers.push({ c: 'wing', k: 'fl', d: smooth([[0.00, 0.95, 'c'], [0.74, 0.90, 'c'], [0.76, 0.95, 'c'], [0.03, 1.00, 'c']], true) });
  layers.push({ c: 'wing', k: 'fl', d: smooth([[0.02, 0.60, 'c'], [0.00, 0.99, 'c'], [0.78, 0.99, 'c'], [0.90, 0.72, 'c'], [0.80, 0.56, 'c']], true), t: ['plate'] });
  layers.push({ c: 'acc2', k: 'line', w: 0.014, d: smooth([[0.10, 0.93, 'c'], [0.70, 0.93, 'c']]), t: ['fine'] });
  // floor and diffuser
  layers.push({ c: 'dark', k: 'fl', d: smooth([[0.84, 0.36, 'c'], [1.42, 0.075, 'c'], [4.35, 0.075, 'c'], [4.35, 0.035, 'c'], [1.55, 0.035, 'c'], [0.92, 0.27, 'c']], true) });
  // engine cover, airbox and the jagged shark fin (white)
  layers.push({ c: 'cover', k: 'fl', d: smooth([
    [1.00, 0.44, 'c'], [1.04, 0.56, 'c'], [1.30, 0.68, 'c'], [1.33, 0.64, 'c'], [1.62, 0.79, 'c'], [1.65, 0.75, 'c'],
    [1.92, 0.89, 'c'], [2.20, 0.945], [2.42, 0.955], [2.53, 0.90], [2.58, 0.74, 'c'], [2.60, 0.42, 'c']], true) });
  layers.push({ c: 'dark', k: 'fl', d: smooth([[2.43, 0.90], [2.53, 0.895], [2.55, 0.80], [2.47, 0.80]], true), t: ['fine'] }); // airbox mouth
  // helmet behind the cockpit rim
  layers.push({ helmet: { x: 2.98, h: 0.74, r: 0.135 } });
  // body: nose, monocoque and sidepod (red)
  layers.push({ c: 'body', k: 'fl', d: smooth([
    [1.06, 0.30, 'c'], [1.10, 0.43, 'c'], [1.8, 0.455], [2.4, 0.50], [2.78, 0.57], [3.05, 0.595], [3.46, 0.60, 'c'],
    [3.95, 0.52], [4.5, 0.355], [5.0, 0.26], [5.30, 0.225], [5.40, 0.19], [5.38, 0.15, 'c'],
    [4.9, 0.13], [4.3, 0.09, 'c'], [3.0, 0.06, 'c'], [1.4, 0.06, 'c'], [1.08, 0.18]], true) });
  // black lower body
  layers.push({ c: 'dark', k: 'fl', d: smooth([
    [1.2, 0.07, 'c'], [1.12, 0.17, 'c'], [2.0, 0.19], [3.0, 0.22], [3.9, 0.20, 'c'], [4.3, 0.11, 'c'], [4.3, 0.085, 'c'], [3.0, 0.07, 'c']], true), t: ['lower'] });
  // sidepod inlet and vent
  layers.push({ c: 'dark', k: 'fl', d: smooth([[3.05, 0.31], [3.4, 0.35], [3.42, 0.28, 'c'], [3.06, 0.255, 'c']], true), t: ['fine'] });
  layers.push({ c: 'dark', k: 'line', w: 0.012, d: poly([[1.7, 0.33], [2.45, 0.37]]), t: ['fine'] });
  layers.push({ c: 'dark', k: 'line', w: 0.012, d: poly([[1.72, 0.30], [2.40, 0.34]]), t: ['fine'] });
  // white band round the halo base, and a thin accent line along the sidepod
  layers.push({ c: 'cover', k: 'line', w: 0.02, d: smooth([[1.9, 0.43], [2.6, 0.47], [3.2, 0.52]]), t: ['deco', 'fine'] });
  // halo
  layers.push({ c: 'halo', k: 'line', w: 0.03, d: smooth([[3.66, 0.57, 'c'], [3.45, 0.87], [3.12, 0.935], [2.80, 0.90], [2.58, 0.75, 'c']]) });
  layers.push({ c: 'halo', k: 'line', w: 0.026, d: smooth([[3.38, 0.88, 'c'], [3.35, 0.60, 'c']]), t: ['fine'] });
  // wheels
  layers.push({ wheel: { x: 1.0, r: 0.36, w: 0.40 } });
  layers.push({ wheel: { x: 4.40, r: 0.352, w: 0.32 } });
  // front wing: pylons, planes, endplate
  layers.push({ c: 'wing', k: 'fl', d: smooth([[4.98, 0.19, 'c'], [5.20, 0.17, 'c'], [5.22, 0.115, 'c'], [4.98, 0.115, 'c']], true), t: ['fine'] });
  layers.push({ c: 'wing', k: 'fl', d: smooth([[4.86, 0.07, 'c'], [5.52, 0.07, 'c'], [5.52, 0.115, 'c'], [4.86, 0.12, 'c']], true) });
  layers.push({ c: 'wing', k: 'fl', d: smooth([[4.94, 0.16, 'c'], [5.45, 0.17, 'c'], [5.46, 0.205, 'c'], [4.96, 0.20, 'c']], true), t: ['fine'] });
  layers.push({ c: 'wing', k: 'fl', d: smooth([[4.80, 0.055, 'c'], [5.54, 0.055, 'c'], [5.50, 0.27, 'c'], [5.28, 0.30, 'c'], [4.84, 0.24, 'c']], true), t: ['plate'] });
  layers.push({ c: 'acc2', k: 'line', w: 0.012, d: poly([[4.92, 0.095], [5.40, 0.105]]), t: ['fine'] });
  return { id: 'f1', L, layers, nums: [{ n: '16', x: 1.78, h: 0.55, hm: 0.19, c: 'num' }] };
}

const CARS = { f1 };

module.exports = { S, G, H, M, px, py, pt, smooth, poly, digits, CARS, DIG };
