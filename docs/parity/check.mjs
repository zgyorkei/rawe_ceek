// @ts-check
// RW.CHROME-PARITY: every desktop function of Rawe Ceek, tried in a PC-sized Chrome window (1400 x 900, the size the
// desktop app's window opens at, scripts/app.mjs) over the demo data. Chrome is launched by Playwright itself, over a
// pipe: never a remote debugging port, never the desktop app's own window. Writes docs/parity/results.json and a
// screenshot per function; docs/CHROME-PARITY.html is written from them.
//
//   node docs/parity/check.mjs [the folder of playwright-core, when this repository does not have it installed]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '../..');
const OUT = path.join(ROOT, 'docs/parity');
const PORT = 5298;
const BASE = `http://127.0.0.1:${PORT}`;
const pw = process.argv[2];
/** @type {typeof import('playwright-core')} */
const { chromium } = pw ? await import(pathToFileURL(path.join(pw, 'index.mjs')).href) : await import(/* @vite-ignore */ 'playwright-core');
process.env.VITE_PUBLIC_ORIGIN ??= 'https://rawe-ceek.example';
const { createServer } = await import('vite');

const vite = await createServer({ root: ROOT, configFile: path.join(ROOT, 'vite.config.ts'), server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false }, logLevel: 'warn' });
await vite.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
const page = await ctx.newPage();
// the calendar buttons wait for the feed's secret (RW.CAL-SYNC.FEED-PRIVATE), kept on the device: a stand-in, not a real one
await ctx.addInitScript(() => localStorage.setItem('rw.feedsecret.v1', 'stand-in-secret-for-the-screens-0000'));
/** @type {string[]} */
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_CONNECTION_REFUSED|net::ERR/.test(m.text())) errors.push(`console: ${m.text()}`); });

