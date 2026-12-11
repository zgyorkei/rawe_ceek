/* RW.ART.FINAL point 3 (vector), remade in RW.ART.FINAL.FIX1: Charles Leclerc's head for the floating button.
   The user, 30 Nov: "for Charles' picture, check out the 77267 set for the minifigure design, copy the head from
   there"; 11 Dec: the earlier generic face "doesn't resemble Charles Leclerc". So the face follows the Charles
   Leclerc minifigure of LEGO set 77267 (Speed Champions Ferrari SF-26): reddish-brown tousled hair with locks
   flaring out at both sides and a fringe lock falling onto the forehead, dark brows set at a slight angle (the
   right one rising outwards), black eyes with a glint, a small closed smile with cheek lines, stubble on the upper
   lip and the chin. Redrawn in the logo's language (flat fills, soft gradients, the thin #050B16 outline at 55 %,
   white highlight strokes at 32 %), with his helmet colours from the logo on the race suit: Monaco red #CE1126,
   white, baby blue #89CFF0. No LEGO logo, no wordmark, no sponsor mark.
   Run (from the repository root): node art/final/build/head.cjs [--svg-only] */
'use strict';
const fs = require('fs');
const path = require('path');
const { DIG } = require('./cars-geom.cjs');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const OUT = path.join(ROOT, 'art', 'final', 'head');
const INK = '#050B16';

const C = {
  skinL: '#FBDDBD', skin: '#F2C9A2', skinD: '#CF9A72', skinS: '#B9805A',
  hair: '#7E3B24', hairL: '#A65A3B', hairD: '#4F2214',
  brow: '#3A1D11', eye: '#121316', mouth: '#4A211C', stubble: '#8C5A3E',
  red: '#CE1126', redL: '#E8394C', redD: '#8E0A1A', white: '#F5F5F5', blue: '#89CFF0', black: '#16181C'
};

/* the minifigure head (front view): a short cylinder seen face-on, slightly rounded corners */
const HEAD = 'M64,86 C64,74 72,68 84,68 L156,68 C168,68 176,74 176,86 L176,168 C176,178 170,184 160,185 C146,187 134,188 120,188 C106,188 94,187 80,185 C70,184 64,178 64,168 Z';
/* the hair piece: tousled, wider than the head, a lock flaring out on each side, a fringe lock on the forehead */
const HAIR = 'M66,126 C61,117 58,110 54,105 C47,106 39,104 31,97 C39,94 46,90 50,84 C46,70 52,54 66,46 ' +
  'C74,32 90,24 106,24 C114,18 124,16 132,21 C146,15 160,19 168,28 C180,31 189,40 192,52 ' +
  'C199,53 206,53 213,51 C209,62 201,71 194,78 C194,94 188,106 179,113 L177,126 ' +
  'C175,116 172,108 166,102 C157,98 148,99 141,96 C137,105 132,113 123,118 ' +
  'C125,109 121,102 113,99 C99,97 87,99 77,102 C71,108 69,116 67,126 Z';

