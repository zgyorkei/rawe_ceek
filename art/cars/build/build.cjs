/* RW.CARS.DESIGN: writes the five self-contained proposal pages into art/proposals.
   Run: node art/cars/build/build.cjs (from the repository root) */
'use strict';
const fs = require('fs');
const path = require('path');
const app = require('./app.cjs');

const out = path.resolve(__dirname, '..', '..', 'proposals');
fs.mkdirSync(out, { recursive: true });
const files = [];
for (const s of app.STYLES) {
  const f = path.join(out, 'RW.CARS.DESIGN-' + s.file + '.html');
  fs.writeFileSync(f, app.stylePage(s.k), 'utf8');
  files.push(f);
}
const idx = path.join(out, 'RW.CARS.DESIGN.html');
fs.writeFileSync(idx, app.indexPage(), 'utf8');
files.push(idx);
for (const f of files) {
  const t = fs.readFileSync(f, 'utf8');
  const dash = /[–—]/.test(t);
  console.log(path.basename(f), Math.round(t.length / 1024) + ' KB', dash ? 'HAS EM/EN DASH' : 'no em/en dash');
}
