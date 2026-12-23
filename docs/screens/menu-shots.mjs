// @ts-check
// RW.MENU.PAGES-IN-HAMBURGER: the hamburger menu with the pages (Calendar, Series settings, About, and This PC only on a PC)
// on every page, open and closed; This PC hidden completely on a phone or a tablet, by the device and never by the window's
// width. Screens over the demo data (a development build opened with ?demo) at: a phone (390 x 844, an iPhone), a tablet in
// portrait (820 x 1180, an iPad) and in landscape (1180 x 820, an Android tablet, whose user agent has no Mobile token), a PC
// (1366 x 768, Windows) and a narrow PC window (500 x 800, Windows, no touch), which still shows This PC. Two more
// devices are checked without pictures: an iPad that asks for the desktop site (a Mac user agent with 5 touch points) and
// a Linux agent with a finger and no hover. Edge is launched by Playwright itself, over a pipe: never a remote debugging port.
// Besides the pictures it asserts, on every shot: the pages listed, the current page marked, This PC nowhere in the page on a
// phone or a tablet (the bar, the rail, the menu, any text), the hamburger button there and at least 40 px, no sideways scroll;
// and the behaviour: the drawer closes on a page tap, on the scrim and on Escape; /pc goes to the calendar on a phone or a
// tablet and stays on a PC.
//
//   node docs/screens/menu-shots.mjs [the folder of playwright-core, when this repository does not have it installed]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '../..');
const PORT = 5292;
const BASE = `http://127.0.0.1:${PORT}`;
const pw = process.argv[2];
/** @type {typeof import('playwright-core')} */
const { chromium } = pw ? await import(pathToFileURL(path.join(pw, 'index.mjs')).href) : await import('playwright-core');
process.env.VITE_PUBLIC_ORIGIN ??= 'https://rawe-ceek.example';
const { createServer } = await import('vite');

const OUT = path.join(ROOT, 'docs/screens/RW.MENU.PAGES-IN-HAMBURGER');
fs.mkdirSync(OUT, { recursive: true });
const vite = await createServer({ root: ROOT, configFile: path.join(ROOT, 'vite.config.ts'), server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false }, logLevel: 'warn' });
await vite.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true });

const UA = {
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  ipad: 'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  androidTablet: 'Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  macDesktopSite: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
  linux: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
};

/** The devices with pictures: [name, context options, whether This PC is offered, whether the menu is the wide side menu] */
const DEVICES = /** @type {const} */ ([
  ['phone', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA.iphone }, false, false],
  ['tablet-portrait', { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true, userAgent: UA.ipad }, false, false],
  ['tablet-landscape', { viewport: { width: 1180, height: 820 }, isMobile: true, hasTouch: true, userAgent: UA.androidTablet }, false, true],
  ['pc', { viewport: { width: 1366, height: 768 }, userAgent: UA.windows }, true, true],
  ['pc-narrow', { viewport: { width: 500, height: 800 }, userAgent: UA.windows }, true, false],
]);
const PAGES = [
  { id: 'calendar', url: '/?demo', label: 'Calendar', ready: '.rw .fab' },
  { id: 'series', url: '/series?demo', label: 'Series settings', ready: '.rw main.page h1' },
  { id: 'about', url: '/about?demo', label: 'About', ready: '.rw main.page h1' },
  { id: 'pc', url: '/pc?demo', label: 'This PC', ready: '.rw main.page h1', pcOnly: true },
];

/** @type {string[]} */
const errors = [];
/** @type {string[]} */
const failures = [];
/** @type {unknown[]} */
const shots = [];
const check = (/** @type {boolean} */ ok, /** @type {string} */ what) => { if (!ok) failures.push(what); };

