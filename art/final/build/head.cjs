/* RW.ART.FINAL point 3 (vector): the driver head for the floating button, a generic brick-style figure drawn in the
   logo's language (flat fills, the thin #050B16 outline at 55 %, white highlight strokes at 32 %) with the soft
   gradients of the cars. An original stylised face: no minifigure copy, no printed face from any set, no logo.
   Colours from the helmet icon: Monaco red #CE1126, white, baby blue #89CFF0.
   Run (from the repository root): node art/final/build/head.cjs [--svg-only] */
'use strict';
const fs = require('fs');
const path = require('path');
const { DIG } = require('./cars-geom.cjs');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const OUT = path.join(ROOT, 'art', 'final', 'head');
const INK = '#050B16';

const C = {
  skinL: '#F7D2AE', skin: '#EDBC93', skinD: '#C98D66', hair: '#3B2618', hairL: '#5A3B24', hairD: '#24160D',
  brow: '#2A1A10', eye: '#141518', mouth: '#4A211C', red: '#CE1126', redL: '#E8394C', redD: '#8E0A1A', white: '#F5F5F5', blue: '#89CFF0'
};

function svg(small) {
  const p = small ? 'hs-' : 'h-';
  const sw = small ? 5 : 3;
  const ink = ' stroke="' + INK + '" stroke-opacity=".55" stroke-width="' + sw + '" stroke-linejoin="round"';
  const hl = (d, w) => '<path d="' + d + '" fill="none" stroke="#fff" stroke-opacity=".32" stroke-width="' + w + '" stroke-linecap="round"/>';
  const o = [];
  o.push('<defs>' +
    '<linearGradient id="' + p + 'skin" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="' + C.skinD + '"/><stop offset=".3" stop-color="' + C.skinL + '"/><stop offset=".62" stop-color="' + C.skin + '"/><stop offset="1" stop-color="' + C.skinD + '"/></linearGradient>' +
    '<linearGradient id="' + p + 'neck" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#A9714F"/><stop offset=".4" stop-color="' + C.skinD + '"/><stop offset="1" stop-color="#9A6546"/></linearGradient>' +
    '<linearGradient id="' + p + 'hair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + C.hairL + '"/><stop offset=".55" stop-color="' + C.hair + '"/><stop offset="1" stop-color="' + C.hairD + '"/></linearGradient>' +
    '<linearGradient id="' + p + 'suit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + C.redL + '"/><stop offset=".45" stop-color="' + C.red + '"/><stop offset="1" stop-color="' + C.redD + '"/></linearGradient>' +
    '<radialGradient id="' + p + 'shine" cx=".32" cy=".25" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
    '</defs>');
  /* shoulders in the race suit, white collar, baby-blue piping, zip and the number */
  o.push('<path d="M30,240 C32,214 44,198 72,191 C92,186 104,185 120,185 C136,185 148,186 168,191 C196,198 208,214 210,240 Z" fill="url(#' + p + 'suit)"' + ink + '/>');
  if (!small) o.push('<path d="M44,214 C70,201 100,197 120,197 C140,197 170,201 196,214" fill="none" stroke="' + C.blue + '" stroke-width="3.5" stroke-linecap="round"/>');
  o.push('<path d="M80,192 C96,186 108,184 120,184 C132,184 144,186 160,192 L154,206 C142,201 132,199 120,199 C108,199 98,201 86,206 Z" fill="' + C.white + '"' + ink + '/>');
  if (!small) {
    o.push('<path d="M120,206 L120,240" stroke="#1E2026" stroke-width="3" stroke-linecap="round"/>');
    const k = 0.30, adv = 46;
    o.push('<g fill="none" stroke="' + C.white + '" stroke-width="' + (2.6 / k).toFixed(1) + '" stroke-linecap="round" stroke-linejoin="round">' +
      ['1', '6'].map((ch, i) => '<path d="' + DIG[ch] + '" transform="translate(' + (142 + i * adv * k).toFixed(1) + ' 214) scale(' + k + ')"/>').join('') + '</g>');
    o.push(hl('M54,214 C64,204 80,198 96,196', 5));
  }
  /* neck post */
  o.push('<path d="M100,168 L140,168 L140,190 C128,193 112,193 100,190 Z" fill="url(#' + p + 'neck)"' + ink + '/>');
  /* the head: a short cylinder with soft corners */
  const head = 'M60,78 C60,62 70,54 86,53 L154,53 C170,54 180,62 180,78 L180,158 C180,170 172,176 160,178 C146,181 134,182 120,182 C106,182 94,181 80,178 C68,176 60,170 60,158 Z';
  o.push('<path d="' + head + '" fill="url(#' + p + 'skin)"' + ink + '/>');
  o.push('<path d="' + head + '" fill="url(#' + p + 'shine)"/>');
  /* face */
  o.push('<path d="M82,101 C89,94 100,93 108,97" fill="none" stroke="' + C.brow + '" stroke-width="' + (small ? 7 : 5.5) + '" stroke-linecap="round"/>');
  o.push('<path d="M132,97 C140,93 151,94 158,101" fill="none" stroke="' + C.brow + '" stroke-width="' + (small ? 7 : 5.5) + '" stroke-linecap="round"/>');
  o.push('<ellipse cx="96" cy="117" rx="' + (small ? 8 : 7) + '" ry="' + (small ? 10 : 9) + '" fill="' + C.eye + '"/><ellipse cx="144" cy="117" rx="' + (small ? 8 : 7) + '" ry="' + (small ? 10 : 9) + '" fill="' + C.eye + '"/>');
  if (!small) {
    o.push('<circle cx="98.5" cy="113" r="2.6" fill="#fff"/><circle cx="146.5" cy="113" r="2.6" fill="#fff"/>');
    o.push('<path d="M121,123 C125,130 125,134 119,137" fill="none" stroke="' + C.skinD + '" stroke-width="2.6" stroke-linecap="round"/>');
    o.push('<path d="M92,143 C90,146 90,149 92,152" fill="none" stroke="' + C.skinD + '" stroke-width="2.2" stroke-linecap="round"/><path d="M148,143 C150,146 150,149 148,152" fill="none" stroke="' + C.skinD + '" stroke-width="2.2" stroke-linecap="round"/>');
  }
  o.push('<path d="M97,144 C105,163 135,163 143,144 C131,149 109,149 97,144 Z" fill="' + C.mouth + '"/>');
  if (!small) o.push('<path d="M102,146.5 C113,150 127,150 138,146.5 C136,152 104,152 102,146.5 Z" fill="#fff"/>');
  /* hair: short sides, a side parting and a swept-up front */
  o.push('<path d="M56,112 C50,78 58,46 92,34 C116,25 150,26 170,38 C188,49 192,74 186,112 L180,110 C179,94 176,82 170,74 C150,82 124,84 100,77 C86,82 72,92 66,110 Z" fill="url(#' + p + 'hair)"' + ink + '/>');
  o.push('<path d="M70,62 C78,36 112,18 146,20 C168,22 182,32 184,46 C168,36 148,34 128,40 C108,46 88,56 70,62 Z" fill="url(#' + p + 'hair)"' + ink + '/>');
  if (!small) {
    o.push('<path d="M100,77 C110,64 124,56 140,52" fill="none" stroke="' + C.hairD + '" stroke-width="2.4" stroke-linecap="round" stroke-opacity=".8"/>');
    o.push('<path d="M128,40 C142,46 156,56 168,72" fill="none" stroke="' + C.hairD + '" stroke-width="2.2" stroke-linecap="round" stroke-opacity=".7"/>');
    o.push(hl('M86,46 C102,32 124,26 148,27', 6));
    o.push(hl('M70,92 C68,104 68,126 70,150', 5));
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">' + o.join('') + '</svg>';
}

async function main() {
  const args = process.argv.slice(2);
  fs.mkdirSync(OUT, { recursive: true });
  const full = svg(false), small = svg(true);
  fs.writeFileSync(path.join(OUT, 'head.svg'), full + '\n', 'utf8');
  fs.writeFileSync(path.join(OUT, 'head-small.svg'), small + '\n', 'utf8');
  if (args.includes('--svg-only')) return;
  const { raster } = require('./raster.cjs');
  const jobs = [];
  // floating button: 64 css px at 1x (the drawing fills the round button); the small drawing for a 40 px button
  for (const k of [1, 2, 3]) jobs.push({ svg: full, w: 64 * k, h: 64 * k, out: path.join(OUT, 'svg-raster', 'head@' + k + 'x') });
  for (const k of [1, 2, 3]) jobs.push({ svg: small, w: 40 * k, h: 40 * k, out: path.join(OUT, 'svg-raster', 'head-small@' + k + 'x') });
  const files = await raster(jobs);
  console.log('head (vector):', files.length, 'PNG and WebP files');
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
module.exports = { svg };
