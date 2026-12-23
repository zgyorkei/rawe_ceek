// @ts-check
// RW.PLACE-NAME.UNDER-FLAG: the place name (city and country) stands under the flag and over the date, in every view and at
// every width, and never wraps one letter a line. Screens at tablet landscape (1180 x 820), tablet portrait (820 x 1180),
// a PC window (1366 x 768) and a phone (390 x 844), over the demo data (a development build opened with ?demo, its clock
// pinned with &at=): January 2027 has Mexico City (Formula E), February 2027 has Austin and Miami, November 2026 (the
// demo's own month) has Las Vegas. Edge is launched by Playwright itself, over a pipe: never a remote debugging port.
// Besides the pictures it measures, on every flag + place header in the view:
// - the order: the flag's bottom is not below the place's top, and the place's bottom is not below the date's top;
// - the place never wraps inside a word (more lines in the country than words in it), and says whether it is cut short;
// - no sideways scroll.
//
//   node docs/screens/place-shots.mjs <before|after> [the folder of playwright-core, when this repository does not have it installed]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '../..');
const PORT = 5291;
const BASE = `http://127.0.0.1:${PORT}`;
const label = process.argv[2] ?? 'after';
const pw = process.argv[3];
/** @type {typeof import('playwright-core')} */
const { chromium } = pw ? await import(pathToFileURL(path.join(pw, 'index.mjs')).href) : await import('playwright-core');
process.env.VITE_PUBLIC_ORIGIN ??= 'https://rawe-ceek.example';
const { createServer } = await import('vite');

const OUT = path.join(ROOT, 'docs/screens/RW.PLACE-NAME.UNDER-FLAG');
fs.mkdirSync(OUT, { recursive: true });
const vite = await createServer({ root: ROOT, configFile: path.join(ROOT, 'vite.config.ts'), server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false }, logLevel: 'warn' });
await vite.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true });

const SIZES = {
  'tablet-landscape': { viewport: { width: 1180, height: 820 }, isMobile: true, hasTouch: true },
  'tablet-portrait': { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true },
  pc: { viewport: { width: 1366, height: 768 } },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};
const SCENES = {
  jan: { at: '2027-01-16T12:00:00Z', what: 'Mexico City' },
  feb: { at: '2027-02-08T12:00:00Z', what: 'Austin, Miami' },
  nov: { at: null, what: 'Las Vegas' },
};
// the "before" set is the month only (the bug is in the month's header), the "after" set is every view
const PLAN = label === 'before'
  ? [['jan', 'month'], ['feb', 'month']]
  : [['jan', 'month'], ['feb', 'month'], ['nov', 'month'], ['jan', 'weekend'], ['feb', 'list'], ['feb', 'daysheet'], ['nov', 'results']];

/** @type {string[]} */
const errors = [];
/** @type {string[]} */
const weather400 = [];
/** @type {unknown[]} */
const shots = [];

// what a flag + place header looks like: the order, and whether a word of the place is broken
const MEASURE = () => {
  const out = [];
  for (const loc of document.querySelectorAll('.rw .loc')) {
    const r = loc.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const box = loc.parentElement;
    const flag = box?.querySelector(':scope > .flag');
    // the date: the day number of a month cell, or the range / the day line the header's other rows end with
    const date = box?.querySelector(':scope > .dn, :scope > .wd, :scope > .pd') ?? box?.parentElement?.querySelector(':scope > .wd, :scope > .pd');
    const city = loc.querySelector('b');
    const country = loc.querySelector('em');
    if (!city || !country) continue;
    const lh = parseFloat(getComputedStyle(country).lineHeight) || parseFloat(getComputedStyle(country).fontSize) * 1.15;
    const lines = Math.round(country.getBoundingClientRect().height / lh);
    const words = (country.textContent ?? '').trim().split(/\s+/).length;
    const f = flag?.getBoundingClientRect();
    const d = date?.getBoundingClientRect();
    const rn = box?.querySelector(':scope > .rn')?.getBoundingClientRect();
    out.push({
      place: `${city.textContent}, ${country.textContent}`,
      width: Math.round(r.width),
      flagAbove: f ? f.bottom <= r.top + 0.5 : null,
      dateBelow: d ? d.top >= r.bottom - 0.5 : rn ? rn.top >= r.bottom - 0.5 : null,
      countryLines: lines,
      countryWords: words,
      brokenWord: lines > words,
      cut: country.scrollWidth > country.clientWidth + 1 || city.scrollWidth > city.clientWidth + 1,
      titled: loc.getAttribute('title'),
    });
  }
  return { places: out, overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth };
};

