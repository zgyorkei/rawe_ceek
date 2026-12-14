// @ts-check
// RW.THEME.LIGHT.MAKE: the app in both themes, light (D "Overcast") and dark, at the PC window's size (1400 x 900) and a
// phone's (390 x 844): the month, the day sheet, the list and the champion window, and the series menu with the theme
// switch. Over the demo data (a development build opened with ?demo), in Edge launched by Playwright itself over a pipe:
// never a remote debugging port. Besides the pictures it checks, in each view:
// - no page error and no console error, and no sideways scroll;
// - each track outline drawn behind a tile is whole and in the middle of it (its line's box, left gap = right gap and
//   top gap = bottom gap, to 1.5 px);
// - the theme is on <html> before <body> exists, so the first paint has it (no flash of the other theme);
// - the switch: System follows the system's setting live, Light and Dark override it, a reload keeps the choice.
//
//   node docs/screens/theme-shots.mjs [the folder of playwright-core, when this repository does not have it installed]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '../..');
const PORT = 5297;
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = path.join(ROOT, 'docs/screens/RW.THEME.LIGHT.MAKE');
const pw = process.argv[2];
/** @type {typeof import('playwright-core')} */
const { chromium } = pw ? await import(pathToFileURL(path.join(pw, 'index.mjs')).href) : await import('playwright-core');
process.env.VITE_PUBLIC_ORIGIN ??= 'https://rawe-ceek.example';
const { createServer } = await import('vite');

fs.mkdirSync(OUT, { recursive: true });
const vite = await createServer({ root: ROOT, configFile: path.join(ROOT, 'vite.config.ts'), server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false }, logLevel: 'warn' });
await vite.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true });

/** @type {string[]} */
const errors = [];
/** @type {{ shot: string, theme: string, size: string, view: string, outlines: number, offCentre: string[], overflow: boolean }[]} */
const shots = [];
/** @type {Record<string, unknown>} */
const checks = {};

// the first time the page has a data-theme, and whether <body> existed yet
const FIRST_THEME = () => {
  /** @type {any} */ (window).__firstTheme = null;
  new MutationObserver((_, obs) => {
    const t = document.documentElement.dataset.theme;
    if (t) {
      /** @type {any} */ (window).__firstTheme = { theme: t, bodyYet: document.body !== null };
      obs.disconnect();
    }
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-theme'] });
};

/** @param {import('playwright-core').Page} page */
async function measure(page) {
  return page.evaluate(() => {
    const off = [];
    let n = 0;
    for (const svg of document.querySelectorAll('.rw .bg .out')) {
      const tile = /** @type {HTMLElement} */ (svg.closest('.bg')).getBoundingClientRect();
      const line = /** @type {SVGPathElement} */ (svg.querySelector('path')).getBoundingClientRect();
      if (tile.width === 0 || tile.bottom < 0 || tile.top > innerHeight || getComputedStyle(svg).display === 'none') continue;
      n += 1;
      const g = { l: line.left - tile.left, r: tile.right - line.right, t: line.top - tile.top, b: tile.bottom - line.bottom };
      if (Math.min(g.l, g.r, g.t, g.b) < 0 || Math.abs(g.l - g.r) > 1.5 || Math.abs(g.t - g.b) > 1.5) off.push(Object.values(g).map((v) => v.toFixed(1)).join(' '));
    }
    return { outlines: n, offCentre: off, overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth };
  });
}

/** @param {import('playwright-core').Page} page @param {string} theme @param {string} size @param {string} view */
async function shot(page, theme, size, view) {
  await page.waitForTimeout(500);
  const name = `${theme}-${size}-${view}`;
  await page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: 'jpeg', quality: 72 });
  shots.push({ shot: `${name}.jpg`, theme, size, view, ...(await measure(page)) });
}

