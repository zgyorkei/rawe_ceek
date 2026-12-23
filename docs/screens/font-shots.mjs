// @ts-check
// RW.FONT.F1-LIKE.APPLY: Titillium Web (the user's pick A on RW.FONT.F1-LIKE.CHOICES) in every view, self-hosted and
// working offline. Two parts:
//
//   dev  (default)  screens of the month, the weekend, the list, the day sheet and the results at a phone (390 x 844),
//                   tablet portrait (820 x 1180), tablet landscape (1180 x 820) and a PC window (1366 x 768) over the demo
//                   data (a development build opened with ?demo, its clock pinned with &at=), then the accented names
//                   (México, São Paulo, the Hungarian ő and ű) put into the real name elements, and the Chrome app against
//                   the desktop app window on a PC (1400 x 900, Chrome and Edge, the same page: same fonts, same boxes).
//   prod            the production build (npm run build first, served by vite preview): the service worker precaches the
//                   font files, and with the network cut the About page still shows in Titillium Web.
//
// Besides the pictures it asserts, on every shot: the four Titillium Web faces are the fonts the browser really used for
// the names, labels, times and tables (CSS.getPlatformFontsForNode over Playwright's own pipe to the browser it started:
// never a remote debugging port), no element is still set in a monospace, nothing came from outside (no font host, no
// outside site but Open-Meteo's weather), and there is no sideways scroll. Edge and Chrome are launched by Playwright itself.
//
//   node docs/screens/font-shots.mjs [dev|prod] [the folder of playwright-core, when this repository does not have it installed]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '../..');
const mode = process.argv[2] === 'prod' ? 'prod' : 'dev';
const pw = process.argv[3];
/** @type {typeof import('playwright-core')} */
const { chromium } = pw ? await import(pathToFileURL(path.join(pw, 'index.mjs')).href) : await import('playwright-core');
process.env.VITE_PUBLIC_ORIGIN ??= 'https://rawe-ceek.example';
const vite = await import('vite');

const OUT = path.join(ROOT, 'docs/screens/RW.FONT.F1-LIKE.APPLY');
fs.mkdirSync(OUT, { recursive: true });
const PORT = mode === 'prod' ? 5294 : 5293;
const BASE = `http://127.0.0.1:${PORT}`;
const server = mode === 'prod'
  ? await vite.preview({ root: ROOT, configFile: path.join(ROOT, 'vite.config.ts'), preview: { host: '127.0.0.1', port: PORT, strictPort: true } })
  : await (async () => {
    const s = await vite.createServer({ root: ROOT, configFile: path.join(ROOT, 'vite.config.ts'), server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false }, logLevel: 'warn' });
    await s.listen();
    return s;
  })();

const SIZES = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  'tablet-portrait': { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true },
  'tablet-landscape': { viewport: { width: 1180, height: 820 }, isMobile: true, hasTouch: true },
  pc: { viewport: { width: 1366, height: 768 } },
};

/** what the page must be set in: the selectors probed with the platform fonts of the first nodes they match */
const PROBES = ['.rw .loc b', '.rw .loc em', '.rw .rn', '.rw .tm', '.rw .dn', '.rw .seg button', '.rw .brand', '.rw .rt td', '.rw .ladder td', '.rw .wd', '.rw .pd', '.rw h1', '.rw .about p'];
const OUTSIDE_FONT = /fonts\.(googleapis|gstatic)|fontsource|jsdelivr|typekit|use\.fontawesome|cdnjs|unpkg/i;
/** CDP names the face it used by its face name ('Titillium Web Black', 'Titillium Web SemiBold'), so the family test is on the start of the name */
const isTitillium = (/** @type {{ family: string, custom: boolean }} */ f) => /^Titillium Web/.test(f.family) && f.custom;

/** @type {string[]} */
const errors = [];
/** @type {string[]} */
const outside = [];
/** @type {unknown[]} */
const shots = [];
/** @type {string[]} */
const problems = [];

/** @param {import('playwright-core').BrowserContext} ctx @param {string} tag */
function watch(ctx, tag) {
  ctx.on('request', (r) => {
    const u = new URL(r.url());
    if (u.hostname === '127.0.0.1' || u.protocol === 'data:' || u.protocol === 'blob:') return;
    // the weather of the day sheet is the one outside call the app makes (Open-Meteo, credited on About); anything else is listed
    if (/open-meteo\.com$/.test(u.hostname)) return;
    outside.push(`${tag}: ${r.url()}`);
    if (OUTSIDE_FONT.test(r.url())) problems.push(`${tag}: a font from an outside site: ${r.url()}`);
  });
}

