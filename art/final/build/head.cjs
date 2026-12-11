/* RW.ART.FINAL point 3 (vector), remade in RW.ART.FINAL.FIX2: Charles Leclerc's head for the floating button, as a
   LEGO-style minifigure. The user, 11 Dec, on FIX1's head: "it is overcomplicated at this point, trying to be too
   realistic, go for a more lego look". So no realistic detail: the plain minifigure head (a short cylinder with
   rounded edges and the neck below) in one flat skin fill with one soft plastic highlight, a face as a toy print
   (solid black eyes with a small white dot, simple brow strokes, a simple smile line), the hair as one moulded
   plastic piece (a few big forms, one glossy highlight), the minifigure torso and arms in the race suit. Leclerc is
   carried by a few strong cues only: the reddish-brown hair piece swept up into a quiff with a fringe lock, and his
   helmet colours from the logo on the suit (Monaco red #CE1126, a white collar, baby-blue #89CFF0 piping, the 16).
   Flat colours and the logo's line language (the thin #050B16 outline at 55 %). No LEGO logo, no wordmark, no
   sponsor mark.
   Three face prints (VARIANTS); CHOSEN is the one head.svg and the 3D head use, the others are kept in
   art/final/head/variants so another can be picked by changing CHOSEN and running this again.
   Run (from the repository root): node art/final/build/head.cjs [--svg-only] */
'use strict';
const fs = require('fs');
const path = require('path');
const { DIG } = require('./cars-geom.cjs');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const OUT = path.join(ROOT, 'art', 'final', 'head');
const INK = '#050B16';

const C = {
  skin: '#F2C9A2', hair: '#73351C', print: '#151414', brow: '#241611',
  red: '#CE1126', white: '#F5F5F5', blue: '#89CFF0', visor: '#14161A'
};

const VARIANTS = {
  a: { name: 'classic', title: 'A. Classic print', text: 'solid black eyes with a white dot, two level brow strokes, one smile line' },
  b: { name: 'grin', title: 'B. Grin print', text: 'the same eyes, the right brow raised, an open grin with a row of teeth' },
  c: { name: 'helmet', title: 'C. Helmet on', text: 'his helmet in the logo colours over the head, the visor up, only the eyes and brows show' }
};
const CHOSEN = 'a';

/* the minifigure head, front view: a short cylinder with rounded edges; the bottom edge bows a little (seen from
   slightly above). 1 unit of the 3D head (art/final/build/head-3d.py) = 52 px here: x 68..172 is the diameter. */
const HEAD = 'M68,84 C68,76 74,70 82,70 L158,70 C166,70 172,76 172,84 L172,158 C172,166 168,170 160,171 ' +
  'C148,172.6 134,173.4 120,173.4 C106,173.4 92,172.6 80,171 C72,170 68,166 68,158 Z';
const NECK = 'M98,168 L142,168 L142,190 L98,190 Z';
/* the minifigure torso (a trapezoid) and the two arms behind its edges */
const TORSO = 'M64,188 C64,185.6 66,184 69,184 L171,184 C174,184 176,185.6 176,188 L186,240 L54,240 Z';
const ARM_L = 'M72,196 C60,189 45,192 39,205 C35,215 33,228 31,240 L64,240 Z';
const ARM_R = 'M168,196 C180,189 195,192 201,205 C205,215 207,228 209,240 L176,240 Z';
/* the moulded hair piece: short at the sides, swept up into a quiff on his left (the viewer's right), a fringe lock
   falling onto the forehead on his right */
const HAIR = 'M64,124 C61,112 60,98 61,86 C61,62 74,44 96,36 C110,30 124,28 136,29 C148,22 166,21 178,31 ' +
  'C187,39 187,52 182,60 C181,70 180,80 179,90 C178,102 178,114 176,124 C172,124 170,120 169,114 ' +
  'C168,106 164,100 156,98 C150,97 144,97.5 139,99 C130,103 118,109 100,112 C104,107 104,102 99,99.5 ' +
  'C91,97 82,99 77,102 C73,106 71.5,112 71,118 C70.5,121 68,124 64,124 Z';
