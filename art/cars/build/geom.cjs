/* RW.CARS.DESIGN geometry: the series' cars as side profiles, authored in metres (x from the rear tip, h above the ground)
   and turned into SVG path data. Colours, shapes and numbers only: no logo, no wordmark, no sponsor mark.
   One geometry per car; styles.cjs paints it four ways.
   layer: { c: palette role, k: 'fill' | 'line' | 'fl' (fill and outline), w: line width in m, d: path, t: tags }
   tags: 'fine' (dropped at small sizes), 'deco' (not in the technical drawing), 'tech' (technical drawing only), 'hl' (highlight streak), 'plate' (endplate)
   special layers: { wheel: { x, r, cov } }, { helmet: { x, h, r } }, { arch: { x, r } } */
'use strict';

const S = 116;          // px per metre
const G = 152;          // ground line (tyre bottom) in px
const H = 168;          // canvas height in px
const M = 12;           // left margin in px
const CW = 700;         // canvas width in px

const r1 = (n) => Math.round(n * 10) / 10;
let W = { x: (x) => x, h: (h) => h };           // warp used while a car is being built
const px = (x) => r1(M + x * S);
const py = (h) => r1(G - h * S);
const pt = (x, h) => r1(M + W.x(x) * S) + ',' + r1(G - W.h(h) * S);