// what the page shows: the pages of the menu, the current one, the main navigation, This PC anywhere, the button, the scroll
const MEASURE = () => {
  const q = (/** @type {string} */ s) => [...document.querySelectorAll(s)];
  const rw = document.querySelector('.rw');
  const hb = document.querySelector('.rw .hb')?.getBoundingClientRect();
  const menu = document.querySelector('.rw .menu');
  const mr = menu?.getBoundingClientRect();
  return {
    path: location.pathname,
    mode: rw?.getAttribute('data-mode'),
    menu: rw?.getAttribute('data-menu'),
    pages: q('.rw .pg').map((a) => (a.textContent ?? '').trim()),
    pagesVisible: q('.rw .pg').filter((a) => a.checkVisibility({ visibilityProperty: true })).map((a) => (a.textContent ?? '').trim()),
    current: q('.rw .pg[aria-current="page"]').map((a) => (a.textContent ?? '').trim()),
    nav: q('nav.nav a').map((a) => (a.textContent ?? '').trim()),
    thisPcAnywhere: (document.body.textContent ?? '').includes('This PC') || q('a[href="/pc"]').length > 0,
    hb: hb ? { w: Math.round(hb.width), h: Math.round(hb.height), inView: hb.left >= 0 && hb.top >= 0 && hb.right <= innerWidth && hb.bottom <= innerHeight } : null,
    menuBox: mr ? { x: Math.round(mr.x), w: Math.round(mr.width), visible: !!menu?.checkVisibility({ visibilityProperty: true }) && mr.right > 0 } : null,
    h1: document.querySelector('.rw main.page h1')?.textContent ?? null,
    overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
  };
};

/** @param {import('playwright-core').Page} page @param {string} dev @param {string} id @param {boolean} pcShown @param {string} label @param {boolean} save */
async function look(page, dev, id, pcShown, label, save = true) {
  await page.waitForTimeout(450);
  const m = await page.evaluate(MEASURE);
  const name = `${dev}-${id}-${m.menu}`;
  if (save) await page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: 'jpeg', quality: 80 });
  const want = pcShown ? ['Calendar', 'Series settings', 'This PC', 'About'] : ['Calendar', 'Series settings', 'About'];
  check(JSON.stringify(m.pages) === JSON.stringify(want), `${name}: the menu lists ${JSON.stringify(m.pages)}, wanted ${JSON.stringify(want)}`);
  check(JSON.stringify(m.current) === JSON.stringify([label]), `${name}: the current page is ${JSON.stringify(m.current)}, wanted ${label}`);
  check(pcShown || !m.thisPcAnywhere, `${name}: This PC (or a link to /pc) is in the page on a phone or a tablet`);
  check(pcShown || !m.nav.includes('This PC'), `${name}: the main navigation has This PC on a phone or a tablet`);
  check(pcShown === m.nav.includes('This PC') || m.nav.length === 0, `${name}: the main navigation ${JSON.stringify(m.nav)} and This PC disagree`);
  check(!!m.hb && m.hb.w >= 40 && m.hb.h >= 40 && m.hb.inView, `${name}: the hamburger button is missing, small or out of view ${JSON.stringify(m.hb)}`);
  check(!m.overflow, `${name}: the page scrolls sideways`);
  if (m.mode === 'narrow') check(m.menu === 'open' ? !!m.menuBox?.visible : !m.menuBox?.visible, `${name}: the drawer's visibility does not follow its state`);
  shots.push({ shot: save ? `${name}.jpg` : null, device: dev, page: id, ...m });
  return m;
}

/** @param {string} name @param {import('playwright-core').BrowserContextOptions} opts @param {(page: import('playwright-core').Page) => Promise<void>} run @param {string[]} [init] */
async function withPage(name, opts, run, init = []) {
  const ctx = await browser.newContext(opts);
  for (const s of init) await ctx.addInitScript(s);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  // the weather of a date in 2027 is refused by the forecast API whatever the layout: not an error of this change
  page.on('console', (m) => { if (m.type() === 'error' && !/status of 400/.test(m.text())) errors.push(`${name} console: ${m.text()}`); });
  try { await run(page); } catch (e) { failures.push(`${name}: ${String((/** @type {Error} */ (e)).message).split('\n')[0]} (at ${page.url()})`); } finally { await ctx.close(); }
}