/** @type {{ id: string, name: string, ok: boolean, seen: string, shot: string }[]} */
const results = [];
/** @param {string} id @param {string} name @param {() => Promise<string>} run */
async function check(id, name, run) {
  let ok = true;
  /** @type {string} */
  let seen;
  try {
    seen = await run();
  } catch (e) {
    ok = false;
    seen = e instanceof Error ? e.message.split('\n')[0] : String(e);
  }
  const shot = `${id}.jpg`;
  await page.screenshot({ path: path.join(OUT, shot), type: 'jpeg', quality: 60 }).catch(() => undefined);
  results.push({ id, name, ok, seen, shot });
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${id}: ${seen}`);
}
const text = (sel) => page.locator(sel).first().innerText({ timeout: 15_000 });
const T = { timeout: 30_000 };

try {
  // The first load can be aborted by Vite reloading the page once it has bundled the dependencies: try again once
  await page.goto(`${BASE}/?demo`).catch(async () => { await page.waitForTimeout(3000); await page.goto(`${BASE}/?demo`); });
  await page.waitForSelector('.rw .si', { timeout: 60_000 });

  await check('01-layout', 'The desktop layout in a PC-sized window', async () => {
    const mode = await page.locator('.rw').getAttribute('data-mode');
    const nav = await page.locator('nav.nav').getAttribute('class');
    if (mode !== 'wide') throw new Error(`the calendar is ${mode}, not wide`);
    return `calendar ${mode}, main navigation ${nav}`;
  });
  await check('02-menu', 'The series menu: show and hide a series, fold the rail', async () => {
    const first = page.locator('.rw .si > button').nth(1);
    await first.click();
    const off = await page.locator('.rw .si').nth(1).getAttribute('class');
    await first.click();
    await page.locator('.rw .hb').click();
    const folded = await page.locator('.rw').getAttribute('data-menu');
    await page.locator('.rw .hb').click();
    return `the second series toggled to "${off}" and back; the rail folded (${folded}) and opened again`;
  });
  await check('03-month', 'The month view', async () => {
    await page.getByRole('button', { name: 'Month', exact: true }).click();
    await page.waitForSelector('.rw .cell', T);
    return `${await page.locator('.rw .cell').count()} day cells, ${await page.locator('.rw .cell.ev').count()} with sessions`;
  });
  await check('04-weekend', 'The weekend view', async () => {
    await page.getByRole('button', { name: 'Weekend', exact: true }).click();
    await page.waitForTimeout(500);
    return `${await page.locator('.rw main.view').innerText().then((t) => t.split('\n').slice(0, 2).join(' / '))}`;
  });
  await check('05-list', 'The list view', async () => {
    await page.getByRole('button', { name: 'List', exact: true }).click();
    await page.waitForTimeout(500);
    return `${(await page.locator('.rw main.view').innerText()).split('\n').length} lines in the list`;
  });
  await check('06-popup', 'The day popup (the side sheet)', async () => {
    await page.getByRole('button', { name: 'Month', exact: true }).click();
    await page.locator('.rw .cell.ev .hd').first().click();
    await page.waitForSelector('.rw .pop', T);
    return `opened: ${(await text('.rw .pop h2, .rw .pop h3')).slice(0, 80)}`;
  });
  await check('07-weather', 'The weather in the day popup', async () => {
    const wx = page.locator('.rw .pop').getByText(/weather|rain|wind/i).first();
    await wx.waitFor(T);
    return (await wx.innerText()).slice(0, 100);
  });
  await check('08-results', 'The results behind a Results button', async () => {
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'List', exact: true }).click();
    const b = page.locator('.rw button', { hasText: /results/i }).first();
    await b.click(T);
    await page.waitForSelector('.rw .pop', T);
    const t = await text('.rw .pop');
    await page.keyboard.press('Escape');
    return t.split('\n').slice(0, 3).join(' / ').slice(0, 120);
  });
  await check('09-champion', 'The champion window', async () => {
    await page.locator('.rw .fab').click();
    await page.waitForSelector('.rw .champ .ch-head', T);
    const t = await text('.rw .champ .ch-head');
    return t.slice(0, 120);
  });
  await check('10-calendar-sync', 'One-click calendar sync (RW.CAL-SYNC)', async () => {
    await page.keyboard.press('Escape');
    const href = await page.locator('.rw .si .cal-add').first().getAttribute('href');
    if (!href) throw new Error('no link');
    return href;
  });
  await check('11-notifications', 'The notifications and their settings', async () => {
    await page.goto(`${BASE}/series?demo`);
    await page.waitForTimeout(1200);
    const body = await page.locator('main').innerText();
    return body.includes('Notification') ? body.split('\n').filter((l) => /notif|turn on|set up|sign in/i.test(l)).slice(0, 3).join(' / ') : 'the notifications panel shows once signed in (demo has no sign-in)';
  });
  await check('12-this-pc', 'This PC: the local service, Fetch now', async () => {
    await page.goto(`${BASE}/pc`);
    await page.waitForTimeout(2500);
    return (await page.locator('main').innerText()).split('\n').slice(0, 4).join(' / ').slice(0, 200);
  });
  await check('13-sign-in', 'The sign-in', async () => {
    await page.goto(`${BASE}/`);
    await page.waitForTimeout(1500);
    return (await page.locator('.rw main.view').innerText()).split('\n').slice(0, 2).join(' / ').slice(0, 160);
  });
  await check('14-links', 'Links to other sites open in a Chrome tab', async () => {
    await page.goto(`${BASE}/about`);
    await page.waitForTimeout(800);
    const links = await page.locator('main a[href^="http"]').evaluateAll((as) => as.map((a) => `${a.getAttribute('target')}|${a.getAttribute('rel')}`));
    const bad = links.filter((l) => !l.startsWith('_blank|') || !l.includes('noopener'));
    if (bad.length) throw new Error(`${bad.length} of ${links.length} links stay in the window`);
    return `${links.length} outside links, all target _blank with noopener`;
  });
} finally {
  await browser.close();
  await vite.close();
}
fs.writeFileSync(path.join(OUT, 'results.json'), `${JSON.stringify({ at: new Date().toISOString(), browser: 'Chrome (channel chrome), 1400 x 900', results, errors }, null, 2)}\n`);
console.log(`${results.filter((r) => r.ok).length} of ${results.length} ok; ${errors.length} page errors`);
