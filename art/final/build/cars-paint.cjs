/* RW.ART.FINAL car painter: the user's mix of RW.CARS.DESIGN styles A and D ("A & D").
   From A: flat livery colours and a thin dark outline (the logo's #050B16 at 55 %).
   From D: soft gradients, glossy tyres, light streaks and a blurred ground shadow.
   svg(id, car, { small }) returns one self-contained <svg>; ids inside are prefixed so many can share a page. */
'use strict';
const { PAL, PALKEY } = require('./cars-geom.cjs');

const INK = '#050B16';
const r1 = (n) => Math.round(n * 10) / 10;

function shade(c, t) {
  const n = parseInt(c.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(t < 0 ? v * (1 + t) : v + (255 - v) * t)));
  return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('');
}
const pal = (id) => PAL[PALKEY[id] || id];
const GRAD = ['body', 'cover', 'wing', 'dark', 'acc', 'halo', 'white', 'pink', 'blue', 'glass', 'disc', 'numPlate'];

function svg(id, car, opt) {
  opt = opt || {};
  const small = !!opt.small;
  const P = Object.assign({ shade: '#000000', glassHi: '#BFD4F2', wingHi: '#3B414B', under: '#121418' }, pal(id));
  const pre = 'rw' + id + (small ? 's' : '') + '-';
  const sw = small ? 2.6 : 1.5;                     // outline width in px of the 120 px-per-metre drawing
  const ink = ' stroke="' + INK + '" stroke-opacity=".55" stroke-width="' + sw + '" stroke-linejoin="round"';
  const defs = [];
  const used = new Set();
  const grad = (role) => {
    const c = P[role];
    if (!c || !/^#/.test(c)) return c;
    if (!GRAD.includes(role)) return c;
    const gid = pre + 'g-' + role;
    if (!used.has(gid)) {
      used.add(gid);
      const top = role === 'body' && P.bodyHi ? P.bodyHi : shade(c, 0.28);
      const bot = role === 'body' && P.bodyLo ? P.bodyLo : shade(c, -0.36);
      defs.push('<linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + top + '"/><stop offset=".45" stop-color="' + c + '"/><stop offset="1" stop-color="' + bot + '"/></linearGradient>');
    }
    return 'url(#' + gid + ')';
  };
  const clipRef = (cid) => 'url(#' + pre + 'c-' + cid + ')';
  defs.push('<filter id="' + pre + 'blur" x="-10%" y="-80%" width="120%" height="260%"><feGaussianBlur stdDeviation="' + (small ? 0.9 : 1.2) + '"/></filter>');
  defs.push('<filter id="' + pre + 'shadow" x="-10%" y="-300%" width="120%" height="700%"><feGaussianBlur stdDeviation="' + (small ? 4 : 5) + '"/></filter>');
  defs.push('<radialGradient id="' + pre + 'tyre" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#4C525D"/><stop offset=".45" stop-color="#1C1F26"/><stop offset="1" stop-color="#07080B"/></radialGradient>');
  defs.push('<linearGradient id="' + pre + 'rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F1F4F8"/><stop offset=".5" stop-color="#9AA3AF"/><stop offset="1" stop-color="#4A515D"/></linearGradient>');
  /* darker rims for the Formula 1 (gunmetal) and the Formula 3 (black), only where a car uses them */
  const tones = new Set(car.layers.filter((l) => l.wheel && l.wheel.tone).map((l) => l.wheel.tone));
  if (tones.has('dark')) defs.push('<linearGradient id="' + pre + 'rimdark" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#A9B0BA"/><stop offset=".5" stop-color="#4A515C"/><stop offset="1" stop-color="#1E2228"/></linearGradient>');
  if (tones.has('black')) defs.push('<linearGradient id="' + pre + 'rimblack" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6A717C"/><stop offset=".5" stop-color="#25292F"/><stop offset="1" stop-color="#0E1013"/></linearGradient>');
  defs.push('<radialGradient id="' + pre + 'disc" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="' + shade(P.disc, 0.35) + '"/><stop offset=".55" stop-color="' + P.disc + '"/><stop offset="1" stop-color="' + shade(P.disc, -0.4) + '"/></radialGradient>');
  defs.push('<linearGradient id="' + pre + 'visor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5F7FAE"/><stop offset=".45" stop-color="#18243A"/><stop offset="1" stop-color="#0A0F18"/></linearGradient>');

  const o = [];
  const x0 = car.MX, x1 = car.MX + car.L * 120;
  o.push('<ellipse cx="' + r1((x0 + x1) / 2) + '" cy="' + (car.G + 1) + '" rx="' + r1((x1 - x0) * 0.5) + '" ry="' + (small ? 6 : 5) + '" fill="#000" fill-opacity=".5" filter="url(#' + pre + 'shadow)"/>');

  for (const l of car.layers) {
    const t = l.t || [];
    if (small && (t.includes('fine') || t.includes('hl'))) continue;
    if (l.clipDef) { defs.push('<clipPath id="' + pre + 'c-' + l.clipDef.id + '"><path d="' + l.clipDef.d + '"/></clipPath>'); continue; }
    if (l.wheel) { o.push(wheel(l.wheel, P, pre, small, sw)); continue; }
    if (l.arch) { o.push('<circle cx="' + l.arch.cx + '" cy="' + l.arch.cy + '" r="' + l.arch.R + '" fill="#07090D"' + ink + '/>'); continue; }
    if (l.helmet) { o.push(helmet(l.helmet, P.helmet, pre, ink, small)); continue; }
    if (l.num) {
      const n = l.num;
      o.push('<g fill="none" stroke="' + P[n.c] + '" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">' + n.parts.map((p) => '<path d="' + p.d + '" transform="' + p.tr + '"/>').join('') + '</g>');
      continue;
    }
    const clip = l.clip ? ' clip-path="' + clipRef(l.clip) + '"' : '';
    if (t.includes('hl')) {
      o.push('<path d="' + l.d + '" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="' + r1(l.w * 120 * 1.1) + '" stroke-linecap="round" filter="url(#' + pre + 'blur)"' + clip + '/>');
    } else if (l.k === 'line') {
      o.push('<path d="' + l.d + '" fill="none" stroke="' + P[l.c] + '" stroke-width="' + r1(Math.max(small ? 2.2 : 1.2, l.w * 120)) + '" stroke-linecap="round" stroke-linejoin="round"' + clip + '/>');
    } else if (l.k === 'fill') {
      const op = l.c === 'shade' ? ' fill-opacity=".28"' : '';
      o.push('<path d="' + l.d + '" fill="' + grad(l.c) + '"' + op + clip + '/>');
    } else {
      o.push('<path d="' + l.d + '" fill="' + grad(l.c) + '"' + ink + clip + '/>');
    }
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + car.W + ' ' + car.H + '" width="' + car.W + '" height="' + car.H + '"><defs>' + defs.join('') + '</defs>' + o.join('') + '</svg>';
}

function wheel(w, P, pre, small, sw) {
  const { cx, cy, R } = w;
  const o = [];
  const c = (r, a) => '<circle cx="' + cx + '" cy="' + cy + '" r="' + r1(r) + '"' + a + '/>';
  o.push(c(R, ' fill="url(#' + pre + 'tyre)" stroke="#050709" stroke-width="' + (small ? 1.6 : 1) + '"'));
  o.push(c(R * 0.9, ' fill="none" stroke="#fff" stroke-opacity=".07" stroke-width="' + r1(R * 0.08) + '"'));
  if (P.band && !small) o.push(c(R * 0.81, ' fill="none" stroke="' + P.band + '" stroke-opacity=".9" stroke-width="' + r1(R * 0.04) + '"'));
  const rr = R * w.rim;
  if (w.cover) {
    o.push(c(rr, ' fill="url(#' + pre + 'disc)" stroke="#8E98A6" stroke-width="' + r1(Math.max(1, R * 0.035)) + '"'));
    if (!small) {
      o.push(c(rr * 0.72, ' fill="none" stroke="#000" stroke-opacity=".18" stroke-width="1"'));
      for (let k = 0; k < 3; k++) {
        const a = (k * 120 - 90) * Math.PI / 180;
        o.push('<circle cx="' + r1(cx + Math.cos(a) * rr * 0.45) + '" cy="' + r1(cy + Math.sin(a) * rr * 0.45) + '" r="' + r1(rr * 0.08) + '" fill="#000" fill-opacity=".35"/>');
      }
    }
  } else {
    const rg = pre + (w.tone === 'dark' ? 'rimdark' : w.tone === 'black' ? 'rimblack' : 'rim');
    o.push(c(rr, ' fill="#14161B" stroke="url(#' + rg + ')" stroke-width="' + r1(Math.max(1.2, R * 0.05)) + '"'));
    const n = w.spokes || 5;
    if (!small || n <= 6) {
      let d = '';
      for (let k = 0; k < n; k++) {
        const a = (k * 360 / n - 90) * Math.PI / 180, hw = (n > 6 ? 0.09 : 0.16);
        const pA = [cx + Math.cos(a - hw) * rr * 0.2, cy + Math.sin(a - hw) * rr * 0.2], pB = [cx + Math.cos(a + hw) * rr * 0.2, cy + Math.sin(a + hw) * rr * 0.2];
        const pC = [cx + Math.cos(a + hw * 0.55) * rr * 0.93, cy + Math.sin(a + hw * 0.55) * rr * 0.93], pD = [cx + Math.cos(a - hw * 0.55) * rr * 0.93, cy + Math.sin(a - hw * 0.55) * rr * 0.93];
        d += 'M' + [pA, pB, pC, pD].map((p) => r1(p[0]) + ',' + r1(p[1])).join('L') + 'Z';
      }
      o.push('<path d="' + d + '" fill="url(#' + rg + ')"/>');
    }
    o.push(c(rr * 0.24, ' fill="url(#' + rg + ')"'));
  }
  o.push(c(R * 0.07, ' fill="#2B3038"'));
  o.push('<path d="M' + r1(cx - R * 0.8) + ',' + r1(cy - R * 0.32) + 'A' + r1(R * 0.88) + ',' + r1(R * 0.88) + ' 0 0,1 ' + r1(cx - R * 0.12) + ',' + r1(cy - R * 0.86) + '" fill="none" stroke="#fff" stroke-opacity=".32" stroke-width="' + r1(Math.max(1.4, R * 0.08)) + '" stroke-linecap="round" filter="url(#' + pre + 'blur)"/>');
  return o.join('');
}

/* the driver's helmet in the cockpit: dome colour over the lower colour, a thin accent line, a dark visor facing forward */
function helmet(h, H, pre, ink, small) {
  const { cx, cy, R } = h;
  const cid = pre + 'hc';
  const shape = 'M' + r1(cx - R) + ',' + r1(cy + R * 0.15) + 'C' + r1(cx - R) + ',' + r1(cy - R * 0.75) + ' ' + r1(cx - R * 0.35) + ',' + r1(cy - R * 1.02) + ' ' + r1(cx + R * 0.15) + ',' + r1(cy - R) +
    'C' + r1(cx + R * 0.75) + ',' + r1(cy - R * 0.98) + ' ' + r1(cx + R * 1.08) + ',' + r1(cy - R * 0.45) + ' ' + r1(cx + R * 1.05) + ',' + r1(cy + R * 0.2) +
    'L' + r1(cx + R * 1.0) + ',' + r1(cy + R * 0.95) + 'L' + r1(cx - R * 0.95) + ',' + r1(cy + R * 0.95) + 'Z';
  const o = ['<clipPath id="' + cid + '"><path d="' + shape + '"/></clipPath>'];
  o.push('<path d="' + shape + '" fill="' + H.low + '"/>');
  o.push('<g clip-path="url(#' + cid + ')">');
  o.push('<path d="M' + r1(cx - R * 1.2) + ',' + r1(cy + R * 0.1) + 'C' + r1(cx - R * 0.4) + ',' + r1(cy - R * 0.15) + ' ' + r1(cx + R * 0.3) + ',' + r1(cy - R * 0.4) + ' ' + r1(cx + R * 1.2) + ',' + r1(cy - R * 0.45) + 'L' + r1(cx + R * 1.2) + ',' + r1(cy - R * 1.3) + 'L' + r1(cx - R * 1.2) + ',' + r1(cy - R * 1.3) + 'Z" fill="' + H.top + '"/>');
  if (!small) o.push('<path d="M' + r1(cx - R * 1.2) + ',' + r1(cy + R * 0.22) + 'C' + r1(cx - R * 0.4) + ',' + r1(cy - R * 0.03) + ' ' + r1(cx + R * 0.3) + ',' + r1(cy - R * 0.28) + ' ' + r1(cx + R * 1.2) + ',' + r1(cy - R * 0.33) + '" fill="none" stroke="' + H.line + '" stroke-width="' + r1(R * 0.12) + '"/>');
  o.push('<path d="M' + r1(cx + R * 0.18) + ',' + r1(cy - R * 0.12) + 'C' + r1(cx + R * 0.5) + ',' + r1(cy - R * 0.2) + ' ' + r1(cx + R * 0.9) + ',' + r1(cy - R * 0.18) + ' ' + r1(cx + R * 1.2) + ',' + r1(cy - R * 0.1) + 'L' + r1(cx + R * 1.2) + ',' + r1(cy + R * 0.42) + 'C' + r1(cx + R * 0.8) + ',' + r1(cy + R * 0.46) + ' ' + r1(cx + R * 0.45) + ',' + r1(cy + R * 0.44) + ' ' + r1(cx + R * 0.2) + ',' + r1(cy + R * 0.36) + 'Z" fill="url(#' + pre + 'visor)"/>');
  if (!small) o.push('<path d="M' + r1(cx - R * 0.62) + ',' + r1(cy - R * 0.5) + 'C' + r1(cx - R * 0.35) + ',' + r1(cy - R * 0.82) + ' ' + r1(cx + R * 0.05) + ',' + r1(cy - R * 0.9) + ' ' + r1(cx + R * 0.35) + ',' + r1(cy - R * 0.84) + '" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="' + r1(R * 0.14) + '" stroke-linecap="round"/>');
  o.push('</g>');
  o.push('<path d="' + shape + '" fill="none"' + ink + '/>');
  return o.join('');
}

module.exports = { svg, shade, INK };
