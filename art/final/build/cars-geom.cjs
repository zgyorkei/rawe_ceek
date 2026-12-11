/* RW.ART.FINAL car geometry: the final side profiles ("classic profile"), authored in metres
   (x from the rear tip, h above the ground, nose to the right) and turned into SVG path data.
   Started from RW.CARS.DESIGN's geom.cjs and redrawn with true-to-life proportions and more detail
   (the user's RW.CARS.DESIGN answers: "More detail; Cars look too cartoon-like", "Formula 1: should look more
   like the Ferrari; F1 Academy: not enough like the #32 car").
   Colours, shapes and numbers only: no logo, no wordmark, no sponsor mark.
   layer: { c: palette role, k: 'fl' (fill and outline) | 'fill' | 'line', d, w: line width in m, t: tags, clip: clip id }
   tags: 'fine' (dropped in the small drawing), 'hl' (light streak), 'num'
   special layers: { wheel }, { helmet }, { arch }, { clipDef: { id, d } } */
'use strict';

const S = 120;   // px per metre
let G = 140;     // ground line in px (set per car)
let MX = 10;     // left margin in px
let W = { x: (x) => x, h: (h) => h };

const r1 = (n) => Math.round(n * 10) / 10;
const px = (x) => r1(MX + W.x(x) * S);
const py = (h) => r1(G - W.h(h) * S);
const pxr = (x) => r1(MX + x * S);      // raw, no warp
const pyr = (h) => r1(G - h * S);