/** @param {'light' | 'dark'} theme @param {'pc' | 'phone'} size */
async function views(theme, size) {
  const phone = size === 'phone';
  const ctx = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1400, height: 900 },
    ...(phone ? { deviceScaleFactor: 2, isMobile: true, hasTouch: true } : {}),
    colorScheme: theme,
  });
  const page = await ctx.newPage();
  await page.addInitScript(FIRST_THEME);
  page.on('pageerror', (e) => errors.push(`${theme} ${size}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${theme} ${size} console: ${m.text()}`); });
  await page.goto(`${BASE}/?demo`);
  await page.waitForSelector('.rw .fab', { timeout: 60_000 });
  checks[`${theme}-${size}-first-paint`] = await page.evaluate(() => /** @type {any} */ (window).__firstTheme);
  await page.locator('.rw .seg button', { hasText: 'Month' }).click();
  await page.waitForSelector('.rw .month', { timeout: 30_000 });
  await shot(page, theme, size, '1-month');

  if (phone) await page.locator('.rw .go button').click();
  else await page.locator('.rw .cell.today .hd').click();
  await page.waitForSelector('.rw .pop .pbody', { timeout: 30_000 });
  await shot(page, theme, size, '2-day-sheet');
  await page.keyboard.press('Escape');

  await page.locator('.rw .seg button', { hasText: 'List' }).click();
  await page.waitForSelector('.rw .list', { timeout: 30_000 });
  await shot(page, theme, size, '3-list');

  await page.locator('.rw .fab').click();
  await page.waitForSelector('.rw .champ .ladder', { timeout: 30_000 });
  await shot(page, theme, size, '4-champion');
  await page.keyboard.press('Escape');
  await page.locator('.rw .champ .x').click().catch(() => undefined);

  if (phone) await page.locator('.rw .hb').click();
  await page.locator('.rw .theme').scrollIntoViewIfNeeded();
  await shot(page, theme, size, '5-menu-theme-switch');
  await ctx.close();
}

try {
  for (const theme of /** @type {const} */ (['light', 'dark'])) for (const size of /** @type {const} */ (['pc', 'phone'])) await views(theme, size);

  // the switch, on the PC window: System follows the system live; Light and Dark override it; a reload keeps it
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 }, colorScheme: 'dark' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`switch: ${e.message}`));
  await page.goto(`${BASE}/?demo`);
  await page.waitForSelector('.rw .theme', { timeout: 60_000 });
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
  /** The theme once it is `want` (the system's change reaches the page a moment later), or what it is after 3 s. @param {string} want */
  const settles = async (want) => {
    await page.waitForFunction((w) => document.documentElement.dataset.theme === w, want, { timeout: 3000 }).catch(() => undefined);
    return theme();
  };
  const pressed = () => page.locator('.rw .thm button[aria-pressed="true"]').innerText();
  /** @type {Record<string, unknown>} */
  const s = {};
  s.start = { theme: await theme(), pressed: await pressed() };
  await page.emulateMedia({ colorScheme: 'light' });
  s.systemTurnsLight = await settles('light');
  await page.locator('.rw .thm button', { hasText: 'Dark' }).click();
  s.darkOverride = await theme();
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.waitForTimeout(500);
  s.darkOverrideAfterSystemChanges = await theme();
  await page.locator('.rw .thm button', { hasText: 'Light' }).click();
  s.lightOverride = await theme();
  s.stored = await page.evaluate(() => JSON.parse(localStorage.getItem('rw.prefs.v1') ?? '{}').theme);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.reload();
  await page.waitForSelector('.rw .theme', { timeout: 60_000 });
  s.afterReload = { theme: await theme(), pressed: await pressed() };
  await page.locator('.rw .thm button', { hasText: 'System' }).click();
  s.backToSystem = await settles('dark');
  await page.emulateMedia({ colorScheme: 'light' });
  s.systemTurnsLightAgain = await settles('light');
  s.barColour = await page.evaluate(() => document.querySelector('meta[name="theme-color"]')?.getAttribute('content'));
  checks.switch = s;
  await ctx.close();
} finally {
  await browser.close();
  await vite.close();
}

const report = { errors, checks, shots };
fs.writeFileSync(path.join(OUT, 'report.json'), `${JSON.stringify(report, null, 1)}\n`);
console.log(JSON.stringify(report, null, 1));
const bad = errors.length > 0 || shots.some((x) => x.offCentre.length > 0 || x.overflow);
if (bad) process.exitCode = 1;
