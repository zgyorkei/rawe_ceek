/* RW.ART.FINAL point 1: the helmet icon (the user's pick, Icon 1 "classic profile") as SVG, and the PWA icon set
   made from it by the vector rasteriser: 48 to 512 px, maskable, apple-touch, favicon, the Windows .ico.
   Vector only, no Blender. Run (from the repository root): node art/final/build/icons.cjs */
'use strict';
const fs = require('fs');
const path = require('path');
const { raster } = require('./raster.cjs');
const { writeIco } = require('./ico.cjs');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const SRC = path.join(ROOT, 'art', 'proposals', 'icons');
const OUT = path.join(ROOT, 'art', 'final', 'icon');

const HELMET = 'M 112 350 C 96 236 168 124 288 120 C 388 117 436 196 428 276 L 424 334 C 422 362 404 378 376 380 L 150 386 C 128 386 114 372 112 350 Z';

/* the picked drawings, ids renamed so several can sit in one page */
const rd = (f) => fs.readFileSync(path.join(SRC, f), 'utf8').trim();
const full = rd('icon-1.svg');
const small = rd('icon-1-48.svg');
const maskable = rd('icon-1-maskable.svg');

/* helmet only, transparent (for the app bar and the About box): the full drawing without its background square */
const mark = full
  .replace(/<defs>.*?<\/defs>/, '')
  .replace(/<rect width="512" height="512" rx="112" fill="url\(#bg1f\)"\/>/, '')
  .replace(/c1f/g, 'c1k')
  .replace('viewBox="0 0 512 512"', 'viewBox="96 104 348 292"')
  .replace('width="512" height="512"', 'width="348" height="292"');

/* apple-touch: iOS rounds the corners itself, so the square is full bleed (the maskable drawing, no transparency) */
const apple = maskable.replace(/bg1m/g, 'bg1a').replace(/c1m/g, 'c1a');

const SVGS = {
  'helmet-icon.svg': full,
  'helmet-icon-small.svg': small,
  'helmet-icon-maskable.svg': maskable,
  'helmet-mark.svg': mark,
  'apple-touch-icon.svg': apple,
  'favicon.svg': small.replace(/bg1s/g, 'bg1v').replace(/c1s/g, 'c1v')
};

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  for (const [f, s] of Object.entries(SVGS)) {
    if (!s.includes('<svg')) throw new Error(f + ' is not an SVG');
    fs.writeFileSync(path.join(OUT, f), s + '\n', 'utf8');
  }
  const jobs = [];
  const P = (n) => path.join(OUT, 'png', n);
  // purpose "any": the small drawing up to 64 px (no number, thicker baby-blue line), the full one above
  for (const n of [48, 72, 96, 128, 144, 152, 192, 256, 384, 512]) jobs.push({ svg: n <= 64 ? small : full, w: n, h: n, out: P('icon-' + n), formats: ['png'] });
  for (const n of [192, 512]) jobs.push({ svg: maskable, w: n, h: n, out: P('icon-maskable-' + n), formats: ['png'] });
  jobs.push({ svg: apple, w: 180, h: 180, out: P('apple-touch-icon'), formats: ['png'] });
  for (const n of [16, 32]) jobs.push({ svg: small, w: n, h: n, out: P('favicon-' + n), formats: ['png'] });
  // Windows .ico layers (the desktop app) and the favicon.ico layers
  const icoSizes = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256];
  for (const n of icoSizes) jobs.push({ svg: n <= 64 ? small : full, w: n, h: n, out: path.join(OUT, '.ico-layers', 'l-' + n), formats: ['png'] });
  const files = await raster(jobs, { log: true });
  const layer = (n) => ({ size: n, png: fs.readFileSync(path.join(OUT, '.ico-layers', 'l-' + n + '.png')) });
  writeIco(path.join(OUT, 'rawe-ceek.ico'), icoSizes.map(layer));
  writeIco(path.join(OUT, 'favicon.ico'), [16, 32, 48].map(layer));
  fs.rmSync(path.join(OUT, '.ico-layers'), { recursive: true, force: true });
  // a manifest fragment the app can paste in
  const manifest = {
    icons: [
      ...[48, 72, 96, 128, 144, 152, 192, 256, 384, 512].map((n) => ({ src: 'icons/icon-' + n + '.png', sizes: n + 'x' + n, type: 'image/png', purpose: 'any' })),
      { src: 'icons/helmet-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
      ...[192, 512].map((n) => ({ src: 'icons/icon-maskable-' + n + '.png', sizes: n + 'x' + n, type: 'image/png', purpose: 'maskable' }))
    ]
  };
  fs.writeFileSync(path.join(OUT, 'manifest-icons.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log('icons:', files.length, 'PNG files, 2 .ico files,', Object.keys(SVGS).length, 'SVG files');
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
module.exports = { SVGS, HELMET };
