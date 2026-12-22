// @ts-check
// The screens of RW.CAL-SYNC (the calendar buttons in the series rail) and RW.CHAMPION (the floating Lego Leclerc
// button and its window), at PC (1400 x 900) and phone (390 x 844) sizes, over the demo data (a development build
// opened with ?demo). Edge is launched by Playwright itself, over a pipe: never a remote debugging port.
//
//   node docs/screens/shots.mjs [the folder of playwright-core, when this repository does not have it installed]
//
// The page runs on 127.0.0.1, where the calendar buttons need VITE_PUBLIC_ORIGIN: a stand-in address is set for the
// screens, so the links show their real form.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '../..');
const PORT = 5299;
const BASE = `http://127.0.0.1:${PORT}`;
const pw = process.argv[2];
/** @type {typeof import('playwright-core')} */
const { chromium } = pw ? await import(pathToFileURL(path.join(pw, 'index.mjs')).href) : await import('playwright-core');
process.env.VITE_PUBLIC_ORIGIN ??= 'https://rawe-ceek.example';
const { createServer } = await import('vite');

const out = (item) => {
  const dir = path.join(ROOT, 'docs/screens', item);
  fs.mkdirSync(dir, { recursive: true });
  return (name) => path.join(dir, `${name}.png`);
};
const cal = out('RW.CAL-SYNC');
const champ = out('RW.CHAMPION');

const vite = await createServer({ root: ROOT, configFile: path.join(ROOT, 'vite.config.ts'), server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false }, logLevel: 'warn' });
await vite.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true });
/** @type {Record<string, unknown>} */
const report = {};
/** @type {string[]} */
const errors = [];

try {
  // PC
  const pc = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  pc.on('pageerror', (e) => errors.push(`pc: ${e.message}`));
  // the calendar buttons wait for the feed's secret (RW.CAL-SYNC.FEED-PRIVATE), kept on the device: a stand-in, not a real one
  await pc.addInitScript(() => localStorage.setItem('rw.feedsecret.v1', 'stand-in-secret-for-the-screens-0000'));
  await pc.goto(`${BASE}/?demo`);
  await pc.waitForSelector('.rw .si .cal-add', { timeout: 60_000 });
  await pc.waitForTimeout(800);
  report.pcF1Link = await pc.locator('.rw .si').first().locator('.cal-add').getAttribute('href');
  report.pcAllLink = await pc.locator('.rw .cal-all').getAttribute('href');
  await pc.screenshot({ path: cal('pc-1-rail-buttons') });
  await pc.locator('.rw .cal-app select').selectOption('apple');
  await pc.locator('.rw .menu').evaluate((m) => { m.scrollTop = m.scrollHeight; });
  report.pcAppleLink = await pc.locator('.rw .si').first().locator('.cal-add').getAttribute('href');
  await pc.screenshot({ path: cal('pc-2-panel-apple') });
  await pc.locator('.rw .cal-app select').selectOption('google');

  await pc.locator('.rw .fab').click();
  await pc.waitForSelector('.rw .champ .ladder', { timeout: 30_000 });
  await pc.waitForTimeout(600);
  report.champHead = await pc.locator('.rw .champ .ch-head').innerText();
  report.champSum = await pc.locator('.rw .champ .sum code').innerText().catch(() => null);
  await pc.screenshot({ path: champ('pc-1-window') });
  await pc.locator('.rw .champ .calc').scrollIntoViewIfNeeded();
  await pc.locator('.rw .champ .exc button').first().click();
  await pc.waitForTimeout(400);
  report.champVerdict = await pc.locator('.rw .champ .verdict').innerText().catch(() => null);
  await pc.screenshot({ path: champ('pc-2-calculator') });
  await pc.close();

  // phone
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  phone.on('pageerror', (e) => errors.push(`phone: ${e.message}`));
  await phone.addInitScript(() => localStorage.setItem('rw.feedsecret.v1', 'stand-in-secret-for-the-screens-0000'));
  await phone.goto(`${BASE}/?demo`);
  await phone.waitForSelector('.rw .fab', { timeout: 60_000 });
  await phone.waitForTimeout(800);
  await phone.locator('.rw .hb').click();
  await phone.waitForTimeout(500);
  await phone.screenshot({ path: cal('phone-1-drawer-buttons') });
  await phone.locator('.rw .menu').evaluate((m) => { m.scrollTop = m.scrollHeight; });
  await phone.waitForTimeout(300);
  await phone.screenshot({ path: cal('phone-2-drawer-panel') });
  await phone.keyboard.press('Escape');
  await phone.reload();
  await phone.waitForSelector('.rw .fab', { timeout: 60_000 });
  await phone.waitForTimeout(600);
  await phone.screenshot({ path: champ('phone-1-button') });
  await phone.locator('.rw .fab').click();
  await phone.waitForSelector('.rw .champ .ladder', { timeout: 30_000 });
  await phone.waitForTimeout(600);
  await phone.screenshot({ path: champ('phone-2-window') });
  await phone.locator('.rw .champ .calc').scrollIntoViewIfNeeded();
  await phone.waitForTimeout(300);
  await phone.screenshot({ path: champ('phone-3-calculator') });
  await phone.close();
} finally {
  await browser.close();
  await vite.close();
}
report.errors = errors;
console.log(JSON.stringify(report, null, 2));
if (errors.length) process.exitCode = 1;
