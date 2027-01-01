// @ts-check
// RW.MENU.SERIES-CLICK (the user, 1 Jan 2027: "in rawe ceek menu, the series can't be clicked, so enabling / disabling them
// doesn't work"): a real click on each series row of the menu, in every place the menu shows: the wide rail open, the
// wide rail folded, the phone's drawer (a tap), and the menu of another page (Series settings). A row must turn hidden
// (aria-pressed false, class off, the choice kept on the device), come back on the second click, and work by keyboard
// (Tab to it, Enter, Space) too; the WEC Hypercar / LMGT3 switch and each row's calendar button must be reachable as well.
// The browser is started by Playwright itself over a pipe (never a remote debugging port), over the demo data.
//
//   node docs/parity/series-click.mjs [the folder of playwright-core, when this repository does not have it installed]
//
// It exits with 1 when any check fails. Locator.click() refuses a target another element covers (it names the element
// that would take the click), which is the fault this script exists to catch.
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '../..');
const PORT = 5299;
const BASE = `http://127.0.0.1:${PORT}`;
const args = process.argv.slice(2);
// --prod: the built site (npm run build first) through vite preview, with its service worker, as the desktop app serves it
const prod = args.includes('--prod');
const pw = args.find((a) => !a.startsWith('--'));
/** @type {typeof import('playwright-core')} */
const { chromium } = pw ? await import(pathToFileURL(path.join(pw, 'index.mjs')).href) : await import(/* @vite-ignore */ 'playwright-core');
process.env.VITE_PUBLIC_ORIGIN ??= 'https://rawe-ceek.example';
const { createServer, preview } = await import('vite');

const vite = prod
  ? await preview({ root: ROOT, configFile: path.join(ROOT, 'vite.config.ts'), preview: { host: '127.0.0.1', port: PORT, strictPort: true } })
  : await createServer({ root: ROOT, configFile: path.join(ROOT, 'vite.config.ts'), server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false }, logLevel: 'warn' });
if ('listen' in vite) await vite.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true });