/** @param {import('playwright-core').Page} page @param {string} name @param {string} size */
async function shot(page, name, size) {
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.join(OUT, `${label}-${name}.jpg`), type: 'jpeg', quality: 80 });
  shots.push({ shot: `${label}-${name}.jpg`, size, ...(await page.evaluate(MEASURE)) });
}

try {
  for (const [size, opts] of Object.entries(SIZES)) {
    const narrow = opts.viewport.width < 860;
    for (const [sceneId, view] of PLAN) {
      const scene = SCENES[/** @type {keyof typeof SCENES} */ (sceneId)];
      const ctx = await browser.newContext(opts);
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(`${size} ${sceneId}: ${e.message}`));
      // the day sheet asks Open-Meteo for the weather of a date the pinned clock puts in 2027: the forecast API answers 400
      // for a date that far out, whatever the layout; counted apart, not as an error of this change
      page.on('response', (r) => { if (r.status() >= 400 && /open-meteo\.com/.test(r.url())) weather400.push(`${size} ${sceneId}: ${r.status()} ${new URL(r.url()).host}`); });
      page.on('console', (m) => { if (m.type() === 'error' && !/status of 400/.test(m.text())) errors.push(`${size} ${sceneId} console: ${m.text()}`); });
      await page.goto(`${BASE}/?demo${scene.at ? `&at=${scene.at}` : ''}`, { waitUntil: 'domcontentloaded', timeout: 180_000 });
      await page.waitForSelector('.rw .fab', { timeout: 180_000 });
      const name = `${size}-${sceneId}-${view}`;
      const seg = (/** @type {string} */ t) => page.locator('.rw .seg button', { hasText: t }).first().click();
      if (view === 'month') {
        await seg('Month');
        await page.waitForSelector('.rw .month', { timeout: 30_000 });
        if (narrow) await page.locator('.rw .daycard .cell.card').scrollIntoViewIfNeeded();
        else await page.locator('.rw .cell.ev').first().scrollIntoViewIfNeeded();
        await shot(page, name, size);
      } else if (view === 'weekend') {
        await seg('Weekend');
        await page.waitForSelector('.rw .wcard', { timeout: 30_000 });
        await shot(page, name, size);
      } else if (view === 'list') {
        await seg('List');
        await page.waitForSelector('.rw .list .lh', { timeout: 30_000 });
        await shot(page, name, size);
      } else if (view === 'daysheet') {
        await seg('Month');
        await page.waitForSelector('.rw .month', { timeout: 30_000 });
        if (narrow) await page.locator('.rw .go button').click();
        else await page.locator('.rw .cell.ev .hd').first().click();
        await page.waitForSelector('.rw .pop .pbody', { timeout: 30_000 });
        await shot(page, name, size);
      } else if (view === 'results') {
        await seg('Month');
        await page.waitForSelector('.rw .month', { timeout: 30_000 });
        // a session with a results control: November 2026, the demo's own month, has finished sessions; a month with none is skipped
        const rb = page.locator('.rw button.rb.final, .rw button.rb.prov').first();
        // the narrow month shows one day's card: walk the days with a flag until the card has a results button
        if (narrow) {
          const days = page.locator('.rw .month.narrow .cc.ev');
          for (let i = 0; i < (await days.count()) && (await rb.count()) === 0; i++) await days.nth(i).click();
        }
        if ((await rb.count()) === 0) { await ctx.close(); continue; }
        await rb.click();
        await page.waitForSelector('.rw .pop .pbody', { timeout: 30_000 });
        await shot(page, name, size);
      }
      await ctx.close();
    }
  }
} finally {
  await browser.close();
  await vite.close();
}

const bad = /** @type {any[]} */ (shots).filter((s) => s.overflow || s.places.some((p) => p.brokenWord || p.flagAbove === false || p.dateBelow === false));
const report = { label, errors, weather400, badShots: bad.map((s) => s.shot), shots };
fs.writeFileSync(path.join(OUT, `${label}-report.json`), `${JSON.stringify(report, null, 1)}\n`);
console.log(JSON.stringify({ label, errors, weather400: weather400.length, shots: shots.length, badShots: report.badShots }, null, 1));
if (label === 'after' && (errors.length || bad.length)) process.exitCode = 1;
