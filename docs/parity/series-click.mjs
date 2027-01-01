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
const args = process.argv.slice(2);
// --prod: the built site (npm run build first) through vite preview, with its service worker, as the desktop app serves it
const prod = args.includes('--prod');
// --url=https://rawe-ceek.vercel.app: the deployed site itself (signed out, so no race data: the menu is there, the calendar shows
// "Sign in"); nothing is started here and no ?demo is added
const remote = args.find((a) => a.startsWith('--url='))?.slice('--url='.length);
const BASE = remote ?? `http://127.0.0.1:${PORT}`;
const DEMO = remote ? '' : '?demo';
const pw = args.find((a) => !a.startsWith('--'));
/** @type {typeof import('playwright-core')} */
const { chromium } = pw ? await import(pathToFileURL(path.join(pw, 'index.mjs')).href) : await import(/* @vite-ignore */ 'playwright-core');
process.env.VITE_PUBLIC_ORIGIN ??= 'https://rawe-ceek.example';

/** @type {{ close: () => Promise<void> }} */
let vite = { close: async () => {} };
if (!remote) {
  const { createServer, preview } = await import('vite');
  const server = prod
    ? await preview({ root: ROOT, configFile: path.join(ROOT, 'vite.config.ts'), preview: { host: '127.0.0.1', port: PORT, strictPort: true } })
    : await createServer({ root: ROOT, configFile: path.join(ROOT, 'vite.config.ts'), server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false }, logLevel: 'warn' });
  if ('listen' in server) await server.listen();
  vite = server;
}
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

/**
 * @param {import('playwright-core').BrowserContextOptions} options
 * @param {string} [url]
 * @param {boolean} [withSecret] false: a device that never had the feed secret pasted (every new device), where each row's calendar
 *   button is a disabled button and not a link; this is the state the user reported from ("a disabled icon instead of the pointer")
 */