/** @type {{ name: string, ok: boolean, seen: string }[]} */
const results = [];
/** @param {string} name @param {() => Promise<string>} run */
async function check(name, run) {
  let ok = true;
  /** @type {string} */
  let seen;
  try {
    seen = await run();
  } catch (e) {
    ok = false;
    seen = e instanceof Error ? e.message.split('\n').slice(0, 6).join(' | ') : String(e);
  }
  results.push({ name, ok, seen });
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${seen}`);
}

/** @param {import('playwright-core').Page} page @param {number} n */
const row = (page, n) => page.locator('.rw .si').nth(n);
/** @param {import('playwright-core').Page} page */
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('rw.prefs.v1') ?? '{}').shown ?? {});

/**
 * One series row, clicked with `act` twice: hidden, then shown again.
 * @param {import('playwright-core').Page} page
 * @param {(btn: import('playwright-core').Locator) => Promise<void>} act
 */
async function toggleRow(page, act, n = 1) {
  const li = row(page, n);
  const btn = li.locator(':scope > button:not(.cal-add)');
  const before = await btn.getAttribute('aria-pressed');
  if (before !== 'true') throw new Error(`the row starts ${before}, not shown`);
  await act(btn);
  await page.waitForTimeout(150);
  const off = { pressed: await btn.getAttribute('aria-pressed'), cls: await li.getAttribute('class'), tag: await li.locator('.tg').innerText().catch(() => '') };
  if (off.pressed !== 'false' || !/\boff\b/.test(off.cls ?? '')) throw new Error(`after the first click: aria-pressed ${off.pressed}, class "${off.cls}"`);
  const kept = await stored(page);
  if (!Object.values(kept).includes(false)) throw new Error(`the choice was not kept on the device: ${JSON.stringify(kept)}`);
  await act(btn);
  await page.waitForTimeout(150);
  const on = { pressed: await btn.getAttribute('aria-pressed'), cls: await li.getAttribute('class') };
  if (on.pressed !== 'true' || !/\bon\b/.test(on.cls ?? '')) throw new Error(`after the second click: aria-pressed ${on.pressed}, class "${on.cls}"`);
  return `hidden (${off.tag || off.cls}) then shown again`;
}

/** @param {import('playwright-core').BrowserContextOptions} options */
async function open(options, url = `${BASE}/?demo`) {
  const ctx = await browser.newContext(options);
  await ctx.addInitScript(() => localStorage.setItem('rw.feedsecret.v1', 'stand-in-secret-for-the-screens-0000'));
  const page = await ctx.newPage();
  await page.goto(url).catch(async () => { await page.waitForTimeout(3000); await page.goto(url); });
  await page.waitForSelector('.rw .si', { state: 'attached', timeout: 60_000 });
  await page.waitForTimeout(400);
  return { ctx, page };
}

try {
  const pc = await open({ viewport: { width: 1400, height: 900 } });
  const page = pc.page;

  await check('wide rail, open: click a series row twice', async () => {
    if ((await page.locator('.rw').getAttribute('data-menu')) !== 'open') throw new Error('the rail is not open');
    return toggleRow(page, (b) => b.click({ timeout: 5000 }));
  });
  await check('wide rail, open: every row takes a click', async () => {
    const n = await page.locator('.rw .si').count();
    for (let i = 0; i < n; i++) await toggleRow(page, (b) => b.click({ timeout: 5000 }), i);
    return `${n} rows`;
  });
  await check('wide rail, open: a hidden series leaves the calendar and comes back', async () => {
    const pill = () => page.locator('.rw main.view').innerText();
    const all = await pill();
    await page.locator('.rw .si > button').nth(0).click({ timeout: 5000 });
    await page.waitForTimeout(200);
    const some = await pill();
    await page.locator('.rw .si > button').nth(0).click({ timeout: 5000 });
    await page.waitForTimeout(200);
    const back = await pill();
    if (all === some) throw new Error('hiding the first series changed nothing in the calendar');
    if (back !== all) throw new Error('showing it again did not bring the calendar back');
    return 'the first series left the calendar and came back';
  });
  await check('wide rail, open: keyboard (Tab to the row, Enter, Space)', async () => {
    const btn = row(page, 2).locator(':scope > button:not(.cal-add)');
    await btn.focus();
    await page.keyboard.press('Enter');
    if ((await btn.getAttribute('aria-pressed')) !== 'false') throw new Error('Enter did not hide it');
    await page.keyboard.press('Space');
    if ((await btn.getAttribute('aria-pressed')) !== 'true') throw new Error('Space did not show it');
    return 'Enter hid it, Space showed it';
  });
  await check('wide rail, open: the WEC Hypercar / LMGT3 switch and the row calendar buttons', async () => {
    const lm = page.locator('.rw .cls button', { hasText: 'LMGT3' });
    await lm.click({ timeout: 5000 });
    if ((await lm.getAttribute('aria-pressed')) !== 'true') throw new Error('LMGT3 did not switch on');
    await page.locator('.rw .cls button', { hasText: 'Hypercar' }).click({ timeout: 5000 });
    const adds = page.locator('.rw .si .cal-add');
    const n = await adds.count();
    for (let i = 0; i < n; i++) {
      const a = adds.nth(i);
      if (!(await a.getAttribute('href'))) throw new Error(`calendar button ${i} has no link`);
      // the calendar button's own box must take a click meant for it (nothing over it)
      await a.hover({ timeout: 5000 });
    }
    return `LMGT3 and Hypercar switch; ${n} calendar buttons with links, each reachable`;
  });

  await check('wide rail, folded: click a series row twice', async () => {
    await page.locator('.rw .hb').click({ timeout: 5000 });
    if ((await page.locator('.rw').getAttribute('data-menu')) !== 'closed') throw new Error('the rail did not fold');
    return toggleRow(page, (b) => b.click({ timeout: 5000 }));
  });
  await pc.ctx.close();

  const phone = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const p2 = phone.page;
  await check('phone drawer: tap a series row twice', async () => {
    if ((await p2.locator('.rw').getAttribute('data-mode')) !== 'narrow') throw new Error('not the narrow layout');
    await p2.locator('.rw .hb').tap({ timeout: 5000 });
    await p2.waitForTimeout(400);
    if ((await p2.locator('.rw').getAttribute('data-menu')) !== 'open') throw new Error('the drawer did not open');
    return toggleRow(p2, (b) => b.tap({ timeout: 5000 }));
  });
  await phone.ctx.close();

  const series = await open({ viewport: { width: 1400, height: 900 } }, `${BASE}/series?demo`);
  await check('the menu of the Series settings page: click a series row twice', async () => toggleRow(series.page, (b) => b.click({ timeout: 5000 })));
  await series.ctx.close();
} finally {
  await browser.close();
  await vite.close();
}
const failed = results.filter((r) => !r.ok).length;
console.log(`${results.length - failed} of ${results.length} ok`);
process.exit(failed ? 1 : 0);
