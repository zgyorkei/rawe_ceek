// RW.FONT.F1-LIKE.CHOICES: opens a page in Edge (launched by Playwright over a pipe, never a debugging port) and saves a screenshot
// (and, with a fourth argument, a JSON of what was measured: console errors, the overflow, the fonts that loaded).
// usage: node shot.mjs <playwright-core folder> <page.html> <out.(png|jpg)> <width> [height | full] [--look=light|dark] [--json=<file>]
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const [pw, page, out, w, h] = process.argv.slice(2);
const opt = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const { chromium } = await import(pathToFileURL(path.join(pw, 'index.mjs')).href);
const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: h && h !== 'full' ? Number(h) : 900 } });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('request', (r) => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) errors.push('outside request: ' + r.url()); });
  await p.goto(pathToFileURL(path.resolve(page)).href, { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(700);
  if (opt.view) await p.evaluate((v) => document.querySelector(`[data-grp="view"] button[data-v="${v}"]`)?.click(), opt.view);
  if (opt.size) await p.evaluate((v) => document.querySelector(`[data-grp="size"] button[data-v="${v}"]`)?.click(), opt.size);
  if (opt.look === 'light') await p.evaluate(() => document.querySelector('[data-grp="view"] button[data-v="light"]')?.click());
  await p.waitForTimeout(500);
  const shotOpts = { path: out, ...(out.endsWith('.jpg') ? { type: 'jpeg', quality: 78 } : {}) };
  // --sel=<css selector>: only that element (the nth match with --nth=<n>)
  if (opt.sel) await p.locator(opt.sel).nth(Number(opt.nth ?? 0)).screenshot(shotOpts);
  else await p.screenshot({ ...shotOpts, fullPage: h === 'full' });
  if (opt.json) fs.writeFileSync(opt.json, JSON.stringify({ errors, overflow: await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), fonts: await p.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family)) }, null, 1));
  console.log(JSON.stringify({ errors }));
} finally { await browser.close(); }
