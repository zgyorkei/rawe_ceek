// @ts-check
// RW.FONT.F1-LIKE.CHOICES: captures the real DOM of the calendar (the month, the race weekend card and the results sheet) from the
// running app over its demo data, at a PC and a phone width, so the four proposal pages can show the real markup and the real
// stylesheet in each candidate font. Nothing of the app is changed. The DOM is the dark look (the light look is the same markup
// under the light tokens, which build.mjs switches on with data-look). Every <img> is inlined as a data URI, so a page needs no
// outside file. Edge is launched by Playwright itself, over a pipe: never a remote debugging port.
//
//   node capture.mjs <the app's folder, with node_modules> <the folder of playwright-core> <out folder> [shots folder]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [appRoot, pw, outDir, shotsDir] = process.argv.slice(2);
if (!appRoot || !pw || !outDir) { console.error('usage: node capture.mjs <app folder> <playwright-core folder> <out folder> [shots folder]'); process.exit(2); }
const { chromium } = await import(pathToFileURL(path.join(pw, 'index.mjs')).href);
process.env.VITE_PUBLIC_ORIGIN ??= 'https://rawe-ceek.example';
const { createServer } = await import(pathToFileURL(path.join(appRoot, 'node_modules/vite/dist/node/index.js')).href);

const PORT = 5293;
const BASE = `http://127.0.0.1:${PORT}`;
fs.mkdirSync(outDir, { recursive: true });
if (shotsDir) fs.mkdirSync(shotsDir, { recursive: true });
const vite = await createServer({ root: appRoot, configFile: path.join(appRoot, 'vite.config.ts'), server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false }, logLevel: 'warn' });
await vite.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true });

const SIZES = {
  pc: { viewport: { width: 1280, height: 780 } },
  phone: { viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};
// a clock for each scene: the demo's own month (no pin) has finished sessions for the results; January 2027 has Mexico City
const SCENES = { nov: null, jan: '2027-01-16T12:00:00Z', feb: '2027-02-08T12:00:00Z' };
const PLAN = [['nov', 'month'], ['jan', 'month'], ['feb', 'month'], ['nov', 'weekend'], ['jan', 'weekend'], ['nov', 'results']];

// the root's markup with every picture inlined as a data URI (srcset dropped: one picture is enough for a proposal)
const SNAP = async () => {
  const root = /** @type {HTMLElement} */ (document.querySelector('.rw'));
  const clone = /** @type {HTMLElement} */ (root.cloneNode(true));
  const live = [...root.querySelectorAll('img')];
  const cl = [...clone.querySelectorAll('img')];
  for (let i = 0; i < live.length; i++) {
    const src = live[i].currentSrc || live[i].src;
    try {
      const r = await fetch(src);
      const b = await r.blob();
      const uri = await new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); });
      cl[i].setAttribute('src', /** @type {string} */ (uri));
      cl[i].removeAttribute('srcset');
      cl[i].removeAttribute('loading');
    } catch { /* keep the src */ }
  }
  return { html: clone.outerHTML, attrs: Object.fromEntries([...root.attributes].map((a) => [a.name, a.value])), w: root.getBoundingClientRect().width, h: root.getBoundingClientRect().height };
};

const errors = [];
const index = [];
try {
  for (const [size, opts] of Object.entries(SIZES)) {
    const narrow = opts.viewport.width < 860;
    for (const [sceneId, view] of PLAN) {
      const at = SCENES[/** @type {keyof typeof SCENES} */ (sceneId)];
      const ctx = await browser.newContext(opts);
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(`${size} ${sceneId} ${view}: ${e.message}`));
      await page.goto(`${BASE}/?demo${at ? `&at=${at}` : ''}`, { waitUntil: 'domcontentloaded', timeout: 180_000 });
      await page.waitForSelector('.rw .fab', { timeout: 180_000 });
      const seg = (/** @type {string} */ t) => page.locator('.rw .seg button', { hasText: t }).first().click();
      let ok = true;
      if (view === 'month') {
        await seg('Month');
        await page.waitForSelector('.rw .month', { timeout: 30_000 });
        if (narrow) await page.locator('.rw .daycard .cell.card').scrollIntoViewIfNeeded().catch(() => {});
      } else if (view === 'weekend') {
        await seg('Weekend');
        await page.waitForSelector('.rw .wcard', { timeout: 30_000 });
      } else if (view === 'results') {
        await seg('Month');
        await page.waitForSelector('.rw .month', { timeout: 30_000 });
        const rb = page.locator('.rw button.rb.final, .rw button.rb.prov').first();
        if (narrow) {
          const days = page.locator('.rw .month.narrow .cc.ev');
          for (let i = 0; i < (await days.count()) && (await rb.count()) === 0; i++) await days.nth(i).click();
        }
        if ((await rb.count()) === 0) ok = false;
        else { await rb.click(); await page.waitForSelector('.rw .pop .pbody .rt, .rw .pop .pbody table', { timeout: 30_000 }).catch(() => {}); }
      }
      if (ok) {
        await page.waitForTimeout(600);
        const snap = await page.evaluate(SNAP);
        const name = `${size}-${sceneId}-${view}`;
        fs.writeFileSync(path.join(outDir, `${name}.json`), JSON.stringify({ name, size, scene: sceneId, view, viewport: opts.viewport, ...snap }));
        if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `${name}.jpg`), type: 'jpeg', quality: 70 });
        index.push({ name, w: Math.round(snap.w), h: Math.round(snap.h), bytes: snap.html.length });
      } else console.log(`skipped ${size} ${sceneId} ${view}: nothing to open`);
      await ctx.close();
    }
  }
} finally {
  await browser.close();
  await vite.close();
}
fs.writeFileSync(path.join(outDir, 'index.json'), JSON.stringify(index, null, 1));
console.log(JSON.stringify({ errors, captured: index }, null, 1));
