/* RW.ART.FINAL: turns the Blender renders (art/final/render: the cars made by art/blender/final.py, the head by
   art/final/build/head-3d.py) into transparent PNG and WebP at 1x, 2x and 3x: the three-quarter car views for the
   weekend card header and the 3D head for the floating button.
   Run (from the repository root): node art/final/build/renders.cjs [--only head|cars] */
'use strict';
const fs = require('fs');
const path = require('path');
const { raster } = require('./raster.cjs');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const SRC = path.join(ROOT, 'art', 'final', 'render');
const CARS = ['f1', 'f2', 'f3', 'f1a', 'fe', 'wec50', 'wec51'];

async function main() {
  const jobs = [];
  const i = process.argv.indexOf('--only');
  const only = i > 0 ? process.argv[i + 1] : '';
  for (const id of only === 'head' ? [] : CARS) {
    const png = path.join(SRC, id + '-3q.png');
    if (!fs.existsSync(png)) { console.log('missing render', png); continue; }
    for (const k of [1, 2, 3]) jobs.push({ png, w: 400 * k, h: 200 * k, out: path.join(ROOT, 'art', 'final', 'cars', '3q', id + '-3q@' + k + 'x'), quality: 0.9 });
  }
  const head = path.join(SRC, 'head-3d.png');
  if (only !== 'cars' && fs.existsSync(head)) for (const k of [1, 2, 3]) jobs.push({ png: head, w: 64 * k, h: 64 * k, out: path.join(ROOT, 'art', 'final', 'head', '3d', 'head-3d@' + k + 'x'), quality: 0.92 });
  const files = await raster(jobs);
  console.log('renders:', files.length, 'PNG and WebP files');
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