function smooth(pts, closed) {
  const P = pts.map((p) => ({ x: MX + W.x(p[0]) * S, y: G - W.h(p[1]) * S, c: p[2] === 'c' }));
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
function poly(pts, closed) {
  return 'M' + pts.map((p) => r1(MX + W.x(p[0]) * S) + ',' + r1(G - W.h(p[1]) * S)).join('L') + (closed ? 'Z' : '');
}
function ellipse(x, h, rx, rh) {
  const cx = px(x), cy = py(h), a = r1(rx * S), b = r1(W.h(rh) * S);
  return 'M' + r1(cx - a) + ',' + cy + 'a' + a + ',' + b + ' 0 1,0 ' + r1(2 * a) + ',0a' + a + ',' + b + ' 0 1,0 ' + r1(-2 * a) + ',0Z';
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
/* number: left edge x (m, already warped), bottom h (m), height hm (m); skew in degrees leans the digits forward */
function digits(text, xw, h, hm, skew) {
  const k = (hm * S) / 60, adv = 46;
  const parts = [];
  [...String(text)].forEach((ch, i) => {
    parts.push({ d: DIG[ch], tr: 'translate(' + r1(MX + xw * S + i * adv * k) + ' ' + r1(G - (h + hm) * S) + ')' + (skew ? ' skewX(' + skew + ')' : '') + ' scale(' + k.toFixed(4) + ')' });
  });
  return { parts, k };
}

/* ---------- palettes: roles to colours ---------- */
const HELMET_LECLERC = { top: '#CE1126', low: '#F5F5F5', line: '#89CFF0', visor: '#14161A' };
const PAL = {
  f1:  { body: '#D40000', bodyHi: '#FF4436', bodyLo: '#850000', cover: '#F2F2F2', wing: '#16181C', wingHi: '#3B414B', dark: '#16181C', halo: '#1D2026', num: '#F2F2F2', numPlate: '#F2F2F2', acc: '#F2F2F2', light: '#FF2B2B', disc: '#202329', band: '#FFD200', helmet: HELMET_LECLERC },
  f2:  { body: '#1C5FD8', bodyHi: '#5E95FF', bodyLo: '#0E3889', cover: '#F2F5FA', wing: '#0B1F4A', wingHi: '#2B4475', dark: '#0B1428', halo: '#161B26', num: '#F2F5FA', numPlate: '#F2F5FA', acc: '#8CB4FF', light: '#FF2B2B', disc: '#1B1E24', band: '#F2F2F2', helmet: { top: '#F5F5F5', low: '#1C5FD8', line: '#0B1F4A', visor: '#14161A' } },
  f3:  { body: '#FF7A00', bodyHi: '#FFAE4D', bodyLo: '#AD4C00', cover: '#F7F3EC', wing: '#16181C', wingHi: '#3B414B', dark: '#16181C', halo: '#1D2026', num: '#16181C', numPlate: '#F7F3EC', acc: '#16181C', light: '#FF2B2B', disc: '#1B1E24', band: '#E8E8E8', helmet: { top: '#FF7A00', low: '#F5F5F5', line: '#16181C', visor: '#14161A' } },
  f1a: { body: '#FFD500', bodyHi: '#FFEA70', bodyLo: '#B08F00', cover: '#FFD500', wing: '#16181C', wingHi: '#3B414B', dark: '#16181C', halo: '#16181C', num: '#16181C', numPlate: '#F5F5F5', acc: '#16181C', pink: '#F0589B', blue: '#8CCBEF', chq1: '#16181C', chq2: '#F5F5F5', light: '#FF2B2B', disc: '#1B1E24', band: '#FFD200', helmet: { top: '#F0589B', low: '#16181C', line: '#8CCBEF', visor: '#14161A' } },
  fe:  { body: '#F4F7FB', bodyHi: '#FFFFFF', bodyLo: '#BCC8D8', cover: '#F4F7FB', wing: '#14161A', wingHi: '#3B414B', dark: '#14171D', halo: '#14171D', num: '#0B1F4A', numPlate: '#00B4FF', acc: '#00B4FF', acc2: '#0B1F4A', light: '#00B4FF', disc: '#2A2F38', band: '#00B4FF', helmet: { top: '#F5F5F5', low: '#00B4FF', line: '#0B1F4A', visor: '#14161A' } },
  wec: { body: '#D40000', bodyHi: '#FF4436', bodyLo: '#850000', cover: '#D40000', wing: '#16181C', wingHi: '#3B414B', dark: '#16181C', halo: '#16181C', num: '#16181C', numPlate: '#F2F2F2', acc: '#FFD500', light: '#F2F6FF', glass: '#0E1A2E', disc: '#1C1F25', band: null, white: '#F2F2F2', helmet: HELMET_LECLERC }
};

/* ---------- F1 Academy and Formula E: one authored shape, warped to each car's proportions ----------
   (RW.ART.FINAL.FIX1: Formula 1, 2 and 3 no longer use it; each has its own shape in single-seaters.json, see single()) */
/* base anchors: rear tip 0, rear axle 0.85, front axle 4.25, front wing tip 5.43 (wheelbase 3.40 m) */
const CFG = {
  f1a: { id: 'f1a', XA: 0.70, XB: 3.45, L: 4.30, hs: 0.95, rr: 0.295, fr: 0.280, rim: 0.50,  cover: false, num: '32', fin: 'none', wing: 'f4', airbox: 'f4', spokes: 5 },
  fe:  { id: 'fe',  XA: 0.98, XB: 4.08, L: 5.12, hs: 0.90, rr: 0.350, fr: 0.345, rim: 0.66,  cover: true,  num: '23', fin: 'none', wing: 'fe', airbox: 'none' }
};

function hmaxOf(id) { return id.startsWith('wec') ? 1.08 : 0.995 * CFG[id].hs; }
function setFrame(hmax) { G = Math.ceil((hmax + 0.07) * S); MX = 12; }

/* geometry is turned into pixels while the car is built (the frame and the warp change from car to car) */
function resolve(o) {
  if (o.num) o.num.parts = digits(o.num.n, o.num.x, o.num.h, o.num.hm, o.num.skew).parts;
  if (o.wheel) Object.assign(o.wheel, { cx: pxr(o.wheel.x), cy: pyr(o.wheel.r), R: r1(o.wheel.r * S) });
  if (o.arch) Object.assign(o.arch, { cx: pxr(o.arch.x), cy: pyr(o.arch.wr || 0.355), R: r1(o.arch.r * S) });
  if (o.helmet) Object.assign(o.helmet, { cx: px(o.helmet.x), cy: py(o.helmet.h), R: r1(o.helmet.r * S) });
  return o;
}

function open(cfg) {
  setFrame(hmaxOf(cfg.id));
  const A = [0, 0.85, 4.25, 5.43], B = [0, cfg.XA, cfg.XB, cfg.L];
  const wx = (x) => {
    for (let i = 0; i < 3; i++) if (x <= A[i + 1] || i === 2) return B[i] + ((x - A[i]) * (B[i + 1] - B[i])) / (A[i + 1] - A[i]);
    return x;
  };
  W = { x: wx, h: (h) => h * cfg.hs };
  const id = cfg.id, f1 = id === 'f1', f2 = id === 'f2', f3 = id === 'f3', f1a = id === 'f1a', fe = id === 'fe';
  const L = [];
  const add = (o) => L.push(resolve(o));

  /* rear wing endplate and the wing elements seen on it */
  if (fe) {
    add({ c: 'wing', k: 'fl', d: smooth([[0.06, 0.40, 'c'], [0.02, 0.62, 'c'], [0.10, 0.70], [0.62, 0.70, 'c'], [0.70, 0.64, 'c'], [0.66, 0.46], [0.45, 0.40, 'c']], true) });
    add({ c: 'acc', k: 'fl', d: smooth([[0.06, 0.63, 'c'], [0.10, 0.70, 'c'], [0.62, 0.70, 'c'], [0.66, 0.66, 'c']], true), t: ['fine'] });
    add({ c: 'wingHi', k: 'fill', d: smooth([[0.12, 0.59, 'c'], [0.36, 0.605], [0.58, 0.59, 'c'], [0.58, 0.57, 'c'], [0.36, 0.572], [0.14, 0.574, 'c']], true), t: ['fine'] });
  } else if (f1a) {
    add({ c: 'wing', k: 'fl', d: smooth([[0.04, 0.55, 'c'], [0.02, 0.96, 'c'], [0.66, 0.985, 'c'], [0.70, 0.93, 'c'], [0.66, 0.56, 'c'], [0.50, 0.53, 'c']], true) });
    add({ c: 'wingHi', k: 'fill', d: smooth([[0.08, 0.84, 'c'], [0.34, 0.86], [0.62, 0.845, 'c'], [0.62, 0.815, 'c'], [0.34, 0.82], [0.09, 0.825, 'c']], true), t: ['fine'] });
    add({ c: 'pink', k: 'line', w: 0.018, d: poly([[0.05, 0.93], [0.64, 0.945]]), t: ['fine'] });
    add({ c: 'blue', k: 'line', w: 0.018, d: poly([[0.05, 0.90], [0.64, 0.915]]), t: ['fine'] });
  } else {
    /* swan neck pylon, then the endplate (slim, rounded trailing edge) with the two elements seen on it */
    add({ c: 'dark', k: 'line', w: 0.035, d: smooth([[0.74, 0.44], [0.62, 0.56], [0.46, 0.70]]), t: ['fine'] });
    add({ c: 'wing', k: 'fl', d: smooth([[0.05, 0.58, 'c'], [0.00, 0.80], [0.02, 0.95, 'c'], [0.08, 0.99], [0.64, 0.99, 'c'], [0.73, 0.95, 'c'], [0.72, 0.86, 'c'], [0.50, 0.80], [0.32, 0.70], [0.22, 0.58, 'c']], true) });
    add({ c: 'wingHi', k: 'fill', d: smooth([[0.07, 0.84, 'c'], [0.32, 0.862], [0.66, 0.85, 'c'], [0.66, 0.822, 'c'], [0.32, 0.826], [0.09, 0.826, 'c']], true), t: ['fine'] });
    add({ c: 'wingHi', k: 'fill', d: smooth([[0.06, 0.945, 'c'], [0.26, 0.962], [0.48, 0.95, 'c'], [0.48, 0.926, 'c'], [0.26, 0.93], [0.07, 0.932, 'c']], true), t: ['fine'] });
    if (f2) add({ c: 'acc', k: 'line', w: 0.016, d: poly([[0.06, 0.976], [0.68, 0.974]]), t: ['fine'] });
    if (f1) add({ c: 'body', k: 'line', w: 0.016, d: poly([[0.07, 0.977], [0.66, 0.975]]), t: ['fine'] });
  }
  /* endplate number (white on black), the race number rule's second place */
  if (!fe) add({ num: { n: cfg.num, x: wx(f1a ? 0.16 : 0.045), h: (f1a ? 0.64 : 0.655) * cfg.hs, hm: f1a ? 0.105 : 0.095, c: 'numPlate' }, t: ['fine'] });

  /* crash structure, rain light, diffuser, floor */
  add({ c: 'dark', k: 'fl', d: smooth([[0.30, 0.30, 'c'], [0.30, 0.41, 'c'], [0.78, 0.45, 'c'], [0.84, 0.30, 'c']], true) });
  add({ c: 'light', k: 'fill', d: poly([[0.315, 0.335], [0.37, 0.335], [0.37, 0.385], [0.315, 0.385]], true), t: ['fine'] });
  add({ c: 'dark', k: 'fl', d: smooth([[0.40, 0.31, 'c'], [0.55, 0.17], [0.80, 0.065], [1.10, 0.04, 'c'], [1.10, 0.10, 'c'], [0.72, 0.21], [0.52, 0.32, 'c']], true) });
  add({ c: 'dark', k: 'fl', d: smooth([[1.0, 0.035, 'c'], [3.98, 0.035, 'c'], [4.0, 0.088, 'c'], [1.0, 0.098, 'c']], true) });

  /* rear suspension (behind the sidepod and the wheel) */
  add({ c: 'dark', k: 'line', w: 0.02, d: poly([[1.48, 0.47], [0.85, 0.47]]), t: ['fine'] });
  add({ c: 'dark', k: 'line', w: 0.02, d: poly([[1.52, 0.20], [0.85, 0.22]]), t: ['fine'] });
  add({ c: 'dark', k: 'line', w: 0.016, d: poly([[1.42, 0.42], [0.88, 0.25]]), t: ['fine'] });

  /* engine cover with the airbox above the driver */
  const lowCover = fe;   // Formula E: no airbox, a low roll hoop
  const cover = lowCover
    ? [[0.72, 0.30, 'c'], [0.70, 0.40, 'c'], [1.2, 0.45], [1.8, 0.53], [2.25, 0.63], [2.45, 0.74], [2.54, 0.80, 'c'], [2.62, 0.79, 'c'], [2.66, 0.72], [2.62, 0.60, 'c'], [2.0, 0.42, 'c'], [1.0, 0.28, 'c']]
    : [[0.72, 0.30, 'c'], [0.70, 0.43, 'c'], [1.1, 0.50], [1.5, 0.565], [1.85, 0.645], [2.12, 0.74], [2.32, 0.86], [2.44, 0.935], [2.52, 0.955, 'c'], [2.62, 0.945, 'c'], [2.66, 0.86], [2.68, 0.74, 'c'], [2.60, 0.60, 'c'], [2.0, 0.42, 'c'], [1.0, 0.28, 'c']];
  const coverD = smooth(cover, true);
  add({ clipDef: { id: 'cov', d: coverD } });
  add({ c: 'body', k: 'fl', d: coverD });
  /* livery on the cover */
  if (f1) add({ c: 'cover', k: 'fill', clip: 'cov', d: poly([[0.5, 0.42], [1.5, 0.52], [2.1, 0.66], [2.4, 0.77], [2.75, 0.80], [2.75, 1.2], [0.5, 1.2]], true) });
  if (f2) add({ c: 'cover', k: 'fill', clip: 'cov', d: poly([[0.5, 0.44], [1.5, 0.54], [2.1, 0.68], [2.4, 0.80], [2.75, 0.84], [2.75, 1.2], [0.5, 1.2]], true) });
  if (f3) add({ c: 'cover', k: 'fill', clip: 'cov', d: poly([[0.5, 0.41], [1.4, 0.50], [2.1, 0.63], [2.4, 0.72], [2.75, 0.76], [2.75, 1.2], [0.5, 1.2]], true) });
  if (f3) add({ c: 'acc', k: 'fill', clip: 'cov', d: poly([[0.5, 0.385], [1.4, 0.475], [2.1, 0.605], [2.4, 0.695], [2.75, 0.735], [2.75, 0.76], [2.4, 0.72], [2.1, 0.63], [1.4, 0.50], [0.5, 0.41]], true), t: ['fine'] });
  if (f1a) add({ c: 'dark', k: 'fill', clip: 'cov', d: poly([[0.5, 0.0], [2.8, 0.0], [2.8, 0.50], [1.6, 0.42], [0.5, 0.36]], true) });
  if (fe) add({ c: 'acc', k: 'fill', clip: 'cov', d: poly([[0.5, 0.43], [1.5, 0.52], [2.3, 0.66], [2.8, 0.72], [2.8, 0.76], [2.3, 0.70], [1.5, 0.56], [0.5, 0.47]], true) });
  /* shark fin */
  if (cfg.fin === 'serrated') {
    add({ c: 'cover', k: 'fl', d: poly([[0.98, 0.47], [1.00, 0.585], [1.06, 0.60], [1.10, 0.585], [1.16, 0.615], [1.20, 0.60], [1.26, 0.63], [1.30, 0.615], [1.36, 0.645], [1.7, 0.705], [2.06, 0.80], [2.30, 0.895], [2.34, 0.85], [1.9, 0.62], [1.4, 0.52], [1.05, 0.46]], true) });
  } else if (cfg.fin === 'plain' || cfg.fin === 'small') {
    const up = cfg.fin === 'plain' ? 0.06 : 0.035;
    add({ c: 'cover', k: 'fl', d: smooth([[1.08, 0.49, 'c'], [1.10, 0.56 + up * 0.5, 'c'], [1.7, 0.67 + up * 0.4], [2.30, 0.89, 'c'], [2.32, 0.84, 'c'], [1.8, 0.60], [1.15, 0.48, 'c']], true) });
  }
  /* airbox mouth (faces forward, seen as a slit) */
  if (cfg.airbox === 'f1') add({ c: 'dark', k: 'fill', d: smooth([[2.56, 0.935, 'c'], [2.63, 0.93], [2.65, 0.86], [2.59, 0.85, 'c']], true), t: ['fine'] });
  if (cfg.airbox === 'big' || cfg.airbox === 'f4') add({ c: 'dark', k: 'fl', d: smooth([[2.50, 0.95, 'c'], [2.62, 0.945], [2.665, 0.83], [2.56, 0.82, 'c']], true), t: ['fine'] });
  /* light streak on the cover */
  add({ c: 'bodyHi', k: 'line', w: 0.026, d: lowCover ? smooth([[1.2, 0.46], [1.8, 0.535], [2.3, 0.65]]) : smooth([[1.15, 0.51], [1.75, 0.66], [2.25, 0.83]]), t: ['hl'] });

  /* headrest, helmet, cockpit */
  add({ c: 'dark', k: 'fl', d: smooth([[2.58, 0.70, 'c'], [2.60, 0.785, 'c'], [2.75, 0.80, 'c'], [2.78, 0.70, 'c']], true) });
  add({ helmet: { x: 2.885, h: 0.80, r: f1a ? 0.125 : 0.13 } });

  /* chassis and nose */
  const nose = f1a
    ? [[2.55, 0.62, 'c'], [2.62, 0.715, 'c'], [3.00, 0.715], [3.30, 0.712, 'c'], [3.50, 0.67], [3.95, 0.58], [4.45, 0.43], [4.95, 0.30], [5.22, 0.25, 'c'], [5.26, 0.20, 'c'], [5.05, 0.17], [4.6, 0.19], [4.1, 0.22], [3.75, 0.20, 'c'], [3.65, 0.10, 'c'], [2.55, 0.10, 'c']]
    : [[2.55, 0.62, 'c'], [2.62, 0.705, 'c'], [3.00, 0.705], [3.32, 0.705, 'c'], [3.48, 0.68], [3.85, 0.62], [4.30, 0.50], [4.75, 0.37], [5.05, 0.285], [5.20, 0.245, 'c'], [5.22, 0.19, 'c'], [5.05, 0.18], [4.6, 0.20], [4.1, 0.24], [3.75, 0.20, 'c'], [3.65, 0.10, 'c'], [2.55, 0.10, 'c']];
  const noseD = smooth(nose, true);
  add({ clipDef: { id: 'nose', d: noseD } });
  add({ c: 'body', k: 'fl', d: noseD });
  if (f1) add({ c: 'dark', k: 'fill', clip: 'nose', d: poly([[2.5, 0], [5.5, 0], [5.5, 0.205], [4.5, 0.245], [3.6, 0.30], [2.5, 0.32]], true) });
  if (f1a) add({ c: 'dark', k: 'fill', clip: 'nose', d: poly([[2.5, 0], [5.5, 0], [5.5, 0.23], [4.5, 0.30], [3.6, 0.40], [2.5, 0.44]], true) });
  if (fe) add({ c: 'acc', k: 'fill', clip: 'nose', d: poly([[3.4, 0.0], [5.5, 0.0], [5.5, 0.215], [4.6, 0.25], [3.4, 0.30]], true) });
  if (f2) add({ c: 'acc', k: 'line', w: 0.018, clip: 'nose', d: smooth([[3.5, 0.60], [4.2, 0.47], [4.9, 0.30]]), t: ['fine'] });
  add({ c: 'bodyHi', k: 'line', w: 0.024, d: smooth([[3.62, 0.655], [4.25, 0.51], [4.85, 0.335]]), t: ['hl'] });
  /* nose number */
  add({ num: { n: cfg.num, x: wx(4.64), h: 0.235 * cfg.hs, hm: 0.085, c: 'num', skew: -8 }, t: ['fine'] });

  /* halo and mirror */
  add({ c: 'halo', k: 'line', w: 0.036, d: smooth([[2.70, 0.705, 'c'], [2.79, 0.845], [2.98, 0.925], [3.20, 0.918], [3.37, 0.845], [3.47, 0.69, 'c']]) });
  add({ c: 'wingHi', k: 'line', w: 0.012, d: smooth([[2.86, 0.892], [3.02, 0.928], [3.20, 0.922]]), t: ['fine'] });
  add({ c: 'dark', k: 'line', w: 0.014, d: poly([[3.30, 0.705], [3.33, 0.745]]), t: ['fine'] });
  add({ c: fe ? 'acc' : 'body', k: 'fl', d: smooth([[3.24, 0.765, 'c'], [3.30, 0.785], [3.40, 0.78, 'c'], [3.41, 0.745, 'c'], [3.27, 0.742, 'c']], true), t: ['fine'] });

  /* sidepod with its inlet and the undercut */
  const pod = f1a
    ? [[1.50, 0.36, 'c'], [1.95, 0.46], [2.55, 0.55], [2.98, 0.575], [3.18, 0.57, 'c'], [3.22, 0.50, 'c'], [3.20, 0.38, 'c'], [3.00, 0.24], [2.6, 0.12, 'c'], [1.6, 0.11, 'c'], [1.45, 0.22]]
    : [[1.45, 0.33, 'c'], [1.9, 0.42], [2.5, 0.52], [2.95, 0.565], [3.20, 0.57, 'c'], [3.25, 0.52, 'c'], [3.22, 0.44, 'c'], [3.05, 0.30], [2.85, 0.18], [2.4, 0.11, 'c'], [1.55, 0.11, 'c'], [1.42, 0.22]];
  const podD = smooth(pod, true);
  add({ clipDef: { id: 'pod', d: podD } });
  add({ c: 'body', k: 'fl', d: podD });
  if (f1) add({ c: 'dark', k: 'fill', clip: 'pod', d: poly([[1.3, 0.0], [3.4, 0.0], [3.4, 0.31], [2.4, 0.25], [1.3, 0.21]], true) });
  if (f2) add({ c: 'cover', k: 'fill', clip: 'pod', d: poly([[1.3, 0.0], [3.4, 0.0], [3.4, 0.26], [2.4, 0.22], [1.3, 0.19]], true) });
  if (f2) add({ c: 'acc', k: 'line', w: 0.022, clip: 'pod', d: smooth([[1.5, 0.30], [2.4, 0.37], [3.3, 0.45]]), t: ['fine'] });
  if (f3) add({ c: 'acc', k: 'fill', clip: 'pod', d: poly([[1.3, 0.0], [3.4, 0.0], [3.4, 0.27], [2.4, 0.22], [1.3, 0.19]], true) });
  if (f3) add({ c: 'cover', k: 'line', w: 0.03, clip: 'pod', d: smooth([[1.5, 0.33], [2.4, 0.40], [3.3, 0.47]]) });
  if (f1a) {
    add({ c: 'dark', k: 'fill', clip: 'pod', d: poly([[1.3, 0.0], [3.4, 0.0], [3.4, 0.25], [2.4, 0.22], [1.3, 0.20]], true) });
    add({ c: 'pink', k: 'line', w: 0.026, clip: 'pod', d: smooth([[1.4, 0.43], [2.3, 0.50], [3.3, 0.545]]) });
    add({ c: 'blue', k: 'line', w: 0.026, clip: 'pod', d: smooth([[1.4, 0.395], [2.3, 0.465], [3.3, 0.51]]) });
    /* a plain, generic chequer band (two rows of squares), not the team's peeling-flag artwork */
    const x0 = 1.72, x1 = 2.86, n = 10, sq = 0.05, base = (x) => 0.255 + (x - x0) * 0.035;
    let a = '';
    for (let i = 0; i < n; i++) {
      const xa = x0 + ((x1 - x0) * i) / n, xb = x0 + ((x1 - x0) * (i + 1)) / n;
      for (let row = 0; row < 2; row++) {
        if ((i + row) % 2) continue;
        const bl = base(xa) + row * sq, br = base(xb) + row * sq;
        a += poly([[xa, bl], [xb, br], [xb, br + sq], [xa, bl + sq]], true);
      }
    }
    add({ c: 'chq2', k: 'fill', clip: 'pod', d: poly([[x0, base(x0)], [x1, base(x1)], [x1, base(x1) + 2 * sq], [x0, base(x0) + 2 * sq]], true), t: ['fine'] });
    add({ c: 'chq1', k: 'fill', clip: 'pod', d: a, t: ['fine'] });
    add({ c: 'dark', k: 'fill', clip: 'nose', d: poly([[3.25, 0.40], [3.75, 0.36], [3.75, 0.39], [3.25, 0.43]], true), t: ['fine'] });
  }
  if (fe) {
    add({ c: 'acc', k: 'fill', clip: 'pod', d: poly([[1.3, 0.0], [3.4, 0.0], [3.4, 0.25], [2.4, 0.20], [1.3, 0.17]], true) });
    add({ c: 'acc2', k: 'line', w: 0.02, clip: 'pod', d: smooth([[1.5, 0.30], [2.4, 0.36], [3.3, 0.43]]), t: ['fine'] });
  }
  /* inlet mouth and undercut shade */
  add({ c: 'dark', k: 'fl', d: f1a
    ? smooth([[3.10, 0.555, 'c'], [3.19, 0.56, 'c'], [3.215, 0.50, 'c'], [3.19, 0.42, 'c'], [3.10, 0.44, 'c']], true)
    : smooth([[3.12, 0.555, 'c'], [3.22, 0.56, 'c'], [3.24, 0.52, 'c'], [3.215, 0.455, 'c'], [3.12, 0.47, 'c']], true), t: ['fine'] });
  add({ c: 'shade', k: 'fill', d: smooth([[3.21, 0.44, 'c'], [3.05, 0.30], [2.86, 0.19, 'c'], [3.30, 0.20, 'c'], [3.36, 0.40, 'c']], true), t: ['fine'] });
  add({ c: 'bodyHi', k: 'line', w: 0.026, d: smooth([[1.95, 0.43], [2.55, 0.525], [3.05, 0.56]]), t: ['hl'] });

  /* front suspension (wishbones, track rod, pushrod) */
  add({ c: 'dark', k: 'line', w: 0.02, d: poly([[3.82, 0.53], [4.25, 0.45]]) });
  add({ c: 'dark', k: 'line', w: 0.02, d: poly([[3.76, 0.24], [4.25, 0.27]]) });
  add({ c: 'dark', k: 'line', w: 0.016, d: poly([[3.80, 0.37], [4.25, 0.36]]), t: ['fine'] });
  add({ c: 'dark', k: 'line', w: 0.016, d: poly([[3.92, 0.55], [4.22, 0.26]]), t: ['fine'] });

  /* Formula E: pods round the wheels */
  if (fe) {
    add({ c: 'body', k: 'fl', d: smooth([[4.52, 0.12, 'c'], [4.56, 0.36, 'c'], [4.72, 0.42], [5.05, 0.33, 'c'], [5.10, 0.14, 'c'], [4.9, 0.10]], true) });
    add({ c: 'acc', k: 'line', w: 0.02, d: smooth([[4.60, 0.33], [4.80, 0.37], [5.02, 0.30]]), t: ['fine'] });
  }

  /* wheels */
  add({ wheel: { x: wx(0.85), r: cfg.rr, rim: cfg.rim, cover: cfg.cover, spokes: cfg.spokes || 0 } });
  add({ wheel: { x: wx(4.25), r: cfg.fr, rim: cfg.rim, cover: cfg.cover, spokes: cfg.spokes || 0 } });

  /* front wing: stacked elements and the endplate */
  if (cfg.wing === 'f1') {
    /* 2026 wing: the endplate rises to the rear, the main plane and two flaps show on it, the flap tips curl up behind it */
    add({ c: 'wing', k: 'fl', d: smooth([[4.60, 0.245, 'c'], [4.66, 0.30, 'c'], [4.74, 0.30, 'c'], [4.76, 0.24, 'c']], true), t: ['fine'] });
    add({ c: 'wing', k: 'fl', d: smooth([[4.66, 0.05, 'c'], [5.40, 0.05, 'c'], [5.43, 0.095], [5.32, 0.14], [5.04, 0.20], [4.80, 0.27, 'c'], [4.66, 0.25, 'c']], true) });
    add({ c: 'wingHi', k: 'fill', d: smooth([[4.72, 0.075, 'c'], [5.05, 0.068], [5.36, 0.07, 'c'], [5.36, 0.092, 'c'], [5.05, 0.094], [4.74, 0.10, 'c']], true), t: ['fine'] });
    add({ c: 'wingHi', k: 'fill', d: smooth([[4.72, 0.125, 'c'], [4.95, 0.12], [5.18, 0.115, 'c'], [5.16, 0.137, 'c'], [4.95, 0.15], [4.73, 0.16, 'c']], true), t: ['fine'] });
    add({ c: 'wingHi', k: 'fill', d: smooth([[4.72, 0.185, 'c'], [4.86, 0.18], [4.98, 0.18, 'c'], [4.96, 0.20, 'c'], [4.85, 0.215], [4.73, 0.225, 'c']], true), t: ['fine'] });
    add({ c: 'body', k: 'line', w: 0.014, d: smooth([[4.70, 0.058], [5.05, 0.056], [5.38, 0.057]]), t: ['fine'] });
  } else if (cfg.wing === 'big') {
    /* F2 and F3: a deeper multi-element wing with a tall flat endplate in the series colour */
    add({ c: 'wing', k: 'fl', d: smooth([[4.62, 0.27, 'c'], [4.66, 0.31, 'c'], [4.76, 0.31, 'c'], [4.78, 0.26, 'c']], true), t: ['fine'] });
    add({ c: 'wing', k: 'fl', d: smooth([[4.66, 0.05, 'c'], [5.43, 0.05, 'c'], [5.43, 0.20, 'c'], [5.30, 0.235], [4.90, 0.27], [4.70, 0.285, 'c']], true) });
    add({ c: f2 ? 'acc' : 'body', k: 'line', w: 0.02, d: smooth([[4.72, 0.268], [4.95, 0.252], [5.30, 0.222], [5.41, 0.195]]) });
    add({ c: 'wingHi', k: 'fill', d: smooth([[4.72, 0.075, 'c'], [5.05, 0.066], [5.37, 0.07, 'c'], [5.37, 0.095, 'c'], [5.05, 0.097], [4.74, 0.103, 'c']], true), t: ['fine'] });
    add({ c: 'wingHi', k: 'fill', d: smooth([[4.72, 0.13, 'c'], [4.98, 0.125], [5.24, 0.12, 'c'], [5.22, 0.145, 'c'], [4.98, 0.158], [4.73, 0.17, 'c']], true), t: ['fine'] });
    add({ c: 'wingHi', k: 'fill', d: smooth([[4.72, 0.195, 'c'], [4.90, 0.19], [5.06, 0.188, 'c'], [5.04, 0.212, 'c'], [4.88, 0.226], [4.73, 0.236, 'c']], true), t: ['fine'] });
  } else if (cfg.wing === 'f4') {
    add({ c: 'wing', k: 'fl', d: smooth([[4.62, 0.08, 'c'], [5.0, 0.07], [5.40, 0.075, 'c'], [5.42, 0.11, 'c'], [5.0, 0.11], [4.64, 0.12, 'c']], true) });
    add({ c: 'wing', k: 'fl', d: smooth([[4.62, 0.14, 'c'], [4.92, 0.14], [5.10, 0.13, 'c'], [5.10, 0.165, 'c'], [4.90, 0.185], [4.63, 0.20, 'c']], true) });
    add({ c: 'wing', k: 'fl', d: smooth([[4.70, 0.06, 'c'], [5.43, 0.06, 'c'], [5.43, 0.26, 'c'], [5.20, 0.29, 'c'], [4.74, 0.25, 'c']], true) });
    add({ c: 'pink', k: 'line', w: 0.016, d: poly([[4.80, 0.215], [5.36, 0.235]]), t: ['fine'] });
    add({ c: 'blue', k: 'line', w: 0.016, d: poly([[4.80, 0.19], [5.38, 0.205]]), t: ['fine'] });
  } else if (cfg.wing === 'fe') {
    add({ c: 'wing', k: 'fl', d: smooth([[4.98, 0.06, 'c'], [5.43, 0.06, 'c'], [5.43, 0.10, 'c'], [5.0, 0.105, 'c']], true) });
    add({ c: 'acc', k: 'fl', d: smooth([[5.06, 0.11, 'c'], [5.40, 0.11, 'c'], [5.38, 0.15, 'c'], [5.08, 0.16, 'c']], true), t: ['fine'] });
  }
  /* light streaks on the wing tip and the tyre shine come from the painter */

  const out = { id, L: cfg.L, layers: L, axles: [wx(0.85), wx(4.25)], hmax: hmaxOf(id), G, MX, W: Math.ceil(MX + cfg.L * S + 12), H: Math.ceil(G + 0.06 * S) };
  W = { x: (x) => x, h: (h) => h };
  return out;
}

/* ---------- Formula 1, 2 and 3: each car's own shape (RW.ART.FINAL.FIX1) ----------
   The user's review, 11 Dec: "the weekend car header cars for F1, F2 and F3 all look the same, only the colours
   differ". The shapes are in single-seaters.json, which art/blender/final.py reads too, so the side profile and the
   three-quarter view are the same car: the Ferrari SF-26, the Dallara F2 2024 and the Dallara F3 2025. */
const SS = require('./single-seaters.json');

/* the side view of a lofted body part: its top line forward, its bottom line back */
function stationPath(st) {
  const n = st.length, pts = [];
  pts.push([st[0][0], st[0][1], 'c'], [st[0][0], st[0][2], 'c']);
  for (let i = 1; i < n - 1; i++) pts.push([st[i][0], st[i][2]]);
  pts.push([st[n - 1][0], st[n - 1][2], 'c'], [st[n - 1][0], st[n - 1][1], 'c']);
  for (let i = n - 2; i > 0; i--) pts.push([st[i][0], st[i][1]]);
  return smooth(pts, true);
}
/* a livery rule (the same maths as the Blender material rules): the area above, below or in a band over a line */
function ruleD(r, x0, x1) {
  const [[ax, az], [bx, bz]] = r.p, z = (x) => az + ((bz - az) * (x - ax)) / (bx - ax);
  const xa = Math.max(x0, r.xmin === undefined ? x0 : r.xmin), xb = Math.min(x1, r.xmax === undefined ? x1 : r.xmax);
  if (r.kind === 'above') return poly([[xa, z(xa)], [xb, z(xb)], [xb, 3], [xa, 3]], true);
  if (r.kind === 'below') return poly([[xa, z(xa)], [xb, z(xb)], [xb, -1], [xa, -1]], true);
  return poly([[xa, z(xa)], [xb, z(xb)], [xb, z(xb) + r.w], [xa, z(xa) + r.w]], true);
}

function single(id) {
  const D = SS[id];
  setFrame(D.hmax);
  W = { x: (x) => x, h: (h) => h };
  const L = [];
  const add = (o) => L.push(resolve(o));
  const part = (cid, p) => {
    const d = stationPath(p.st), x0 = p.st[0][0] - 0.05, x1 = p.st[p.st.length - 1][0] + 0.05;
    add({ clipDef: { id: cid, d } });
    add({ c: 'body', k: 'fl', d });
    for (const r of p.rules || []) add({ c: r.col, k: 'fill', clip: cid, d: ruleD(r, x0, x1), t: r.kind === 'band' ? ['fine'] : [] });
  };
  const { XA, XB, rr, fr } = D;
  const [hx, hz, hr] = D.helmet;

  /* rear wing: the pylon, the endplate with the wing elements seen on it, the beam wing below, the number */
  add({ c: 'dark', k: 'line', w: 0.035, d: smooth(D.rw.pylon), t: ['fine'] });
  if (D.rw.beam) add({ c: 'wing', k: 'fl', d: smooth(D.rw.beam, true), t: ['fine'] });
  add({ c: D.rw.epCol, k: 'fl', d: smooth(D.rw.ep, true) });
  for (const e of D.rw.el) add({ c: 'wingHi', k: 'fill', d: smooth(e, true), t: ['fine'] });
  add({ num: { n: D.num, x: D.rw.numX, h: D.rw.numH, hm: D.rw.numHm, c: D.rw.epCol === 'body' ? 'num' : 'numPlate' }, t: D.rw.numHm > 0.12 ? [] : ['fine'] });

  /* crash structure, rain light, diffuser, floor */
  add({ c: 'dark', k: 'fl', d: smooth([[0.30, 0.30, 'c'], [0.30, 0.41, 'c'], [0.74, 0.45, 'c'], [0.80, 0.30, 'c']], true) });
  add({ c: 'light', k: 'fill', d: poly([[0.315, 0.335], [0.37, 0.335], [0.37, 0.385], [0.315, 0.385]], true), t: ['fine'] });
  add({ c: 'dark', k: 'fl', d: smooth([[0.40, 0.31, 'c'], [0.55, 0.17], [0.80, 0.065], [1.10, 0.04, 'c'], [1.10, 0.10, 'c'], [0.72, 0.21], [0.52, 0.32, 'c']], true) });
  add({ c: 'dark', k: 'fl', d: smooth(D.floor, true) });

  /* rear suspension, behind the sidepod and the wheel */
  add({ c: 'dark', k: 'line', w: 0.02, d: poly([[XA + 0.63, rr + 0.11], [XA, rr + 0.11]]), t: ['fine'] });
  add({ c: 'dark', k: 'line', w: 0.02, d: poly([[XA + 0.67, rr - 0.14], [XA, rr - 0.13]]), t: ['fine'] });
  add({ c: 'dark', k: 'line', w: 0.016, d: poly([[XA + 0.57, rr + 0.06], [XA + 0.03, rr - 0.11]]), t: ['fine'] });

  /* engine cover with the airbox, its livery, the fin, the intake and the roll-hoop camera */
  part('cov', D.cover);
  if (D.fin) {
    const fd = D.fin.smooth ? smooth(D.fin.pts, true) : poly(D.fin.pts, true);
    add({ clipDef: { id: 'fin', d: fd } });
    add({ c: D.fin.col, k: 'fl', d: fd });
    if (D.fin.stripe) add({ c: D.fin.stripe, k: 'line', w: 0.022, clip: 'fin', d: smooth([[0.62, 0.815], [1.40, 0.905], [2.00, 0.965], [2.46, 1.025]]), t: ['fine'] });
  }
  add({ c: 'dark', k: 'fl', d: smooth(D.intake.side, true), t: ['fine'] });
  add({ c: 'dark', k: 'fill', d: poly([[D.tcam[0], D.tcam[1]], [D.tcam[2], D.tcam[1]], [D.tcam[2], D.tcam[3]], [D.tcam[0], D.tcam[3]]], true), t: ['fine'] });
  const cv = D.cover.st, ci = (i) => [cv[i][0], cv[i][2] - 0.03];
  add({ c: 'bodyHi', k: 'line', w: 0.026, d: smooth([ci(2), ci(4), ci(5)]), t: ['hl'] });

  /* headrest, helmet */
  add({ c: 'dark', k: 'fl', d: smooth([[hx - 0.29, hz - 0.10, 'c'], [hx - 0.27, hz - 0.005, 'c'], [hx - 0.12, hz, 'c'], [hx - 0.09, hz - 0.10, 'c']], true) });
  add({ helmet: { x: hx, h: hz, r: hr } });

  /* chassis and nose, its livery, the light streak and the nose number */
  part('nose', D.chassis);
  const ch = D.chassis.st, n = ch.length;
  add({ c: 'bodyHi', k: 'line', w: 0.024, d: smooth([[ch[n - 7][0], ch[n - 7][2] - 0.035], [ch[n - 4][0], ch[n - 4][2] - 0.03], [ch[n - 2][0], ch[n - 2][2] - 0.025]]), t: ['hl'] });
  add({ num: { n: D.num, x: D.noseNum[0], h: D.noseNum[1], hm: D.noseNum[2], c: 'num', skew: -8 }, t: ['fine'] });

  /* halo and mirror */
  add({ c: D.haloCol, k: 'line', w: 0.036, d: smooth(D.halo.map((p, i) => (i === 0 || i === D.halo.length - 1 ? [p[0], p[1], 'c'] : p))) });
  add({ c: 'wingHi', k: 'line', w: 0.012, d: smooth([D.halo[1], D.halo[2], D.halo[3]].map((p) => [p[0] + 0.05, p[1] + 0.012])), t: ['fine'] });
  const [mx, mz] = D.mirror;
  if (D.mirrorStalk) add({ c: 'dark', k: 'line', w: 0.016, d: poly([[mx - 0.06, mz - 0.10], [mx - 0.02, mz - 0.02]]), t: ['fine'] });
  else add({ c: 'dark', k: 'line', w: 0.014, d: poly([[mx - 0.06, mz - 0.06], [mx - 0.03, mz - 0.02]]), t: ['fine'] });
  add({ c: D.mirrorCol, k: 'fl', d: smooth([[mx - 0.12, mz, 'c'], [mx - 0.06, mz + 0.02], [mx + 0.04, mz + 0.015, 'c'], [mx + 0.05, mz - 0.02, 'c'], [mx - 0.09, mz - 0.023, 'c']], true), t: ['fine'] });

  /* sidepod with its livery, inlet, the undercut shade and a light streak */
  part('pod', D.pod);
  add({ c: 'dark', k: 'fl', d: smooth(D.pod.inlet, true), t: ['fine'] });
  const ps = D.pod.st, pn = ps.length, front = ps[pn - 1], mid = ps[pn - 3];
  add({ c: 'shade', k: 'fill', d: smooth([[front[0] - 0.01, front[1] + 0.02, 'c'], [mid[0] + 0.15, mid[1] + 0.06], [mid[0] - 0.05, mid[1] + 0.02, 'c'], [front[0] + 0.08, mid[1] + 0.03, 'c'], [front[0] + 0.12, front[1] + 0.02, 'c']], true), t: ['fine'] });
  add({ c: 'bodyHi', k: 'line', w: 0.026, d: smooth([[ps[1][0] + 0.15, ps[1][2] + 0.01], [ps[2][0] + 0.2, ps[2][2] + 0.0], [ps[3][0] + 0.15, ps[3][2] - 0.02]]), t: ['hl'] });

  /* front suspension: wishbones, track rod, push-rod */
  const chz = ch[3][2];
  add({ c: 'dark', k: 'line', w: 0.02, d: poly([[XB - 0.40, Math.min(chz - 0.06, fr + 0.17)], [XB, fr + 0.10]]) });
  add({ c: 'dark', k: 'line', w: 0.02, d: poly([[XB - 0.46, 0.22], [XB, fr - 0.09]]) });
  add({ c: 'dark', k: 'line', w: 0.016, d: poly([[XB - 0.42, fr + 0.02], [XB, fr + 0.01]]), t: ['fine'] });
  add({ c: 'dark', k: 'line', w: 0.016, d: poly([[XB - 0.30, Math.min(chz - 0.04, fr + 0.22)], [XB - 0.03, fr - 0.08]]), t: ['fine'] });

  /* wheels */
  add({ wheel: { x: XA, r: rr, rim: D.rim, cover: false, spokes: D.spokes, tone: D.rimTone } });
  add({ wheel: { x: XB, r: fr, rim: D.rim, cover: false, spokes: D.spokes, tone: D.rimTone } });

  /* front wing: the pylons, the endplate with the elements seen on it, the lip */
  add({ c: 'dark', k: 'line', w: 0.03, d: poly(D.fw.pylons), t: ['fine'] });
  add({ c: D.fw.epCol, k: 'fl', d: smooth(D.fw.ep, true) });
  for (const e of D.fw.el) add({ c: 'wingHi', k: 'fill', d: smooth(e, true), t: ['fine'] });
  if (D.fw.lip) add({ c: D.fw.lip, k: 'line', w: 0.014, d: smooth([[D.fw.ep[0][0] + 0.06, 0.058], [(D.fw.ep[0][0] + D.L) / 2, 0.056], [D.L - 0.04, 0.057]]), t: ['fine'] });

  const out = { id, L: D.L, layers: L, axles: [XA, XB], hmax: D.hmax, G, MX, W: Math.ceil(MX + D.L * S + 12), H: Math.ceil(G + 0.06 * S) };
  return out;
}

/* ---------- the Ferrari 499P (WEC Hypercar), closed cockpit, wheels in arches, tall rear fin ---------- */
function wec(num, crown) {
  setFrame(hmaxOf('wec'));
  W = { x: (x) => x, h: (h) => h };
  const XA = 1.00, XB = 4.15, Lm = 5.08;
  const L = [];
  const add = (o) => L.push(resolve(o));
  /* rear wing: two swan necks, the plane on top, a tall endplate */
  add({ c: 'dark', k: 'line', w: 0.035, d: smooth([[0.78, 0.86], [0.66, 0.98], [0.50, 1.03]]), t: ['fine'] });
  add({ c: 'wing', k: 'fl', d: smooth([[0.04, 0.78, 'c'], [0.00, 1.02, 'c'], [0.06, 1.075], [0.62, 1.075, 'c'], [0.68, 1.04, 'c'], [0.62, 0.86, 'c'], [0.36, 0.78, 'c']], true) });
  add({ c: 'wingHi', k: 'fill', d: smooth([[0.07, 1.005, 'c'], [0.32, 1.025], [0.60, 1.015, 'c'], [0.60, 0.99, 'c'], [0.32, 0.995], [0.08, 0.99, 'c']], true), t: ['fine'] });
  /* the dorsal fin from the roof to the rear wing */
  add({ c: 'body', k: 'fl', d: smooth([[0.55, 0.88, 'c'], [0.60, 1.00, 'c'], [1.6, 1.035], [2.30, 1.06, 'c'], [2.42, 1.0, 'c'], [1.4, 0.92], [0.80, 0.86, 'c']], true) });
  /* body: high rear haunch, low waist, the canopy, the high front fender, a short sloping nose */
  const body = [[0.06, 0.22, 'c'], [0.04, 0.78, 'c'], [0.30, 0.88], [0.75, 0.94], [1.10, 0.95], [1.45, 0.92], [1.80, 0.885], [2.10, 0.93], [2.40, 1.02], [2.75, 1.075], [3.05, 1.08], [3.30, 1.035], [3.58, 0.93], [3.78, 0.875, 'c'],
    [4.00, 0.90], [4.25, 0.895], [4.50, 0.84], [4.75, 0.70], [4.95, 0.50], [5.05, 0.30, 'c'], [5.06, 0.13, 'c'], [4.80, 0.085], [4.4, 0.075, 'c'], [0.9, 0.075, 'c'], [0.45, 0.11], [0.15, 0.15]];
  const bodyD = smooth(body, true);
  add({ clipDef: { id: 'body', d: bodyD } });
  add({ c: 'body', k: 'fl', d: bodyD });
  /* lower body and sill in black */
  add({ c: 'dark', k: 'fill', clip: 'body', d: poly([[0, 0], [5.2, 0], [5.2, 0.15], [4.6, 0.13], [1.6, 0.14], [0.4, 0.16], [0, 0.20]], true) });
  /* tail light bar and the rear diffuser */
  add({ c: 'light', k: 'line', w: 0.02, clip: 'body', d: poly([[0.04, 0.74], [0.20, 0.79]]), t: ['fine'] });
  add({ c: 'dark', k: 'fl', d: smooth([[0.02, 0.12, 'c'], [0.10, 0.34, 'c'], [0.48, 0.24, 'c'], [0.62, 0.10, 'c']], true), t: ['fine'] });
  /* the outlet behind the front wheel and the side scoop behind the door */
  add({ c: 'dark', k: 'fl', d: smooth([[3.42, 0.62, 'c'], [3.60, 0.66, 'c'], [3.70, 0.40], [3.66, 0.17, 'c'], [3.48, 0.17, 'c'], [3.52, 0.40]], true), t: ['fine'] });
  add({ c: 'dark', k: 'fl', d: smooth([[1.86, 0.70, 'c'], [2.20, 0.74, 'c'], [2.26, 0.52], [2.18, 0.34, 'c'], [1.98, 0.36, 'c'], [1.92, 0.52]], true), t: ['fine'] });
  add({ c: 'shade', k: 'fill', d: smooth([[1.95, 0.66, 'c'], [2.16, 0.69, 'c'], [2.20, 0.52], [2.12, 0.39, 'c'], [2.02, 0.40, 'c']], true), t: ['fine'] });
  /* louvres on top of the front fender */
  for (let i = 0; i < 5; i++) add({ c: 'dark', k: 'line', w: 0.012, d: poly([[3.92 + i * 0.075, 0.895 - i * 0.004], [3.97 + i * 0.075, 0.86 - i * 0.004]]), t: ['fine'] });
  /* arches and wheels (large 18 inch rims, tight arches) */
  add({ arch: { x: XA, r: 0.39, wr: 0.355 } });
  add({ wheel: { x: XA, r: 0.355, rim: 0.66, cover: false, spokes: 5 } });
  add({ arch: { x: XB, r: 0.385, wr: 0.35 } });
  add({ wheel: { x: XB, r: 0.35, rim: 0.66, cover: false, spokes: 5 } });
  /* the canopy glass, door line and mirror */
  add({ c: 'glass', k: 'fl', d: smooth([[2.30, 0.95, 'c'], [2.62, 1.035], [2.98, 1.052], [3.28, 1.005], [3.62, 0.885, 'c'], [3.44, 0.86, 'c'], [2.40, 0.88, 'c']], true) });
  add({ c: 'body', k: 'line', w: 0.03, d: poly([[3.00, 1.05], [2.94, 0.87]]), t: ['fine'] });
  add({ c: 'glassHi', k: 'line', w: 0.024, d: smooth([[2.55, 0.99], [2.86, 1.03], [3.12, 1.01]]), t: ['hl'] });
  add({ c: 'dark', k: 'line', w: 0.012, d: smooth([[2.40, 0.86], [2.40, 0.55], [2.55, 0.30], [3.38, 0.30], [3.44, 0.62], [3.50, 0.86]]), t: ['fine'] });
  add({ c: 'body', k: 'fl', d: smooth([[3.52, 0.95, 'c'], [3.68, 0.985, 'c'], [3.72, 0.935, 'c'], [3.56, 0.915, 'c']], true), t: ['fine'] });
  /* the double yellow stripe round the cabin and the yellow arrow pointing to the rear wing */
  add({ c: 'acc', k: 'line', w: 0.018, clip: 'body', d: smooth([[1.70, 0.86], [2.6, 0.865], [3.60, 0.85]]), t: ['fine'] });
  add({ c: 'acc', k: 'line', w: 0.018, clip: 'body', d: smooth([[1.70, 0.82], [2.6, 0.825], [3.62, 0.81]]) });
  add({ c: 'acc', k: 'fill', d: poly([[2.90, 0.71], [1.45, 0.76], [1.47, 0.80], [0.95, 0.735], [1.43, 0.665], [1.45, 0.705], [2.90, 0.665]], true) });
  /* the nose light bar and the front splitter */
  add({ c: 'light', k: 'line', w: 0.022, d: smooth([[4.48, 0.80], [4.72, 0.70], [4.90, 0.54]]), t: ['fine'] });
  add({ c: 'dark', k: 'fl', d: smooth([[4.70, 0.075, 'c'], [5.14, 0.085, 'c'], [5.14, 0.12, 'c'], [4.70, 0.115, 'c']], true) });
  /* a plain laurel on the front fender (two rows of leaves on an arc) */
  const leaf = (x, h, a) => {
    const c = Math.cos(a), s = Math.sin(a), l = 0.055, wd = 0.017;
    return smooth([[x, h, 'c'], [x + c * l * 0.5 - s * wd, h + s * l * 0.5 + c * wd], [x + c * l, h + s * l, 'c'], [x + c * l * 0.5 + s * wd, h + s * l * 0.5 - c * wd]], true);
  };
  let laurel = '';
  for (let i = 0; i < 5; i++) {
    const t = i / 4, a = Math.PI * (0.80 - 0.42 * t);
    const cx = XB + Math.cos(a) * 0.45, ch = 0.35 + Math.sin(a) * 0.45;
    laurel += leaf(cx, ch, a - Math.PI / 2 + 0.5) + leaf(cx, ch, a - Math.PI / 2 - 0.5 + Math.PI);
  }
  add({ c: 'acc', k: 'fill', clip: 'body', d: laurel, t: ['fine'] });
  /* door roundel and number; the crown on #51 */
  add({ c: 'white', k: 'fl', d: ellipse(2.92, 0.50, 0.16, 0.16), t: ['roundel'] });
  add({ num: { n: num, x: 2.92 - 0.112, h: 0.427, hm: 0.145, c: 'num' } });
  if (crown) add({ c: 'acc', k: 'fill', d: poly([[2.81, 0.695], [2.81, 0.745], [2.865, 0.72], [2.92, 0.76], [2.975, 0.72], [3.03, 0.745], [3.03, 0.695]], true), t: ['fine'] });
  /* nose number circle, left free in the livery */
  add({ c: 'white', k: 'fl', d: ellipse(4.62, 0.62, 0.06, 0.05), t: ['fine'] });
  add({ c: 'bodyHi', k: 'line', w: 0.03, d: smooth([[0.4, 0.89], [0.9, 0.935], [1.4, 0.915]]), t: ['hl'] });
  add({ c: 'bodyHi', k: 'line', w: 0.026, d: smooth([[3.95, 0.89], [4.35, 0.87], [4.68, 0.72]]), t: ['hl'] });
  add({ c: 'bodyHi', k: 'line', w: 0.022, d: smooth([[1.9, 0.64], [2.6, 0.66], [3.3, 0.66]]), t: ['hl'] });
  const out = { id: 'wec' + num, L: Lm, layers: L, axles: [XA, XB], hmax: hmaxOf('wec'), G, MX, W: Math.ceil(MX + Lm * S + 12), H: Math.ceil(G + 0.06 * S) };
  return out;
}

function all() {
  return { f1: single('f1'), f2: single('f2'), f3: single('f3'), f1a: open(CFG.f1a), fe: open(CFG.fe), wec50: wec('50', false), wec51: wec('51', true) };
}
const PALKEY = { wec50: 'wec', wec51: 'wec' };
const NAMES = { f1: 'Formula 1, the Ferrari SF-26, #16', f2: 'Formula 2, the Dallara F2 2024, blue', f3: 'Formula 3, the Dallara F3 2025, orange', f1a: 'F1 Academy, LEGO Racing #32 colours', fe: 'Formula E, white with electric blue', wec50: 'WEC, Ferrari 499P #50', wec51: 'WEC, Ferrari 499P #51 (the menu tile)' };

module.exports = { S, PAL, PALKEY, CFG, SS, NAMES, all, DIG, digits };
