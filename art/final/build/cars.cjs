/* RW.ART.FINAL point 2 (side profiles): writes the final car drawings as SVG (a full drawing and a small one
   for the folded rail and the day cells) and rasterises them to transparent PNG and WebP at 1x, 2x and 3x.
   Run (from the repository root): node art/final/build/cars.cjs [--svg-only] [--preview <file.html>] */
'use strict';
const fs = require('fs');
const path = require('path');
const geom = require('./cars-geom.cjs');
const paint = require('./cars-paint.cjs');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const OUT = path.join(ROOT, 'art', 'final', 'cars');

/* the app's sizes (RW.CARS.DESIGN: 36 px day cell, 50 px folded rail, 94 px open rail; the weekend card tile) */
const SIZES = {
  side: 320,      // full drawing, 1x width in CSS px: weekend card tile, open menu
  'side-small': 96  // small drawing, 1x width: open and folded rail, day cells, session rows
};

function build() {
  const cars = geom.all();
  const out = {};
  for (const id of Object.keys(cars)) {
    out[id] = { full: paint.svg(id, cars[id], {}), small: paint.svg(id, cars[id], { small: true }), w: cars[id].W, h: cars[id].H };
  }
  return out;
}

async function main() {
  const args = process.argv.slice(2);
  const svgs = build();
  fs.mkdirSync(path.join(OUT, 'svg'), { recursive: true });
  for (const [id, s] of Object.entries(svgs)) {
    fs.writeFileSync(path.join(OUT, 'svg', id + '.svg'), s.full + '\n', 'utf8');
    fs.writeFileSync(path.join(OUT, 'svg', id + '-small.svg'), s.small + '\n', 'utf8');
  }
  const pv = args.indexOf('--preview');
  if (pv >= 0) {
    let h = '<!doctype html><meta charset="utf-8"><body style="margin:0;background:#0A1830;color:#cfd8e6;font:13px system-ui;padding:16px">';
    for (const [id, s] of Object.entries(svgs)) {
      h += '<div style="display:flex;gap:18px;align-items:flex-end;margin:0 0 14px"><div style="background:#12264a;border-radius:8px;padding:6px">' + s.full.replace(/width="\d+" height="\d+"/, 'width="' + s.w + '" height="' + s.h + '"') + '</div>' +
        '<div style="background:#12264a;border-radius:8px;padding:6px">' + s.small.replace(/width="\d+" height="\d+"/, 'width="94" height="' + Math.round(94 * s.h / s.w) + '"') + '</div>' +
        '<div style="background:#f2f2f2;border-radius:8px;padding:6px">' + s.full.replace(/width="\d+" height="\d+"/, 'width="240" height="' + Math.round(240 * s.h / s.w) + '"') + '</div><span>' + id + '</span></div>';
    }
    fs.writeFileSync(args[pv + 1], h, 'utf8');
    console.log('preview', args[pv + 1]);
  }
  if (args.includes('--svg-only')) return;
  const { raster } = require('./raster.cjs');
  const jobs = [];
  for (const [id, s] of Object.entries(svgs)) {
    for (const [kind, w1] of Object.entries(SIZES)) {
      const svg = kind === 'side' ? s.full : s.small;
      for (const k of [1, 2, 3]) {
        const w = w1 * k, h = Math.round((w * s.h) / s.w);
        jobs.push({ svg, w, h, out: path.join(OUT, kind, id + (kind === 'side' ? '' : '-small') + '@' + k + 'x'), formats: ['png', 'webp'] });
      }
    }
  }
  const files = await raster(jobs);
  console.log('cars:', Object.keys(svgs).length * 2, 'SVG files,', files.length, 'PNG and WebP files');
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
module.exports = { build, SIZES };