/* the helmet (variant C), front view, and its visor opening */
const HELMET = 'M52,138 C50,78 80,38 120,37 C160,38 190,78 188,138 C188,166 180,181 162,183 L78,183 C60,181 52,166 52,138 Z';
const OPENING = 'M80,112 C80,107 84,104 90,104 L150,104 C156,104 160,107 160,112 L160,140 C160,145 156,148 150,148 L90,148 C84,148 80,145 80,140 Z';

const line = (d, c, w, op) => '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"' + (op ? ' stroke-opacity="' + op + '"' : '') + '/>';

/* the face print, flat, no outline (a toy print has none) */
function face(v, small) {
  const o = [];
  const bw = small ? 6.5 : 4.2;
  if (v === 'b') {
    o.push(line('M91,117 C96,114.2 103,113.6 109,115.6', C.brow, bw));
    o.push(line('M131,113.4 C137,110.4 144,109.6 150,111.2', C.brow, bw));
  } else {
    o.push(line('M91,116 C96,113.2 103,112.6 109,114.2', C.brow, bw));
    o.push(line('M131,114.2 C137,112.6 144,113.2 149,116', C.brow, bw));
  }
  const rx = small ? 6.6 : 5.2, ry = small ? 8.2 : 6.6;
  o.push('<ellipse cx="100" cy="129" rx="' + rx + '" ry="' + ry + '" fill="' + C.print + '"/><ellipse cx="140" cy="129" rx="' + rx + '" ry="' + ry + '" fill="' + C.print + '"/>');
  if (!small) o.push('<circle cx="101.9" cy="126.4" r="1.75" fill="#fff"/><circle cx="141.9" cy="126.4" r="1.75" fill="#fff"/>');
  if (v === 'a') o.push(line('M105,149 C112,156 128,156 135,149', C.print, small ? 5.2 : 3.4));
  if (v === 'b') {
    o.push('<path d="M103,146 C112,149 128,149 137,145 C135,156 128,162 120,162 C111,162 105,156 103,146 Z" fill="' + C.print + '"/>');
    o.push('<path d="M105.6,147.7 C113,150 127,150 134.6,146.9 L133.7,150.8 C126,152.8 114,152.8 106.5,151.2 Z" fill="#fff"/>');
  }
  return o.join('');
}

/* the race suit print on the torso: the white collar, the baby-blue piping and the 16 */
function suitPrint(small) {
  const o = [];
  o.push('<path d="M92,184 L148,184 C146,194 134,200 120,200 C106,200 94,194 92,184 Z" fill="' + C.white + '"/>');
  o.push(line('M70,210 C92,203 148,203 170,210', C.blue, small ? 6 : 4));
  if (!small) {
    const k = 0.25, adv = 46;
    o.push('<g fill="none" stroke="' + C.white + '" stroke-width="' + (2.6 / k).toFixed(1) + '" stroke-linecap="round" stroke-linejoin="round">' +
      ['1', '6'].map((ch, i) => '<path d="' + DIG[ch] + '" transform="translate(' + (140 + i * adv * k).toFixed(1) + ' 216) scale(' + k + ')"/>').join('') + '</g>');
  }
  return o.join('');
}