/** @param {import('playwright-core').Page} page @param {string} tag */
function listen(page, tag) {
  page.on('pageerror', (e) => errors.push(`${tag}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/status of 400|Failed to load resource/.test(m.text())) errors.push(`${tag} console: ${m.text()}`); });
}

/**
 * the fonts the browser really used for the first nodes of each probe, over a CDP session on Playwright's own pipe
 * @param {import('playwright-core').Page} page
 */
async function platformFonts(page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
  /** @type {Record<string, { family: string, custom: boolean, glyphs: number }[]>} */
  const out = {};
  for (const sel of PROBES) {
    const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: sel });
    /** @type {Map<string, { family: string, custom: boolean, glyphs: number }>} */
    const seen = new Map();
    for (const nodeId of nodeIds.slice(0, 6)) {
      const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
      for (const f of fonts) {
        const k = `${f.familyName}|${f.isCustomFont}`;
        const e = seen.get(k) ?? { family: f.familyName, custom: f.isCustomFont, glyphs: 0 };
        e.glyphs += f.glyphCount;
        seen.set(k, e);
      }
    }
    if (seen.size) out[sel] = [...seen.values()];
  }
  await cdp.detach();
  return out;
}

/** the page's own state: the fonts it has loaded, any element still in a monospace, the sideways scroll, the cut names */
const STATE = () => {
  const faces = [...document.fonts].filter((f) => f.family.replace(/["']/g, '') === 'Titillium Web').map((f) => `${f.weight}:${f.status}`);
  const mono = [];
  for (const el of document.querySelectorAll('body *')) {
    const ff = getComputedStyle(el).fontFamily;
    if (/mono|consolas|courier/i.test(ff) && el.textContent?.trim()) mono.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 30)}: ${ff.slice(0, 60)}`);
  }
  const cut = [...document.querySelectorAll('.rw .loc b, .rw .loc em')].filter((e) => e.getBoundingClientRect().width > 0 && (e.scrollWidth > e.clientWidth + 1)).map((e) => e.textContent);
  const fam = (/** @type {string} */ s) => { const e = document.querySelector(s); return e ? getComputedStyle(e).fontFamily : null; };
  return {
    faces,
    families: { rw: fam('.rw'), locB: fam('.rw .loc b'), rn: fam('.rw .rn'), tm: fam('.rw .tm'), body: fam('body') },
    monospaceLeft: mono.slice(0, 8),
    overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    cut,
    tabular: getComputedStyle(document.querySelector('.rw') ?? document.body).fontVariantNumeric,
  };
};

/** @param {import('playwright-core').Page} page @param {string} name @param {string} size */
async function shot(page, name, size) {
  await page.waitForTimeout(500);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: 'jpeg', quality: 82 });
  const st = await page.evaluate(STATE);
  const fonts = await platformFonts(page);
  const wrong = Object.entries(fonts).filter(([, list]) => list.some((f) => !isTitillium(f))).map(([sel, list]) => `${sel}: ${list.map((f) => f.family + (f.custom ? '' : ' (system)')).join(', ')}`);
  if (wrong.length) problems.push(`${name}: not Titillium Web: ${wrong.join('; ')}`);
  if (st.monospaceLeft.length) problems.push(`${name}: still a monospace: ${st.monospaceLeft.join('; ')}`);
  if (st.overflow) problems.push(`${name}: sideways scroll`);
  if (!st.faces.some((f) => f.endsWith(':loaded'))) problems.push(`${name}: no Titillium Web face loaded`);
  shots.push({ shot: `${name}.jpg`, size, ...st, platform: fonts });
}