/* smooth path through points [x, h, 'c'?] (a 'c' point is a corner); Catmull-Rom turned into cubic curves */
function smooth(pts, closed) {
  const P = pts.map((p) => ({ x: M + W.x(p[0]) * S, y: G - W.h(p[1]) * S, c: p[2] === 'c' }));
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
/* number as paths, left edge x (m), bottom h (m), height hm (m); returns the path elements' d and transform */
function digits(text, x, h, hm) {
  const k = (hm * S) / 60, adv = 48;
  const parts = [];
  [...String(text)].forEach((ch, i) => {
    parts.push({ d: DIG[ch], tr: 'translate(' + r1(px(x) + i * adv * k) + ' ' + r1(py(h + hm)) + ') scale(' + k.toFixed(4) + ')' });
  });
  return { parts, wpx: (String(text).length * adv - 12) * k, k };
}

/* ---------- palettes: roles to colours (Formula E reads CSS variables so the page can switch white / blue) ---------- */
const PAL = {
  f1:  { body: '#D40000', hi: '#FF4B3A', lo: '#8C0000', cover: '#F2F2F2', wing: '#14161A', dark: '#14161A', acc: '#F2F2F2', acc2: '#F2F2F2', halo: '#1E2026', num: '#F2F2F2', helmet: '#F5F5F5', visor: '#0E1A2E', glass: '#0E1A2E', tyre: '#14161A', rim: '#B9C0C9', stripe: '#CE1126' },
  f2:  { body: '#1C5FD8', hi: '#5C95FF', lo: '#0F3A8C', cover: '#F2F5FA', wing: '#0B1F4A', dark: '#0B1428', acc: '#F2F5FA', acc2: '#8CB4FF', halo: '#161B26', num: '#F2F5FA', helmet: '#F5F5F5', visor: '#0E1A2E', glass: '#0E1A2E', tyre: '#14161A', rim: '#B9C0C9', stripe: '#8CB4FF' },
  f3:  { body: '#FF7A00', hi: '#FFB04A', lo: '#B34F00', cover: '#F7F3EC', wing: '#14161A', dark: '#14161A', acc: '#14161A', acc2: '#FFFFFF', halo: '#1E2026', num: '#14161A', helmet: '#F5F5F5', visor: '#0E1A2E', glass: '#0E1A2E', tyre: '#14161A', rim: '#B9C0C9', stripe: '#14161A' },
  f1a: { body: '#FFD500', hi: '#FFE866', lo: '#B89A00', cover: '#FFD500', wing: '#14161A', dark: '#14161A', acc: '#14161A', acc2: '#F0589B', halo: '#1E2026', num: '#14161A', helmet: '#FFD500', visor: '#0E1A2E', glass: '#0E1A2E', tyre: '#14161A', rim: '#B9C0C9', stripe: '#8CCBEF', pink: '#F0589B', blue: '#8CCBEF', chq1: '#14161A', chq2: '#F5F5F5' },
  wec: { body: '#D40000', hi: '#FF4B3A', lo: '#8C0000', cover: '#D40000', wing: '#14161A', dark: '#14161A', acc: '#FFD500', acc2: '#FFD500', halo: '#14161A', num: '#F2F2F2', helmet: '#F5F5F5', visor: '#0E1A2E', glass: '#0E1A2E', tyre: '#14161A', rim: '#B9C0C9', stripe: '#FFD500', white: '#F2F2F2' },
  fe:  { body: 'var(--fe-body,#F4F7FB)', hi: 'var(--fe-body-hi,#FFFFFF)', lo: 'var(--fe-body-lo,#C3CEDD)', cover: 'var(--fe-body,#F4F7FB)', wing: 'var(--fe-acc,#00B4FF)', dark: '#14161A', acc: 'var(--fe-acc,#00B4FF)', acc2: '#0B1F4A', halo: '#14161A', num: '#0B1F4A', helmet: '#F5F5F5', visor: '#0E1A2E', glass: '#0E1A2E', tyre: '#14161A', rim: '#B9C0C9', stripe: 'var(--fe-acc,#00B4FF)' }
};

/* ---------- open-wheel cars: one authored shape (the F1 car), warped to each car's proportions ---------- */
/* anchors of the F1 shape: rear tip 0, rear axle 1.0, front axle 4.40, front wing tip 5.54 */
const CFG = {
  f1:  { id: 'f1',  XA: 1.00, XB: 4.40, L: 5.54, hs: 1.00, ch: 1.00, rr: 0.360, fr: 0.352, num: '16', numC: 'num', simple: false },
  f2:  { id: 'f2',  XA: 0.98, XB: 4.30, L: 5.40, hs: 1.01, ch: 1.04, rr: 0.365, fr: 0.355, num: '7',  numC: 'num', simple: false },
  f3:  { id: 'f3',  XA: 0.90, XB: 3.96, L: 4.92, hs: 0.93, ch: 0.80, rr: 0.340, fr: 0.330, num: '11', numC: 'num', simple: true },
  f1a: { id: 'f1a', XA: 0.84, XB: 3.70, L: 4.62, hs: 0.90, ch: 0.74, rr: 0.330, fr: 0.320, num: '32', numC: 'num', simple: true },
  fe:  { id: 'fe',  XA: 1.04, XB: 4.30, L: 5.34, hs: 0.93, ch: 0.52, rr: 0.355, fr: 0.345, num: '23', numC: 'num', simple: false }
};

function open(cfg) {
  const A = [0, 1.0, 4.40, 5.54], B = [0, cfg.XA, cfg.XB, cfg.L];
  const wx = (x) => {
    for (let i = 0; i < 3; i++) if (x <= A[i + 1] || i === 2) return B[i] + ((x - A[i]) * (B[i + 1] - B[i])) / (A[i + 1] - A[i]);
    return x;
  };
  W = { x: wx, h: (h) => h * cfg.hs };
  const cv = (h) => (h > 0.5 ? 0.5 + (h - 0.5) * cfg.ch : h);     // engine cover height factor
  const fe = cfg.id === 'fe', f1a = cfg.id === 'f1a', f3 = cfg.id === 'f3', f2 = cfg.id === 'f2';
  const layers = [];
  // rear wing: pillar, planes, endplate
  layers.push({ c: 'wing', k: 'line', w: 0.05, d: smooth([[1.32, 0.50, 'c'], [1.00, 0.63], [0.66, 0.80, 'c']]) });
  layers.push({ c: 'wing', k: 'line', w: 0.028, d: smooth([[0.30, 0.43, 'c'], [0.62, 0.43, 'c']]), t: ['fine'] });
  layers.push({ c: 'wing', k: 'fl', d: smooth([[0.05, 0.84, 'c'], [0.70, 0.80, 'c'], [0.72, 0.84, 'c'], [0.08, 0.89, 'c']], true) });
  layers.push({ c: 'wing', k: 'fl', d: smooth([[0.00, 0.95, 'c'], [0.74, 0.90, 'c'], [0.76, 0.95, 'c'], [0.03, 1.00, 'c']], true) });
  layers.push({ c: fe ? 'acc' : (f3 || f1a ? 'dark' : 'wing'), k: 'fl', d: smooth([[0.02, 0.60, 'c'], [0.00, 0.99, 'c'], [0.78, 0.99, 'c'], [0.90, 0.72, 'c'], [0.80, 0.56, 'c']], true), t: ['plate'] });
  layers.push({ c: 'acc2', k: 'line', w: 0.014, d: smooth([[0.10, 0.93, 'c'], [0.70, 0.93, 'c']]), t: ['fine'] });
  // floor and diffuser
  layers.push({ c: 'dark', k: 'fl', d: smooth([[0.84, 0.36, 'c'], [1.42, 0.075, 'c'], [4.35, 0.075, 'c'], [4.35, 0.035, 'c'], [1.55, 0.035, 'c'], [0.92, 0.27, 'c']], true) });
  // engine cover, airbox and shark fin
  const cov = [[1.00, 0.44, 'c'], [1.04, 0.56, 'c'], [1.30, 0.68, 'c'], [1.33, 0.64, 'c'], [1.62, 0.79, 'c'], [1.65, 0.75, 'c'], [1.92, 0.89, 'c'], [2.20, 0.945], [2.42, 0.955], [2.53, 0.90], [2.58, 0.74, 'c'], [2.60, 0.42, 'c']];
  const covP = (cfg.id === 'f1' || f2) ? cov : cov.filter((p, i) => !(i === 3 || i === 5)).map((p) => [p[0], cv(p[1]), p[2]]);
  layers.push({ c: 'cover', k: 'fl', d: smooth(covP.map((p) => (f2 ? [p[0], p[1] + (p[1] > 0.8 ? 0.02 : 0), p[2]] : p)), true) });
  if (!f3 && !f1a && !fe) layers.push({ c: 'dark', k: 'fl', d: smooth([[2.43, 0.90], [2.53, 0.895], [2.55, 0.80], [2.47, 0.80]], true), t: ['fine'] });  // airbox mouth
  if (f3 || f1a) layers.push({ c: 'dark', k: 'fl', d: smooth([[2.30, cv(0.93) - 0.005], [2.50, cv(0.92)], [2.54, cv(0.78)], [2.36, cv(0.80)]], true), t: ['fine'] });
  layers.push({ helmet: { x: 2.98, h: 0.74 * (cfg.hs > 0.95 ? 1 : 0.97), r: cfg.id === 'f1a' ? 0.125 : 0.135 } });
  // body: nose, monocoque and sidepod
  layers.push({ c: 'body', k: 'fl', d: smooth([
    [1.06, 0.30, 'c'], [1.10, 0.43, 'c'], [1.8, 0.455], [2.4, 0.50], [2.78, 0.57], [3.05, 0.595], [3.46, 0.60, 'c'],
    [3.95, 0.52], [4.5, 0.355], [5.0, 0.26], [5.30, 0.225], [5.40, 0.19], [5.38, 0.15, 'c'],
    [4.9, 0.13], [4.3, 0.09, 'c'], [3.0, 0.06, 'c'], [1.4, 0.06, 'c'], [1.08, 0.18]], true) });
  layers.push({ c: 'hi', k: 'line', w: 0.03, d: smooth([[1.9, 0.47], [2.5, 0.515], [3.0, 0.575]]), t: ['hl'] });
  layers.push({ c: 'hi', k: 'line', w: 0.026, d: smooth([[3.7, 0.56], [4.3, 0.42], [4.9, 0.30]]), t: ['hl'] });
  // lower body
  if (!fe && !f1a) layers.push({ c: 'dark', k: 'fl', d: smooth([[1.2, 0.07, 'c'], [1.12, 0.17, 'c'], [2.0, 0.19], [3.0, 0.22], [3.9, 0.20, 'c'], [4.3, 0.11, 'c'], [4.3, 0.085, 'c'], [3.0, 0.07, 'c']], true), t: ['lower'] });
  if (f1a) layers.push({ c: 'dark', k: 'fl', d: smooth([[1.2, 0.07, 'c'], [1.14, 0.15, 'c'], [2.4, 0.17], [3.4, 0.18, 'c'], [3.9, 0.12, 'c'], [3.9, 0.085, 'c'], [3.0, 0.07, 'c']], true), t: ['lower'] });
  // sidepod inlet and vents
  layers.push({ c: 'dark', k: 'fl', d: smooth([[3.05, 0.31], [3.4, 0.35], [3.42, 0.28, 'c'], [3.06, 0.255, 'c']], true), t: ['fine'] });
  if (!cfg.simple) {
    layers.push({ c: 'dark', k: 'line', w: 0.012, d: poly([[1.7, 0.33], [2.45, 0.37]]), t: ['fine'] });
    layers.push({ c: 'dark', k: 'line', w: 0.012, d: poly([[1.72, 0.30], [2.40, 0.34]]), t: ['fine'] });
  }
  // livery details per car
  if (cfg.id === 'f1') layers.push({ c: 'cover', k: 'line', w: 0.02, d: smooth([[1.9, 0.43], [2.6, 0.47], [3.2, 0.52]]), t: ['deco', 'fine'] });
  if (f2) layers.push({ c: 'acc2', k: 'line', w: 0.022, d: smooth([[1.9, 0.40], [2.6, 0.44], [3.2, 0.49]]), t: ['deco', 'fine'] });
  if (f3) layers.push({ c: 'acc', k: 'line', w: 0.05, d: smooth([[1.55, 0.37], [2.3, 0.40], [3.0, 0.45]]), t: ['deco'] });
  if (f1a) {
    layers.push({ c: 'pink', k: 'line', w: 0.026, d: smooth([[1.5, 0.405], [2.2, 0.435], [3.0, 0.50]]), t: ['deco'] });
    layers.push({ c: 'blue', k: 'line', w: 0.026, d: smooth([[1.5, 0.365], [2.2, 0.395], [3.0, 0.46]]), t: ['deco'] });
    // peeling-free generic chequer band on the sidepod: two rows of squares
    const n = 9, x0 = 1.55, x1 = 2.65, ha = (x) => 0.265 + (x - 1.55) * 0.075, sq = 0.052;
    let a = '', b = '';
    for (let i = 0; i < n; i++) {
      const xa = x0 + ((x1 - x0) * i) / n, xb = x0 + ((x1 - x0) * (i + 1)) / n;
      for (let row = 0; row < 2; row++) {
        if ((i + row) % 2) continue;
        const bl = ha(xa) + row * sq, br = ha(xb) + row * sq;
        (row ? b : a);
        const q = poly([[xa, bl], [xb, br], [xb, br + sq], [xa, bl + sq]], true);
        if (row) b += q; else a += q;
      }
    }
    layers.push({ c: 'chq2', k: 'fill', d: poly([[x0, ha(x0)], [x1, ha(x1)], [x1, ha(x1) + 2 * sq], [x0, ha(x0) + 2 * sq]], true), t: ['deco', 'fine'] });
    layers.push({ c: 'chq1', k: 'fill', d: a + b, t: ['deco', 'fine'] });
  }
  if (fe) {
    layers.push({ c: 'acc', k: 'fl', d: smooth([[1.12, 0.31, 'c'], [2.4, 0.345], [3.4, 0.385, 'c'], [3.4, 0.355, 'c'], [2.4, 0.318], [1.12, 0.285, 'c']], true), t: ['deco'] });
    layers.push({ c: 'acc2', k: 'line', w: 0.02, d: smooth([[1.5, 0.265], [2.4, 0.29], [3.2, 0.325]]), t: ['deco', 'fine'] });
  }
  // halo
  layers.push({ c: 'halo', k: 'line', w: 0.03, d: smooth([[3.66, 0.57, 'c'], [3.45, 0.87], [3.12, 0.935], [2.80, 0.90], [2.58, 0.75, 'c']]) });
  layers.push({ c: 'halo', k: 'line', w: 0.026, d: smooth([[3.38, 0.88, 'c'], [3.35, 0.60, 'c']]), t: ['fine'] });
  // wheels
  layers.push({ wheel: { x: wx(1.0), r: cfg.rr, cov: fe } });
  layers.push({ wheel: { x: wx(4.40), r: cfg.fr, cov: fe } });
  // front wing
  if (!cfg.simple) layers.push({ c: 'wing', k: 'fl', d: smooth([[4.98, 0.19, 'c'], [5.20, 0.17, 'c'], [5.22, 0.115, 'c'], [4.98, 0.115, 'c']], true), t: ['fine'] });
  layers.push({ c: 'wing', k: 'fl', d: smooth([[4.86, 0.07, 'c'], [5.52, 0.07, 'c'], [5.52, 0.115, 'c'], [4.86, 0.12, 'c']], true) });
  layers.push({ c: 'wing', k: 'fl', d: smooth([[4.94, 0.16, 'c'], [5.45, 0.17, 'c'], [5.46, 0.205, 'c'], [4.96, 0.20, 'c']], true), t: ['fine'] });
  layers.push({ c: fe ? 'acc' : (f3 || f1a ? 'dark' : 'wing'), k: 'fl', d: smooth([[4.80, 0.055, 'c'], [5.54, 0.055, 'c'], [5.50, 0.27, 'c'], [5.28, 0.30, 'c'], [4.84, 0.24, 'c']], true), t: ['plate'] });
  layers.push({ c: 'acc2', k: 'line', w: 0.012, d: poly([[4.92, 0.095], [5.40, 0.105]]), t: ['fine'] });
  const nums = [{ n: cfg.num, x: wx(1.78), h: 0.55 * cfg.hs - (f1a ? 0.06 : 0), hm: f1a ? 0.15 : 0.19, c: cfg.numC }];
  const out = { id: cfg.id, L: cfg.L, layers, nums, axles: [wx(1.0), wx(4.40)], rr: cfg.rr, fr: cfg.fr, hmax: 1.0 * cfg.hs };
  W = { x: (x) => x, h: (h) => h };
  return out;
}

/* ---------- the Ferrari 499P: a closed-cockpit hypercar, wheels in arches, tall rear fin ---------- */
function wec(num, crown) {
  const L = 5.19, XA = 1.12, XB = 4.18;
  const layers = [];
  // rear fin and wing (body colour fin with a black plane on top), drawn behind the body
  layers.push({ c: 'body', k: 'fl', d: smooth([[0.00, 0.58, 'c'], [0.00, 0.99, 'c'], [1.02, 1.00, 'c'], [1.22, 0.86, 'c'], [1.32, 0.70, 'c']], true), t: ['plate'] });
  layers.push({ c: 'wing', k: 'line', w: 0.04, d: poly([[0.01, 0.985], [1.02, 0.995]]) });
  layers.push({ c: 'wing', k: 'line', w: 0.028, d: poly([[0.20, 0.80], [0.86, 0.90]]), t: ['fine'] });
  // body
  layers.push({ c: 'body', k: 'fl', d: smooth([
    [0.02, 0.40, 'c'], [0.00, 0.60, 'c'], [0.40, 0.67], [0.9, 0.76], [1.35, 0.82], [1.85, 0.86], [2.28, 0.98], [2.66, 1.07], [2.95, 1.105], [3.30, 1.05],
    [3.70, 0.88], [3.98, 0.80, 'c'], [4.30, 0.785], [4.7, 0.665], [5.05, 0.48], [5.17, 0.30, 'c'],
    [5.19, 0.14, 'c'], [4.90, 0.09], [4.4, 0.075, 'c'], [1.0, 0.075, 'c'], [0.55, 0.15], [0.25, 0.28]], true) });
  // dark sill and diffuser
  layers.push({ c: 'dark', k: 'fl', d: smooth([[4.9, 0.09, 'c'], [5.19, 0.14, 'c'], [5.19, 0.19, 'c'], [4.9, 0.14, 'c']], true), t: ['fine'] });
  layers.push({ c: 'dark', k: 'fl', d: smooth([[0.30, 0.25, 'c'], [0.58, 0.14, 'c'], [1.0, 0.075, 'c'], [1.0, 0.115, 'c'], [0.55, 0.20, 'c']], true), t: ['fine'] });
  layers.push({ c: 'dark', k: 'line', w: 0.02, d: poly([[1.7, 0.135], [3.5, 0.135]]), t: ['fine'] });
  // wheel arches and wheels
  layers.push({ arch: { x: XA, r: 0.37 + 0.022 } });
  layers.push({ wheel: { x: XA, r: 0.37 } });
  layers.push({ arch: { x: XB, r: 0.35 + 0.025 } });
  layers.push({ wheel: { x: XB, r: 0.35 } });
  // greenhouse
  layers.push({ c: 'glass', k: 'fl', d: smooth([[2.34, 0.885, 'c'], [2.72, 1.035], [3.06, 1.045], [3.38, 0.985], [3.78, 0.845, 'c'], [3.62, 0.815, 'c'], [2.42, 0.80, 'c']], true) });
  layers.push({ c: 'hi', k: 'line', w: 0.026, d: smooth([[2.62, 0.95], [2.94, 1.02], [3.20, 0.99]]), t: ['hl'] });
  layers.push({ c: 'hi', k: 'line', w: 0.03, d: smooth([[1.6, 0.76], [2.3, 0.92]]), t: ['hl'] });
  layers.push({ c: 'dark', k: 'line', w: 0.014, d: poly([[3.06, 1.045], [3.0, 0.815]]), t: ['fine'] });          // door post
  layers.push({ c: 'dark', k: 'fl', d: smooth([[3.56, 0.90, 'c'], [3.70, 0.93, 'c'], [3.74, 0.88, 'c'], [3.60, 0.865, 'c']], true), t: ['fine'] });   // mirror
  // double stripe round the cabin and the arrow pointing at the wing
  layers.push({ c: 'acc', k: 'line', w: 0.02, d: poly([[1.9, 0.775], [3.9, 0.775]]), t: ['deco'] });
  layers.push({ c: 'acc', k: 'line', w: 0.02, d: poly([[1.9, 0.735], [3.9, 0.735]]), t: ['deco'] });
  layers.push({ c: 'acc', k: 'fill', d: poly([[3.0, 0.545], [2.0, 0.545], [2.0, 0.60], [1.50, 0.50], [2.0, 0.40], [2.0, 0.455], [3.0, 0.455]], true), t: ['deco'] });
  // nose light slit and front splitter
  layers.push({ c: 'acc', k: 'line', w: 0.016, d: smooth([[4.72, 0.50], [4.95, 0.47], [5.1, 0.40]]), t: ['deco', 'fine'] });
  layers.push({ c: 'dark', k: 'fl', d: smooth([[4.86, 0.075, 'c'], [5.22, 0.085, 'c'], [5.22, 0.125, 'c'], [4.86, 0.115, 'c']], true), t: ['fine'] });
  // door roundel for the number
  layers.push({ c: 'white', k: 'fl', d: circlePath(3.46, 0.34, 0.15), t: ['deco', 'roundel'] });
  if (crown) layers.push({ c: 'acc', k: 'fill', d: poly([[3.34, 0.555], [3.34, 0.60], [3.40, 0.575], [3.46, 0.615], [3.52, 0.575], [3.58, 0.60], [3.58, 0.555]], true), t: ['deco', 'fine'] });
  const nums = [{ n: num, x: 3.46 - 0.095, h: 0.265, hm: 0.15, c: 'dark' }];
  return { id: 'wec' + num, L, layers, nums, axles: [XA, XB], rr: 0.37, fr: 0.35, hmax: 1.105, closed: true };
}
function circlePath(x, h, r) {
  const cx = px(x), cy = py(h), rr = r * S;
  return 'M' + r1(cx - rr) + ',' + r1(cy) + 'a' + r1(rr) + ',' + r1(rr) + ' 0 1,0 ' + r1(2 * rr) + ',0a' + r1(rr) + ',' + r1(rr) + ' 0 1,0 ' + r1(-2 * rr) + ',0Z';
}

/* the seven drawings the app needs (the WEC entry shows two cars) */
function all() {
  return {
    f1: open(CFG.f1), f2: open(CFG.f2), f3: open(CFG.f3), f1a: open(CFG.f1a), fe: open(CFG.fe),
    wec50: wec('50', false), wec51: wec('51', true)
  };
}
const PALKEY = { wec50: 'wec', wec51: 'wec' };

module.exports = { S, G, H, M, CW, px, py, smooth, poly, digits, circlePath, PAL, PALKEY, CFG, all, DIG };