const go = async (/** @type {import('playwright-core').Page} */ page, /** @type {string} */ url, /** @type {string} */ ready) => {
  await page.goto(`${BASE}${url}`, { waitUntil: 'domcontentloaded', timeout: 180_000 });
  await page.waitForSelector(ready, { timeout: 180_000 });
};

try {
  for (const [dev, opts, pcShown, wide] of DEVICES) {
    for (const p of PAGES) {
      if (p.pcOnly && !pcShown) continue;
      await withPage(`${dev} ${p.id}`, opts, async (page) => {
        await go(page, p.url, p.ready);
        const first = await look(page, dev, p.id, pcShown, p.label);
        check(first.mode === (wide ? 'wide' : 'narrow'), `${dev}-${p.id}: the menu is ${first.mode}, wanted ${wide ? 'wide' : 'narrow'}`);
        await page.locator('.rw .hb').click();
        const second = await look(page, dev, p.id, pcShown, p.label);
        check(second.menu !== first.menu, `${dev}-${p.id}: the button did not toggle the menu (${first.menu} then ${second.menu})`);
      });
    }

    // a phone or a tablet has no This PC: /pc goes to the calendar; a PC keeps it
    await withPage(`${dev} /pc`, opts, async (page) => {
      await page.goto(`${BASE}/pc?demo`, { waitUntil: 'domcontentloaded', timeout: 180_000 });
      await page.waitForSelector('.rw .hb', { timeout: 180_000 });
      const at = new URL(page.url()).pathname;
      check(pcShown ? at === '/pc' : at === '/', `${dev}: /pc ended at ${at}`);
    });

    // the behaviour: a page tap, the scrim and Escape close the drawer; the wide side menu stays as it was
    await withPage(`${dev} behaviour`, opts, async (page) => {
      await go(page, '/series?demo', '.rw main.page h1');
      const state = async () => page.locator('.rw').getAttribute('data-menu');
      if (!wide) {
        await page.locator('.rw .hb').click();
        check((await state()) === 'open', `${dev}: the button did not open the drawer`);
        await page.keyboard.press('Escape');
        check((await state()) === 'closed', `${dev}: Escape did not close the drawer`);
        await page.locator('.rw .hb').click();
        await page.waitForTimeout(400);
        // the scrim fills the frame, which on a tablet stands right of the rail: its own width, not the window's
        const box = await page.locator('.rw .scrim-m').boundingBox();
        await page.locator('.rw .scrim-m').click({ position: { x: (box?.width ?? 400) - 12, y: 300 }, timeout: 8000 });
        check((await state()) === 'closed', `${dev}: the scrim did not close the drawer`);
      }
      // from Series settings to About by the menu
      if (!wide || (await state()) === 'closed') await page.locator('.rw .hb').click();
      await page.waitForTimeout(300);
      await page.locator('.rw .pg', { hasText: 'About' }).click();
      await page.waitForSelector('.rw main.page .about', { timeout: 30_000 });
      check(new URL(page.url()).pathname === '/about', `${dev}: the About link went to ${page.url()}`);
      if (!wide) check((await state()) === 'closed', `${dev}: the drawer stayed open after a page tap`);
      else check((await state()) === 'open', `${dev}: the wide menu folded after a page tap`);
      // and back to the calendar, from the page that is not the calendar
      if (!wide) await page.locator('.rw .hb').click();
      await page.waitForTimeout(300);
      await page.locator('.rw .pg', { hasText: 'Calendar' }).click();
      await page.waitForSelector('.rw .shell .menu', { timeout: 30_000 });
      check(new URL(page.url()).pathname === '/', `${dev}: the Calendar link went to ${page.url()}`);
      check((await page.locator('.rw .hb').count()) === 1, `${dev}: the calendar has no hamburger button after the way back`);
    });
  }

  // the Series page with a signed-in user needs Firebase: its list markup is put into the demo page to check the frame's resets
  await withPage('series markup', { viewport: { width: 1366, height: 768 }, userAgent: UA.windows }, async (page) => {
    await go(page, '/series?demo', '.rw main.page h1');
    const styles = await page.evaluate(() => {
      const host = document.querySelector('.rw main.page .page-in');
      if (!host) return null;
      host.insertAdjacentHTML('beforeend', '<ul class="series"><li><strong>Formula 1</strong> 2026: 24 rounds</li><li><strong>Formula 2</strong> 2026: 14 rounds</li></ul><h2>Heading</h2><ul id="plain"><li>a plain list</li></ul><p>A paragraph.</p>');
      const cs = (/** @type {string} */ s) => { const e = document.querySelector(s); return e ? getComputedStyle(e) : null; };
      return { seriesType: cs('.rw .page ul.series')?.listStyleType, seriesPad: cs('.rw .page ul.series')?.paddingLeft, plainType: cs('#plain')?.listStyleType, plainPad: cs('#plain')?.paddingLeft, h2Margin: cs('.rw .page h2')?.marginTop, pMargin: cs('.rw .page p')?.marginTop };
    });
    check(styles?.seriesType === 'none' && styles.seriesPad === '0px', `the series list keeps no bullets and no padding: ${JSON.stringify(styles)}`);
    check(styles?.plainType === 'disc' && styles.plainPad !== '0px', `a plain list keeps its bullets: ${JSON.stringify(styles)}`);
    check(styles?.h2Margin !== '0px' && styles?.pMargin !== '0px', `headings and paragraphs keep their margins: ${JSON.stringify(styles)}`);
    await page.screenshot({ path: path.join(OUT, 'pc-series-markup.jpg'), type: 'jpeg', quality: 80 });
    shots.push({ shot: 'pc-series-markup.jpg', styles });
  });

  // the light theme (System follows the device): the frame around a page in the light look
  for (const [dev, opts] of [DEVICES[0], DEVICES[3]]) {
    await withPage(`light ${dev}`, { ...opts, colorScheme: 'light' }, async (page) => {
      await go(page, '/about?demo', '.rw main.page h1');
      await page.locator('.rw .hb').click();
      if (dev === 'pc') await page.locator('.rw .hb').click();
      await page.waitForTimeout(450);
      await page.screenshot({ path: path.join(OUT, `light-${dev}-about.jpg`), type: 'jpeg', quality: 80 });
      shots.push({ shot: `light-${dev}-about.jpg` });
    });
  }

  // devices without pictures: an iPad that asks for the desktop site (a Mac user agent, 5 touch points), a Linux agent with a finger and no hover
  /** @type {[string, import('playwright-core').BrowserContextOptions, string[]][]} */
  const EXTRA = [
    ['ipados-desktop-site', { viewport: { width: 1180, height: 820 }, hasTouch: true, userAgent: UA.macDesktopSite }, ["Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 });"]],
    ['linux-touch', { viewport: { width: 412, height: 800 }, isMobile: true, hasTouch: true, userAgent: UA.linux }, []],
  ];
  for (const [dev, opts, init] of EXTRA) {
    await withPage(dev, opts, async (page) => {
      await go(page, '/series?demo', '.rw main.page h1');
      const media = await page.evaluate(() => ({ coarse: matchMedia('(pointer: coarse)').matches, noHover: matchMedia('(hover: none)').matches, touch: navigator.maxTouchPoints }));
      const m = await look(page, dev, 'series', false, 'Series settings', dev === 'ipados-desktop-site');
      shots.push({ extra: dev, media, pages: m.pages });
    }, init);
  }
} finally {
  await browser.close();
  await vite.close();
}

const report = { errors, failures, shots };
fs.writeFileSync(path.join(OUT, 'report.json'), `${JSON.stringify(report, null, 1)}\n`);
console.log(JSON.stringify({ errors, failures, shots: shots.length }, null, 1));
if (errors.length || failures.length) process.exitCode = 1;