/** @param {import('playwright-core').Page} page @param {string} view @param {boolean} narrow */
async function openView(page, view, narrow) {
  const seg = (/** @type {string} */ t) => page.locator('.rw .seg button', { hasText: t }).first().click();
  if (view === 'month') {
    await seg('Month');
    await page.waitForSelector('.rw .month', { timeout: 30_000 });
    if (narrow) await page.locator('.rw .daycard .cell.card').scrollIntoViewIfNeeded();
    else await page.locator('.rw .cell.ev').first().scrollIntoViewIfNeeded();
  } else if (view === 'weekend') {
    await seg('Weekend');
    await page.waitForSelector('.rw .wcard', { timeout: 30_000 });
  } else if (view === 'list') {
    await seg('List');
    await page.waitForSelector('.rw .list .lh', { timeout: 30_000 });
  } else if (view === 'daysheet') {
    await seg('Month');
    await page.waitForSelector('.rw .month', { timeout: 30_000 });
    if (narrow) await page.locator('.rw .go button').click();
    else await page.locator('.rw .cell.ev .hd').first().click();
    await page.waitForSelector('.rw .pop .pbody', { timeout: 30_000 });
  } else if (view === 'results') {
    await seg('Month');
    await page.waitForSelector('.rw .month', { timeout: 30_000 });
    const rb = page.locator('.rw button.rb.final, .rw button.rb.prov').first();
    if (narrow) {
      const days = page.locator('.rw .month.narrow .cc.ev');
      for (let i = 0; i < (await days.count()) && (await rb.count()) === 0; i++) await days.nth(i).click();
    }
    if ((await rb.count()) === 0) return false;
    await rb.click();
    await page.waitForSelector('.rw .pop .pbody', { timeout: 30_000 });
  }
  return true;
}

/**
 * About, scrolled to the Credits list so that the Font and Weather lines are in the picture; the rendered text is checked too,
 * since JSX drops the space between a text and an element on the same line ('Weather:Weather data by ...' once)
 * @param {import('playwright-core').Page} page @param {string} tag
 */
async function showCredits(page, tag) {
  const text = await page.locator('ul.credits').innerText();
  if (!/Font: Titillium Web, Copyright/.test(text)) problems.push(`${tag}: the Font credit line is missing or reads wrong: ${JSON.stringify(text.slice(0, 400))}`);
  if (!/Weather: Weather data by Open-Meteo\.com, CC BY 4\.0\./.test(text)) problems.push(`${tag}: the Weather credit line is missing or reads wrong`);
  // the Credits heading at the top of the window; when the outline lines above them are too many for the Font and Weather lines to
  // fit under it (a phone), the Font line goes to the top instead, so that the list's own lines fill the window
  const inView = () => page.evaluate(() => [...document.querySelectorAll('ul.credits li')]
    .filter((li) => /^(Font|Weather):/.test(li.textContent ?? ''))
    .every((li) => { const r = li.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; }));
  await page.locator('.rw .about h2', { hasText: 'Credits' }).evaluate((h) => h.scrollIntoView({ block: 'start' }));
  if (!(await inView())) await page.locator('ul.credits li', { hasText: /^Font:/ }).evaluate((li) => li.scrollIntoView({ block: 'start' }));
  if (!(await inView())) problems.push(`${tag}: the Font and Weather lines are not both in the picture after scrolling to Credits`);
}

/** the dev screens: every view at every size */
async function devViews() {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    for (const [size, opts] of Object.entries(SIZES)) {
      const narrow = opts.viewport.width < 860;
      for (const view of ['month', 'weekend', 'list', 'daysheet', 'results']) {
        const ctx = await browser.newContext(opts);
        watch(ctx, `${size} ${view}`);
        const page = await ctx.newPage();
        listen(page, `${size} ${view}`);
        await page.goto(`${BASE}/?demo`, { waitUntil: 'domcontentloaded', timeout: 180_000 });
        await page.waitForSelector('.rw .fab', { timeout: 180_000 });
        if (await openView(page, view, narrow)) await shot(page, `${size}-${view}`, size);
        else shots.push({ shot: `${size}-${view}`, skipped: 'no session with a results control' });
        await ctx.close();
      }
    }
    // the pages: Series settings and About, at a phone and a PC
    for (const size of ['phone', 'pc']) {
      for (const [id, route] of [['series', '/series?demo'], ['about', '/about?demo']]) {
        const ctx = await browser.newContext(SIZES[/** @type {'phone'|'pc'} */ (size)]);
        watch(ctx, `${size} ${id}`);
        const page = await ctx.newPage();
        listen(page, `${size} ${id}`);
        await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded', timeout: 180_000 });
        await page.waitForSelector('.rw main.page h1', { timeout: 180_000 });
        if (id === 'about') await showCredits(page, `${size} ${id}`);
        await shot(page, `${size}-page-${id}`, size);
        await ctx.close();
      }
    }
  } finally {
    await browser.close();
  }
}

