// @ts-check
// RW.THEME.LIGHT.MAKE: how each track outline of src/art/circuits.json sits in its own viewBox. Each outline is drawn
// one user unit to one pixel in Edge (launched by Playwright itself, over a pipe: never a remote debugging port), and
// its track line's box (the path with its transform) is measured against the viewBox: the four margins, in percent of
// the viewBox's width or height. A line past the viewBox is cut at that side; uneven margins put it off centre.
//
//   node docs/screens/outline-fit.mjs [the folder of playwright-core, when this repository does not have it installed]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '../..');
const pw = process.argv[2];
/** @type {typeof import('playwright-core')} */
const { chromium } = pw ? await import(pathToFileURL(path.join(pw, 'index.mjs')).href) : await import('playwright-core');
const { circuits } = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/art/circuits.json'), 'utf8'));

const esc = (/** @type {string} */ s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const svgs = Object.entries(circuits)
  .filter(([, c]) => c.outline)
  .map(([key, c]) => {
    const o = c.outline;
    const [, , w, h] = o.viewBox.split(/\s+/).map(Number);
    const t = o.transform ? ` transform="${esc(o.transform)}"` : '';
    return `<svg data-key="${key}" viewBox="${esc(o.viewBox)}" width="${w}" height="${h}" style="display:block;overflow:visible"><path d="${esc(o.d)}"${t} fill="none" stroke="none"/></svg>`;
  })
  .join('\n');

const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const page = await browser.newPage();
  await page.setContent(`<!doctype html><body style="margin:0">${svgs}</body>`);
  const rows = await page.$$eval('svg', (list) =>
    list.map((svg) => {
      const s = svg.getBoundingClientRect();
      const p = /** @type {SVGPathElement} */ (svg.querySelector('path')).getBoundingClientRect();
      const pct = (/** @type {number} */ a, /** @type {number} */ b) => Math.round((a / b) * 1000) / 10;
      return {
        key: svg.dataset.key,
        left: pct(p.left - s.left, s.width),
        right: pct(s.right - p.right, s.width),
        top: pct(p.top - s.top, s.height),
        bottom: pct(s.bottom - p.bottom, s.height),
      };
    }),
  );
  const cut = rows.filter((r) => Math.min(r.left, r.right, r.top, r.bottom) < 0);
  const off = rows.filter((r) => Math.abs(r.left - r.right) > 2 || Math.abs(r.top - r.bottom) > 2);
  console.log(JSON.stringify({ outlines: rows.length, cut: cut.length, offCentre: off.length, rows }, null, 1));
} finally {
  await browser.close();
}