function svg(small) {
  const p = small ? 'hs-' : 'h-';
  const sw = small ? 5 : 3;
  const ink = ' stroke="' + INK + '" stroke-opacity=".55" stroke-width="' + sw + '" stroke-linejoin="round"';
  const hl = (d, w) => '<path d="' + d + '" fill="none" stroke="#fff" stroke-opacity=".32" stroke-width="' + w + '" stroke-linecap="round"/>';
  const line = (d, c, w, op) => '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"' + (op ? ' stroke-opacity="' + op + '"' : '') + '/>';
  const o = [];
  o.push('<defs>' +
    '<linearGradient id="' + p + 'skin" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="' + C.skinD + '"/><stop offset=".28" stop-color="' + C.skinL + '"/><stop offset=".64" stop-color="' + C.skin + '"/><stop offset="1" stop-color="' + C.skinD + '"/></linearGradient>' +
    '<linearGradient id="' + p + 'neck" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#A9714F"/><stop offset=".4" stop-color="' + C.skinD + '"/><stop offset="1" stop-color="#9A6546"/></linearGradient>' +
    '<linearGradient id="' + p + 'hair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + C.hairL + '"/><stop offset=".5" stop-color="' + C.hair + '"/><stop offset="1" stop-color="' + C.hairD + '"/></linearGradient>' +
    '<linearGradient id="' + p + 'suit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + C.redL + '"/><stop offset=".45" stop-color="' + C.red + '"/><stop offset="1" stop-color="' + C.redD + '"/></linearGradient>' +
    '<radialGradient id="' + p + 'shine" cx=".32" cy=".3" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".32"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
    '<clipPath id="' + p + 'face"><path d="' + HEAD + '"/></clipPath>' +
    '</defs>');

  /* race suit in Ferrari red: shoulders, the white collar with its black edge, baby-blue piping, zip and the 16 */
  o.push('<path d="M28,240 C30,214 44,199 72,192 C92,187 104,186 120,186 C136,186 148,187 168,192 C196,199 210,214 212,240 Z" fill="url(#' + p + 'suit)"' + ink + '/>');
  if (!small) o.push(line('M44,216 C70,203 100,199 120,199 C140,199 170,203 196,216', C.blue, 3.5));
  o.push('<path d="M80,193 C96,187 108,185 120,185 C132,185 144,187 160,193 L154,208 C142,203 132,201 120,201 C108,201 98,203 86,208 Z" fill="' + C.white + '"' + ink + '/>');
  if (!small) {
    o.push(line('M86,204 C98,199 108,197 120,197 C132,197 142,199 154,204', C.black, 2.4));
    o.push(line('M120,208 L120,240', '#1E2026', 3));
    const k = 0.30, adv = 46;
    o.push('<g fill="none" stroke="' + C.white + '" stroke-width="' + (2.6 / k).toFixed(1) + '" stroke-linecap="round" stroke-linejoin="round">' +
      ['1', '6'].map((ch, i) => '<path d="' + DIG[ch] + '" transform="translate(' + (142 + i * adv * k).toFixed(1) + ' 216) scale(' + k + ')"/>').join('') + '</g>');
    o.push(hl('M54,216 C64,206 80,200 96,198', 5));
  }
  /* neck post */
  o.push('<path d="M100,176 L140,176 L140,192 C128,195 112,195 100,192 Z" fill="url(#' + p + 'neck)"' + ink + '/>');
  /* the head */
  o.push('<path d="' + HEAD + '" fill="url(#' + p + 'skin)"' + ink + '/>');
  o.push('<path d="' + HEAD + '" fill="url(#' + p + 'shine)"/>');

  /* face, clipped to the head */
  o.push('<g clip-path="url(#' + p + 'face)">');
  /* stubble: the upper lip and the chin, a soft tint with fine dots */
  o.push('<path d="M103,158 C108,152 114,151 120,152 C126,151 132,152 137,158 C131,157 126,157 120,158 C114,157 109,157 103,158 Z" fill="' + C.stubble + '" fill-opacity="' + (small ? '.38' : '.30') + '"/>');
  o.push('<path d="M104,171 C110,168 130,168 136,171 C136,180 129,186 120,186 C111,186 104,180 104,171 Z" fill="' + C.stubble + '" fill-opacity="' + (small ? '.30' : '.24') + '"/>');
  if (!small) {
    let dots = '';
    const dot = (x, y) => { dots += 'M' + x + ',' + y + 'h.01'; };
    for (const [x, y] of [[106, 156], [110, 154], [114, 154.5], [118, 154], [122, 154], [126, 154.5], [130, 154], [134, 156], [108, 157.5], [112, 156.5], [116, 156.5], [124, 156.5], [128, 156.5], [132, 157.5]]) dot(x, y);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 7 - (r > 1 ? 2 : 0); i++) dot(108 + (r > 1 ? 4 : 0) + i * 4.2 + (r % 2) * 2, 173 + r * 3.4);
    o.push('<path d="' + dots + '" fill="none" stroke="#5E3522" stroke-opacity=".5" stroke-width="1.8" stroke-linecap="round"/>');
  }
  /* cheek lines */
  o.push(line('M98,153 C96,157 96,161 98,165', C.skinS, small ? 3.2 : 2.2, '.8'));
  o.push(line('M142,153 C144,157 144,161 142,165', C.skinS, small ? 3.2 : 2.2, '.8'));
  /* brows: dark and level on the left, the right one rising outwards */
  o.push(line('M86,121 C93,118 101,118 109,121', C.brow, small ? 8 : 6));
  o.push(line('M131,122 C139,119 147,116.5 155,116', C.brow, small ? 8 : 6));
  /* eyes with a glint */
  o.push('<ellipse cx="98" cy="136" rx="' + (small ? 8 : 6.6) + '" ry="' + (small ? 9.5 : 8.2) + '" fill="' + C.eye + '"/><ellipse cx="142" cy="136" rx="' + (small ? 8 : 6.6) + '" ry="' + (small ? 9.5 : 8.2) + '" fill="' + C.eye + '"/>');
  if (!small) o.push('<circle cx="100.4" cy="132.4" r="2.3" fill="#fff"/><circle cx="144.4" cy="132.4" r="2.3" fill="#fff"/>');
  /* the small closed smile, the right corner a little higher */
  o.push(line('M108,163 C114,167.5 126,167.5 133,161', C.mouth, small ? 5 : 3.4));
  if (!small) o.push(line('M106.5,161.5 C107,163 107.6,163.6 108.6,163.8', C.mouth, 1.8, '.7'));
  o.push('</g>');

  /* hair */
  o.push('<path d="' + HAIR + '" fill="url(#' + p + 'hair)"' + ink + '/>');
  const lock = (d, w) => line(d, C.hairD, w, '.75');
  if (small) {
    o.push(lock('M123,118 C130,104 132,88 126,72', 4));
    o.push(lock('M141,96 C148,84 160,70 178,60', 3.6));
  } else {
    /* the waves of the swept locks: from the crown out to the two flicks and down to the fringe lock */
    o.push(lock('M141,96 C148,84 160,70 178,60', 2.4));
    o.push(lock('M123,118 C130,104 132,88 126,72 C122,62 120,52 124,40', 2.4));
    o.push(lock('M113,99 C110,88 104,78 92,72', 2.4));
    o.push(lock('M77,102 C70,94 62,90 50,88', 2.2));
    o.push(lock('M166,102 C176,92 186,80 200,64', 2.2));
    o.push(lock('M106,24 C110,36 108,48 100,58', 2.2));
    o.push(lock('M132,21 C142,30 152,36 164,40', 2.2));
    o.push(lock('M66,46 C76,50 84,58 86,68', 2.2));
    o.push(lock('M168,28 C168,40 164,48 156,54', 2.2));
    /* light on the top of the locks */
    o.push(hl('M72,46 C80,37 90,32 100,31', 5));
    o.push(hl('M114,26 C122,22 130,23 136,27', 4.5));
    o.push(hl('M148,26 C158,26 166,31 170,37', 4));
    o.push(hl('M131,82 C136,72 138,64 134,56', 4));
    o.push(hl('M71,130 C70,140 70,150 71,160', 5));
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