/** the accented names: México, São Paulo and the Hungarian ő and ű, put into the real name elements and set by the real rules */
async function accents() {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const TEXT = { place: 'São Paulo', country: 'México', race: 'Magyar Nagydíj, Mogyoród: őű ŐŰ árvíztűrő tükörfúrógép' };
  /** @type {Record<string, unknown>} */
  const result = {};
  try {
    for (const [size, view] of [['pc', 'weekend'], ['phone', 'weekend'], ['pc', 'month']]) {
      const ctx = await browser.newContext(SIZES[/** @type {'pc'|'phone'} */ (size)]);
      watch(ctx, `accents ${size} ${view}`);
      const page = await ctx.newPage();
      listen(page, `accents ${size} ${view}`);
      await page.goto(`${BASE}/?demo`, { waitUntil: 'domcontentloaded', timeout: 180_000 });
      await page.waitForSelector('.rw .fab', { timeout: 180_000 });
      await openView(page, view, size === 'phone');
      // the names of the first flag + place header and of the first race name become the accented ones; the real rules set them
      const changed = await page.evaluate((t) => {
        let n = 0;
        for (const loc of document.querySelectorAll('.rw .loc')) {
          const b = loc.querySelector('b'); const em = loc.querySelector('em');
          if (b && em && b.getBoundingClientRect().width > 0) { b.textContent = t.place; em.textContent = t.country; n++; if (n >= 2) break; }
        }
        const rn = [...document.querySelectorAll('.rw .rn')].find((e) => e.getBoundingClientRect().width > 0);
        if (rn) { rn.textContent = t.race; n++; }
        return n;
      }, TEXT);
      if (!changed) problems.push(`accents ${size} ${view}: no name element to put the accented names in`);
      await page.waitForTimeout(500);
      await page.evaluate(() => document.fonts.ready);
      const fonts = await platformFonts(page);
      // every glyph of the three strings must come from Titillium Web: no system font in the list of the nodes that hold them
      const bad = Object.entries(fonts).filter(([sel, list]) => /\.loc b|\.loc em|\.rn/.test(sel) && list.some((f) => !isTitillium(f)));
      if (bad.length) problems.push(`accents ${size} ${view}: a name is not all in Titillium Web: ${JSON.stringify(bad)}`);
      const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.weight} ${f.unicodeRange.slice(0, 14)}`));
      // Chrome writes the unicode-range of the Latin Extended file as 'U+100-2BA, ...'
      if (!loaded.some((l) => l.includes('U+100-'))) problems.push(`accents ${size} ${view}: the Latin Extended file (ő, ű) was not loaded`);
      await page.screenshot({ path: path.join(OUT, `accents-${size}-${view}.jpg`), type: 'jpeg', quality: 82 });
      result[`${size}-${view}`] = { changed, platform: fonts, loaded };
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
  return result;
}

/** the Chrome app against the desktop app window: the same page, so the same fonts and the same boxes, in Chrome and in Edge at 1400 x 900 */
async function parity() {
  /** @type {Record<string, unknown>} */
  const out = {};
  /** @type {Record<string, unknown>} */
  const boxes = {};
  for (const channel of ['chrome', 'msedge']) {
    /** @type {import('playwright-core').Browser} */
    let browser;
    try { browser = await chromium.launch({ channel, headless: true }); } catch (e) { out[channel] = `not launched: ${String(e).split('\n')[0]}`; continue; }
    try {
      const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
      watch(ctx, `parity ${channel}`);
      const page = await ctx.newPage();
      listen(page, `parity ${channel}`);
      await page.goto(`${BASE}/?demo`, { waitUntil: 'domcontentloaded', timeout: 180_000 });
      await page.waitForSelector('.rw .fab', { timeout: 180_000 });
      await openView(page, 'month', false);
      await page.waitForTimeout(500);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: path.join(OUT, `parity-1400-${channel}.jpg`), type: 'jpeg', quality: 82 });
      const fonts = await platformFonts(page);
      const wrong = Object.entries(fonts).filter(([, list]) => list.some((f) => !isTitillium(f)));
      if (wrong.length) problems.push(`parity ${channel}: not Titillium Web: ${JSON.stringify(wrong)}`);
      boxes[channel] = await page.evaluate(() => ['.rw .bar', '.rw .month', '.rw .cell.ev .loc b', '.rw .cell.ev .rn', '.rw .cell.ev .sr .tm', '.rw .brand'].map((s) => {
        const e = document.querySelector(s); const r = e?.getBoundingClientRect();
        return [s, r ? [Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10] : null];
      }));
      out[channel] = { version: browser.version(), platform: fonts };
      await ctx.close();
    } finally {
      await browser.close();
    }
  }
  const [a, b] = [JSON.stringify(boxes.chrome), JSON.stringify(boxes.msedge)];
  out.sameBoxes = boxes.chrome && boxes.msedge ? a === b : 'one browser missing';
  out.boxes = boxes;
  if (boxes.chrome && boxes.msedge && a !== b) problems.push(`parity: Chrome and Edge lay the names out differently: ${a} against ${b}`);
  return out;
}

/** the production build: the service worker precaches the fonts, and with the network cut About still shows in Titillium Web */
async function offline() {
  const sw = fs.readFileSync(path.join(ROOT, 'dist/sw.js'), 'utf8');
  const precached = [...new Set(sw.match(/fonts\/titillium-web\/[A-Za-z0-9._-]+/g) ?? [])];
  const want = ['400', '600', '700', '900'].flatMap((w) => ['latin', 'latin-ext'].map((s) => `fonts/titillium-web/titillium-web-${w}-${s}.woff2`));
  const missing = want.filter((f) => !precached.includes(f));
  if (missing.length) problems.push(`the service worker does not precache: ${missing.join(', ')}`);
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  /** @type {Record<string, unknown>} */
  const res = { precached };
  try {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    watch(ctx, 'offline');
    const page = await ctx.newPage();
    listen(page, 'offline');
    await page.goto(`${BASE}/about`, { waitUntil: 'load', timeout: 120_000 });
    await page.waitForSelector('.rw main.page h1', { timeout: 60_000 });
    // wait for the worker to be active and its precache to hold the font files
    const cached = await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      for (let i = 0; i < 60; i++) {
        const urls = [];
        for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) urls.push(new URL(r.url).pathname);
        const n = urls.filter((u) => u.includes('/fonts/titillium-web/') && u.endsWith('.woff2')).length;
        if (n >= 8) return urls.filter((u) => u.includes('/fonts/titillium-web/'));
        await new Promise((r) => setTimeout(r, 500));
      }
      return [];
    });
    res.cachedFontFiles = cached;
    if (cached.length < 9) problems.push(`the worker's cache holds ${cached.length} files of the font folder (8 woff2 and the licence expected)`);
    await ctx.setOffline(true);
    await page.reload({ waitUntil: 'load', timeout: 60_000 });
    await page.waitForSelector('.rw main.page h1', { timeout: 30_000 });
    await page.evaluate(() => document.fonts.ready);
    const fonts = await platformFonts(page);
    const wrong = Object.entries(fonts).filter(([, list]) => list.some((f) => !isTitillium(f)));
    if (!Object.keys(fonts).length || wrong.length) problems.push(`offline: the About page is not in Titillium Web: ${JSON.stringify(wrong)}`);
    await showCredits(page, 'offline about');
    await page.screenshot({ path: path.join(OUT, 'offline-about-pc.jpg'), type: 'jpeg', quality: 82 });
    res.offlinePlatform = fonts;
    res.offlineFaces = await page.evaluate(() => [...document.fonts].filter((f) => f.family.replace(/["']/g, '') === 'Titillium Web').map((f) => `${f.weight}:${f.status}`));
    await ctx.close();
  } finally {
    await browser.close();
  }
  return res;
}

/** @type {Record<string, unknown>} */
let extra;
try {
  if (mode === 'dev') {
    await devViews();
    extra = { accents: await accents(), parity: await parity() };
  } else {
    extra = { offline: await offline() };
  }
} finally {
  await server.close();
}

const report = { mode, errors, outside: [...new Set(outside)], problems, shots, ...extra };
fs.writeFileSync(path.join(OUT, `${mode}-report.json`), `${JSON.stringify(report, null, 1)}\n`);
console.log(JSON.stringify({ mode, errors, outside: report.outside.length, problems, shots: shots.length }, null, 1));
if (errors.length || problems.length) process.exitCode = 1;
