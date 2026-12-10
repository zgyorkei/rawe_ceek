/* RW.ART.FINAL rasteriser: SVG (or a PNG render) to transparent PNG and WebP at given pixel sizes.
   Playwright starts Edge itself and talks over a pipe (no remote debugging port).
   raster(jobs): job = { svg: '<svg...>' | png: '<file.png>', w, h, out: '<path without extension>', formats: ['png','webp'], bg?: '#rrggbb' }
   Returns the written files. */
'use strict';
const fs = require('fs');
const path = require('path');

function loadPlaywright() {
  const tries = [process.env.RW_PLAYWRIGHT_CORE, 'playwright-core', 'C:/git_accenture/ai-project-hub/node_modules/playwright-core'];
  for (const t of tries) {
    if (!t) continue;
    try { return require(t); } catch (e) { /* next */ }
  }
  throw new Error('playwright-core not found: set RW_PLAYWRIGHT_CORE to its folder');
}

/* sets the root <svg> width and height so the browser draws the vector at the target size */
function sized(svg, w, h) {
  return svg.replace(/<svg\b([^>]*)>/, (m, a) => {
    a = a.replace(/\s(width|height)="[^"]*"/g, '');
    return '<svg' + a + ' width="' + w + '" height="' + h + '">';
  });
}

async function raster(jobs, opts) {
  opts = opts || {};
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ channel: 'msedge' });
  const page = await browser.newPage();
  await page.setContent('<!doctype html><meta charset="utf-8"><body></body>');
  const written = [];
  try {
    for (const j of jobs) {
      const formats = j.formats || ['png', 'webp'];
      let src;
      if (j.svg) src = 'data:image/svg+xml;base64,' + Buffer.from(sized(j.svg, j.w, j.h), 'utf8').toString('base64');
      else src = 'data:image/png;base64,' + fs.readFileSync(j.png).toString('base64');
      const res = await page.evaluate(async ({ src, w, h, formats, bg, q }) => {
        const img = new Image();
        img.decoding = 'sync';
        await new Promise((ok, bad) => { img.onload = ok; img.onerror = () => bad(new Error('image did not load')); img.src = src; });
        const out = {};
        // step down by halves for big reductions of a bitmap, so the result stays sharp and clean
        let cur = img, cw = img.naturalWidth, ch = img.naturalHeight;
        const isBitmap = src.startsWith('data:image/png');
        if (isBitmap) {
          while (cw / 2 >= w * 1.0001 && ch / 2 >= h * 1.0001) {
            const c = document.createElement('canvas');
            c.width = Math.round(cw / 2); c.height = Math.round(ch / 2);
            const x = c.getContext('2d');
            x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
            x.drawImage(cur, 0, 0, c.width, c.height);
            cur = c; cw = c.width; ch = c.height;
          }
        }
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const x = c.getContext('2d');
        if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
        x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
        x.drawImage(cur, 0, 0, w, h);
        for (const f of formats) out[f] = c.toDataURL(f === 'png' ? 'image/png' : 'image/webp', f === 'webp' ? q : undefined);
        return out;
      }, { src, w: j.w, h: j.h, formats, bg: j.bg || null, q: j.quality || 0.9 });
      fs.mkdirSync(path.dirname(j.out), { recursive: true });
      for (const f of formats) {
        const b64 = res[f].split(',')[1];
        const file = j.out + '.' + f;
        fs.writeFileSync(file, Buffer.from(b64, 'base64'));
        written.push(file);
      }
      if (opts.log) console.log('raster', path.basename(j.out), j.w + 'x' + j.h, formats.join('+'));
    }
  } finally {
    await browser.close();
  }
  return written;
}

/* a full-page screenshot of an HTML file (for checking a page) */
async function shot(file, png, width) {
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ channel: 'msedge' });
  try {
    const page = await browser.newPage({ viewport: { width: width || 1400, height: 900 } });
    const errs = [];
    page.on('pageerror', (e) => errs.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await page.goto('file:///' + path.resolve(file).replace(/\\/g, '/'));
    await page.waitForTimeout(300);
    await page.screenshot({ path: png, fullPage: true });
    return errs;
  } finally {
    await browser.close();
  }
}

module.exports = { raster, shot, sized };