async function open(options, url = `${BASE}/${DEMO}`, withSecret = true) {
  const ctx = await browser.newContext(options);
  if (withSecret) await ctx.addInitScript(() => localStorage.setItem('rw.feedsecret.v1', 'stand-in-secret-for-the-screens-0000'));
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
    if (remote) return 'skipped: the deployed site shows no race data until someone signs in';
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

  // The layout sweep: whatever the window (a laptop at 150 percent scaling is 910 x 512 CSS px, a small Chrome app window,
  // a phone turned sideways), the element at the centre of each series row must be that row's own button, and the row's
  // calendar button the element at its own centre. elementFromPoint is the same hit test a real click uses.
  const SIZES = [[320, 568], [375, 667], [414, 896], [600, 800], [768, 1024], [859, 600], [860, 600], [910, 512], [1024, 600], [1280, 720], [1366, 768], [1600, 900], [1920, 1080]];
  for (const variant of ['open', 'folded']) {
    const sweep = await open({ viewport: { width: 1400, height: 900 } });
    await sweep.page.evaluate((v) => localStorage.setItem('rw.prefs.v1', JSON.stringify({ menuOpen: v === 'open' })), variant);
    await sweep.page.reload();
    await sweep.page.waitForSelector('.rw .si', { state: 'attached', timeout: 60_000 });
    await check(`layout sweep (${variant}): each row's own button is under its centre, ${SIZES.length} window sizes`, async () => {
      const bad = [];
      for (const [w, h] of SIZES) {
        await sweep.page.setViewportSize({ width: w, height: h });
        await sweep.page.waitForTimeout(250);
        if ((await sweep.page.locator('.rw').getAttribute('data-mode')) === 'narrow' && (await sweep.page.locator('.rw').getAttribute('data-menu')) !== 'open') {
          await sweep.page.locator('.rw .hb').click({ timeout: 5000 });
          await sweep.page.waitForTimeout(350);
        }
        const hits = await sweep.page.evaluate(() => {
          const out = [];
          for (const li of document.querySelectorAll('.rw .si')) {
            const btn = li.querySelector(':scope > button:not(.cal-add)');
            if (!btn) { out.push('no button'); continue; }
            btn.scrollIntoView({ block: 'center' });
            const r = btn.getBoundingClientRect();
            // the left part of the row: the car and the name, clear of the calendar button at its right
            const at = document.elementFromPoint(r.left + Math.min(40, r.width / 3), r.top + r.height / 2);
            if (!at || !btn.contains(at)) out.push(`${li.textContent?.slice(0, 16)} covered by ${at ? `${at.tagName}.${at.className}` : 'nothing'}`);
          }
          return out;
        });
        for (const h1 of hits) bad.push(`${w}x${h}: ${h1}`);
      }
      if (bad.length) throw new Error(bad.slice(0, 5).join('; '));
      return `no row covered at any of ${SIZES.length} sizes`;
    });
    await sweep.ctx.close();
  }

  // A short window (a laptop at 150 percent scaling, the Chrome app's own title bar): the Pages section sits above the series, so
  // the lower rows are below the fold. The user reaches them only by scrolling the menu with the wheel, then clicks at the
  // row's own coordinates: no scrollIntoView and no Playwright auto-scroll in between.
  for (const [w, h] of [[1280, 560], [1024, 480], [910, 512]]) {
    const short = await open({ viewport: { width: w, height: h } });
    await check(`short window ${w}x${h}: wheel-scroll the menu, then click the last series row at its own coordinates`, async () => {
      const p = short.page;
      if ((await p.locator('.rw').getAttribute('data-mode')) === 'narrow') {
        await p.locator('.rw .hb').click({ timeout: 5000 });
        await p.waitForTimeout(400);
      }
      const menuBox = await p.locator('.rw .menu').boundingBox();
      if (!menuBox) throw new Error('the menu has no box');
      const info = await p.evaluate(() => { const m = document.querySelector('.rw .menu'); return { sh: m?.scrollHeight ?? 0, ch: m?.clientHeight ?? 0, ov: m ? getComputedStyle(m).overflowY : '' }; });
      await p.mouse.move(menuBox.x + 60, menuBox.y + 120);
      const last = p.locator('.rw .si').last().locator(':scope > button:not(.cal-add)');
      const vh = await p.evaluate(() => window.innerHeight);
      /** @type {{ x: number, y: number, width: number, height: number } | null} */
      let box = null;
      // a little at a time, as a hand on the wheel does, until the last row is wholly on screen
      for (let i = 0; i < 40; i++) {
        box = await last.boundingBox();
        if (box && box.y >= 0 && box.y + box.height <= vh) break;
        await p.mouse.wheel(0, 60);
        await p.waitForTimeout(60);
      }
      await p.waitForTimeout(150);
      box = await last.boundingBox();
      const top = await p.evaluate(() => document.querySelector('.rw .menu')?.scrollTop ?? 0);
      if (!box) throw new Error('the last row has no box');
      if (box.y < 0 || box.y + box.height > vh) throw new Error(`the last row is not on screen after the wheel (y ${Math.round(box.y)}, height ${Math.round(box.height)}, window ${vh}; menu scrollHeight ${info.sh}, clientHeight ${info.ch}, overflow-y ${info.ov}, scrollTop ${top})`);
      await p.mouse.click(box.x + 40, box.y + box.height / 2);
      await p.waitForTimeout(200);
      if ((await last.getAttribute('aria-pressed')) !== 'false') throw new Error('the click at the row’s coordinates did not hide it');
      return `reached by the wheel (scrollTop ${top} of ${info.sh - info.ch}), a click hid it`;
    });
    await short.ctx.close();
  }

  // A touchscreen PC: a wide window whose taps are touch events, on the off-season clock of 1 Jan 2027 (the day this was reported:
  // no round is near, the month is empty), where hiding or showing a series changes nothing in the calendar itself.
  const touchPc = await open({ viewport: { width: 1280, height: 720 }, hasTouch: true }, `${BASE}/${DEMO ? `${DEMO}&at=2027-01-01T08:00:00Z` : ''}`);
  await check('touchscreen PC, off-season clock: tap a series row twice, the row itself shows it', async () => toggleRow(touchPc.page, (b) => b.tap({ timeout: 5000 })));
  await check('touchscreen PC, off-season clock: click a series row twice', async () => toggleRow(touchPc.page, (b) => b.click({ timeout: 5000 }), 3));
  await touchPc.ctx.close();

  // THE CAUSE (the user, 1 Jan 2027: "it click on the whole menu item, shows a disabled icon instead of the mouse pointer"): on a device
  // that never had the feed secret pasted, a row's calendar button is a disabled <button class="cal-add">, a direct child of the row,
  // and the row's own rule (.si > button: width 100%, min-height 54px) also matched it, so it lay over the whole row and swallowed
  // every click. Every check above ran with the secret set (the button is then a link, which that rule does not match).
  const bare = await open({ viewport: { width: 1400, height: 900 } }, `${BASE}/${DEMO}`, false);
  const bp = bare.page;
  await check('no feed secret on this device: the calendar buttons are disabled, and small, at the right end of the row', async () => {
    const boxes = await bp.evaluate(() => [...document.querySelectorAll('.rw .si')].map((li) => {
      const add = li.querySelector('.cal-add');
      const r = add?.getBoundingClientRect();
      const row = li.getBoundingClientRect();
      return { tag: add?.tagName, disabled: add instanceof HTMLButtonElement ? add.disabled : null, w: Math.round(r?.width ?? 0), h: Math.round(r?.height ?? 0), rowW: Math.round(row.width) };
    }));
    const wrong = boxes.filter((b) => b.tag !== 'BUTTON' || !b.disabled || b.w > 40 || b.h > 40);
    if (wrong.length) throw new Error(`a disabled calendar button is not 34 x 34 px: ${JSON.stringify(wrong[0])} (the row is ${wrong[0].rowW} px wide)`);
    return `${boxes.length} disabled calendar buttons, each ${boxes[0].w} x ${boxes[0].h} px in a row ${boxes[0].rowW} px wide`;
  });
  await check('no feed secret: the pointer over the row is the row button\'s own, not the not-allowed sign', async () => {
    const seen = await bp.evaluate(() => [...document.querySelectorAll('.rw .si')].map((li) => {
      const btn = li.querySelector(':scope > button:not(.cal-add)');
      if (!btn) return 'no button';
      const r = btn.getBoundingClientRect();
      const at = document.elementFromPoint(r.left + Math.min(40, r.width / 3), r.top + r.height / 2);
      return at && btn.contains(at) ? `ok ${getComputedStyle(at).cursor}` : `covered by ${at?.tagName}.${at?.className} (cursor ${at ? getComputedStyle(at).cursor : ''})`;
    }));
    const bad = seen.filter((s) => !s.startsWith('ok') || s.includes('not-allowed'));
    if (bad.length) throw new Error(`${bad.length} of ${seen.length} rows: ${bad[0]}`);
    return `${seen.length} rows take the pointer themselves`;
  });
  await check('no feed secret, wide rail open: click every row twice', async () => {
    const n = await bp.locator('.rw .si').count();
    for (let i = 0; i < n; i++) await toggleRow(bp, (b) => b.click({ timeout: 5000 }), i);
    return `${n} rows, each hidden and shown again`;
  });
  await check('no feed secret, wide rail open: a click at the row\'s own coordinates hides the row', async () => {
    const btn = bp.locator('.rw .si').nth(1).locator(':scope > button:not(.cal-add)');
    const box = await btn.boundingBox();
    if (!box) throw new Error('the row has no box');
    await bp.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await bp.waitForTimeout(150);
    if ((await btn.getAttribute('aria-pressed')) !== 'false') throw new Error('a click in the middle of the row did not hide it');
    await bp.mouse.click(box.x + 40, box.y + 8);
    await bp.waitForTimeout(150);
    if ((await btn.getAttribute('aria-pressed')) !== 'true') throw new Error('a click near the top left of the row did not show it again');
    return 'the middle and the top left of the row both take the click';
  });
  await check('no feed secret, wide rail folded: click a series row twice', async () => {
    await bp.locator('.rw .hb').click({ timeout: 5000 });
    if ((await bp.locator('.rw').getAttribute('data-menu')) !== 'closed') throw new Error('the rail did not fold');
    return toggleRow(bp, (b) => b.click({ timeout: 5000 }));
  });
  await bare.ctx.close();

  const barePhone = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, `${BASE}/${DEMO}`, false);
  await check('no feed secret, phone drawer: tap every series row twice', async () => {
    await barePhone.page.locator('.rw .hb').tap({ timeout: 5000 });
    await barePhone.page.waitForTimeout(400);
    const n = await barePhone.page.locator('.rw .si').count();
    for (let i = 0; i < n; i++) await toggleRow(barePhone.page, (b) => b.tap({ timeout: 5000 }), i);
    return `${n} rows, each hidden and shown again`;
  });
  await barePhone.ctx.close();

  const series = await open({ viewport: { width: 1400, height: 900 } }, `${BASE}/series${DEMO}`);
  await check('the menu of the Series settings page: click a series row twice', async () => toggleRow(series.page, (b) => b.click({ timeout: 5000 })));
  await series.ctx.close();
} finally {
  await browser.close();
  await vite.close();
}
const failed = results.filter((r) => !r.ok).length;
console.log(`${results.length - failed} of ${results.length} ok`);
process.exit(failed ? 1 : 0);