function svg(small, v) {
  v = v || CHOSEN;
  const p = (small ? 'hs-' : 'h-') + v + '-';
  const sw = small ? 5 : 3;
  const ink = ' stroke="' + INK + '" stroke-opacity=".55" stroke-width="' + sw + '" stroke-linejoin="round"';
  const o = [];
  o.push('<defs><clipPath id="' + p + 'torso"><path d="' + TORSO + '"/></clipPath><clipPath id="' + p + 'helmet"><path d="' + HELMET + '"/></clipPath></defs>');
  /* the arms, the torso with its suit print, the neck */
  o.push('<path d="' + ARM_L + '" fill="' + C.red + '"' + ink + '/><path d="' + ARM_R + '" fill="' + C.red + '"' + ink + '/>');
  o.push('<path d="' + NECK + '" fill="' + C.skin + '"' + ink + '/>');
  o.push('<path d="' + TORSO + '" fill="' + C.red + '"/>');
  o.push('<g clip-path="url(#' + p + 'torso)">' + suitPrint(small) + '</g>');
  o.push('<path d="' + TORSO + '" fill="none"' + ink + '/>');
  /* the head: one flat fill, one soft plastic highlight down the left of the cylinder */
  o.push('<path d="' + HEAD + '" fill="' + C.skin + '"' + ink + '/>');
  o.push(line('M79,108 L79,156', '#fff', small ? 8 : 6, '.28'));
  if (v === 'c') {
    /* the helmet: red, a white chin bar with the baby-blue stripe, the visor up; the face shows in the opening */
    o.push('<g clip-path="url(#' + p + 'helmet)"><rect x="40" y="20" width="160" height="170" fill="' + C.red + '"/>' +
      '<path d="M40,152 C80,147 160,147 200,152 L200,190 L40,190 Z" fill="' + C.white + '"/>' +
      line('M40,164 C80,159 160,159 200,164', C.blue, small ? 7 : 5) + '</g>');
    o.push('<path d="' + HELMET + '" fill="none"' + ink + '/>');
    o.push('<path d="' + OPENING + '" fill="' + C.skin + '"' + ink + '/>');
    o.push(face('a', small).replace(/<path d="M105,149[^>]*\/>/, ''));
    o.push('<path d="M74,104 C74,92 86,86 98,86 L142,86 C154,86 166,92 166,104 Z" fill="' + C.visor + '"' + ink + '/>');
    if (!small) o.push(line('M68,70 C78,52 96,42 116,40', '#fff', 6, '.34'));
  } else {
    o.push(face(v, small));
    /* the hair piece: one smooth shape, one form line where the quiff sweeps up, one glossy highlight */
    o.push('<path d="' + HAIR + '" fill="' + C.hair + '"' + ink + '/>');
    if (!small) o.push(line('M139,99 C141,84 148,68 164,54', INK, 2.4, '.4'));
    o.push(line(small ? 'M76,70 C84,54 98,45 114,42' : 'M75,72 C82,56 96,46 113,42', '#fff', small ? 8 : 6, '.38'));
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">' + o.join('') + '</svg>';
}

/* the print alone (the face and the suit print, transparent elsewhere), in the same 240 frame: the decal texture of
   the 3D head, laid on by a front projection (art/final/build/head-3d.py) */
function printSvg(v) {
  v = v || CHOSEN;
  if (v === 'c') v = 'a';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240"><defs><clipPath id="pt"><path d="' + TORSO + '"/></clipPath></defs>' +
    face(v, false) + '<g clip-path="url(#pt)">' + suitPrint(false) + '</g></svg>';
}

async function main() {
  const args = process.argv.slice(2);
  fs.mkdirSync(path.join(OUT, 'variants'), { recursive: true });
  const full = svg(false), small = svg(true);
  fs.writeFileSync(path.join(OUT, 'head.svg'), full + '\n', 'utf8');
  fs.writeFileSync(path.join(OUT, 'head-small.svg'), small + '\n', 'utf8');
  for (const [v, d] of Object.entries(VARIANTS)) {
    fs.writeFileSync(path.join(OUT, 'variants', 'head-' + v + '-' + d.name + '.svg'), svg(false, v) + '\n', 'utf8');
    fs.writeFileSync(path.join(OUT, 'variants', 'head-' + v + '-' + d.name + '-small.svg'), svg(true, v) + '\n', 'utf8');
  }
  if (args.includes('--svg-only')) return;
  const { raster } = require('./raster.cjs');
  const jobs = [];
  // floating button: 64 css px at 1x (the drawing fills the round button); the small drawing for a 40 px button
  for (const k of [1, 2, 3]) jobs.push({ svg: full, w: 64 * k, h: 64 * k, out: path.join(OUT, 'svg-raster', 'head@' + k + 'x') });
  for (const k of [1, 2, 3]) jobs.push({ svg: small, w: 40 * k, h: 40 * k, out: path.join(OUT, 'svg-raster', 'head-small@' + k + 'x') });
  // the decal texture for the 3D head (8 px per unit of the 240 frame)
  jobs.push({ svg: printSvg(), w: 1920, h: 1920, out: path.join(ROOT, 'art', 'final', 'render', 'head-print'), formats: ['png'] });
  const files = await raster(jobs);
  console.log('head (vector):', files.length, 'PNG and WebP files; variants', Object.keys(VARIANTS).join(', '), 'chosen', CHOSEN);
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
module.exports = { svg, printSvg, VARIANTS, CHOSEN };
