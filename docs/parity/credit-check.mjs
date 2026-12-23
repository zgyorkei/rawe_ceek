// @ts-check
// RW.VIEWS.PHOTO-CREDITS.MAKE: the photo credit (the small info mark, the user's pick A), tried in every form of the
// app over the demo data: a PC-sized Chrome window (1400 x 900, what the desktop app opens at), the same Chrome window
// narrowed to 700 px (the calendar then draws its narrow layout) and a phone (390 x 844, touch), the PC and the phone in
// both themes. In the month, the list and the weekend view it checks the mark (or the line) is there, is beside the day
// number, has a tap area big enough, opens the full credit under itself inside the frame and over what would clip it,
// and closes on a second tap, Escape, a tap outside, a scroll and Tab leaving it; that its links open in a new tab; and
// that the credit says the same in every form. Chrome is launched by Playwright itself, over a pipe: never a remote
// debugging port. Writes docs/parity/credit/results.json and a picture per form, theme and view.
//
//   node docs/parity/credit-check.mjs [the folder of playwright-core, when this repository does not have it installed]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '../..');
const OUT = path.join(ROOT, 'docs/parity/credit');
const PORT = 5311;
const BASE = `http://127.0.0.1:${PORT}`;
const pw = process.argv[2];
/** @type {typeof import('playwright-core')} */
const { chromium } = pw ? await import(pathToFileURL(path.join(pw, 'index.mjs')).href) : await import(/* @vite-ignore */ 'playwright-core');
process.env.VITE_PUBLIC_ORIGIN ??= 'https://rawe-ceek.example';
const { createServer } = await import('vite');

fs.mkdirSync(OUT, { recursive: true });
const vite = await createServer({ root: ROOT, configFile: path.join(ROOT, 'vite.config.ts'), server: { host: '127.0.0.1', port: PORT, strictPort: true, hmr: false }, logLevel: 'warn' });
await vite.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: true });

const FORMS = [
  { id: 'pc', viewport: { width: 1400, height: 900 }, touch: false, mode: 'wide', themes: ['dark', 'light'], area: 24 },
  { id: 'narrow-window', viewport: { width: 700, height: 900 }, touch: false, mode: 'narrow', themes: ['dark'], area: 40 },
  { id: 'phone', viewport: { width: 390, height: 844 }, touch: true, mode: 'narrow', themes: ['dark', 'light'], area: 40 },
].filter((f) => !process.argv[3] || f.id === process.argv[3]);

/** @type {string[]} */
const errors = [];
/** @type {{ form: string, theme: string, view: string, check: string, ok: boolean, seen: string }[]} */
const results = [];
/** The full credit's text per form, theme and view, for the parity check. @type {Record<string, string>} */
const texts = {};
const R = { form: '', theme: '', view: '' };
/** @param {string} check @param {boolean} ok @param {string} seen */
function record(check, ok, seen) {
  results.push({ ...R, check, ok, seen });
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${R.form}/${R.theme}/${R.view} ${check}: ${seen}`);
}

/** @param {import('playwright-core').Page} page @param {{ touch: boolean }} f @param {import('playwright-core').Locator} loc */
const press = (page, f, loc) => (f.touch ? loc.tap() : loc.click());
const popup = (/** @type {import('playwright-core').Page} */ page) => page.locator('.rw .pcp');

/** How far a point, moved outwards from the button's centre, still lands on the button (its ::after included). */
const hitArea = (/** @type {import('playwright-core').Locator} */ btn) =>
  btn.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const on = (/** @type {number} */ x, /** @type {number} */ y) => {
      const t = document.elementFromPoint(x, y);
      return !!t && el.contains(t);
    };
    const reach = (/** @type {number} */ dx, /** @type {number} */ dy) => {
      let n = 0;
      while (n < 80 && on(cx + dx * (n + 1), cy + dy * (n + 1))) n += 1;
      return n;
    };
    return { w: reach(-1, 0) + reach(1, 0) + 1, h: reach(0, -1) + reach(0, 1) + 1, box: { w: Math.round(r.width), h: Math.round(r.height) } };
  });

/** A view that cannot be run to its end is a failed check with the reason (and a picture of where it stopped), not the end of the whole run. @param {import('playwright-core').Page} page @param {() => Promise<void>} run */
async function attempt(page, run) {
  try {
    await run();
  } catch (e) {
    const on = await page.evaluate(() => {
      const t = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
      return `${document.querySelector('.rw')?.getAttribute('data-menu')} menu, on top in the middle: ${t?.tagName}.${t?.className}, popups ${document.querySelectorAll('.rw .pcp').length}`;
    }).catch(() => '?');
    await page.screenshot({ path: path.join(OUT, `stopped-${R.form}-${R.theme}-${R.view}.jpg`), type: 'jpeg', quality: 50 }).catch(() => undefined);
    record('runs to its end', false, `${(e instanceof Error ? e.message : String(e)).split('\n').slice(0, 14).join(' / ')} [${on}]`);
  }
}

/**
 * One credit button, all its behaviour.
 * @param {import('playwright-core').Page} page @param {(typeof FORMS)[number]} f @param {string} theme @param {'month' | 'list' | 'weekend'} view
 * @param {import('playwright-core').Locator} btn
 */
async function exercise(page, f, theme, view, btn) {
  const variant = (await btn.getAttribute('class'))?.includes('line') ? 'line' : 'mark';
  await btn.scrollIntoViewIfNeeded();
  record('is a real button with a name', (await btn.evaluate((e) => e.tagName)) === 'BUTTON' && ((await btn.getAttribute('aria-label')) ?? '').length > 5, `${variant}, "${await btn.getAttribute('aria-label')}"`);
  if (variant === 'line') record('shows a short line first', /^Photo: .+, .+$/.test((await btn.locator('.pcs').innerText()).trim()), (await btn.locator('.pcs').innerText()).trim());

  const area = await hitArea(btn);
  record(`tap area is at least ${f.area} px each way`, area.w >= f.area && area.h >= f.area, `${area.w} x ${area.h} (the button ${area.box.w} x ${area.box.h})`);

  if (view === 'month') {
    const rel = await btn.evaluate((el) => {
      const cell = /** @type {HTMLElement} */ (el.closest('.cell'));
      // RW.PLACE-NAME.UNDER-FLAG: the header is flag, place, date, one under the other; the mark is in the corner of its
      // cell, beside the flag row, and covers neither the place nor the day number (the circle is 18 px in a bigger tap box)
      const circle = /** @type {HTMLElement} */ (el.querySelector('.pci') ?? el).getBoundingClientRect();
      const a = el.getBoundingClientRect();
      const c = cell.getBoundingClientRect();
      const hit = (/** @type {string} */ sel) => {
        const r = cell.querySelector(sel)?.getBoundingClientRect();
        return !!r && circle.left < r.right && circle.right > r.left && circle.top < r.bottom && circle.bottom > r.top;
      };
      return { overPlace: hit('.hd .loc'), overDate: hit('.hd .dn'), inCell: a.left >= c.left && a.right <= c.right && a.top >= c.top && a.bottom <= c.bottom };
    });
    record('sits in the corner of its cell, clear of the place and the day number', !rel.overPlace && !rel.overDate && rel.inCell, `over the place ${rel.overPlace}, over the day number ${rel.overDate}, in the cell ${rel.inCell}`);
  }

  // open
  await press(page, f, btn);
  await popup(page).waitFor({ state: 'visible', timeout: 5000 });
  await page.waitForFunction(() => document.activeElement?.classList.contains('pcp'), undefined, { timeout: 3000 }).catch(() => undefined);
  const open = await page.evaluate(() => {
    const p = /** @type {HTMLElement} */ (document.querySelector('.rw .pcp'));
    const b = /** @type {HTMLElement} */ (document.querySelector('.rw .pc.on'));
    const fr = document.querySelector('.rw')?.getBoundingClientRect();
    const pb = p.getBoundingClientRect();
    const bb = b.getBoundingClientRect();
    const host = /** @type {HTMLElement} */ (b.closest('.cell, .lh, .wh')).getBoundingClientRect();
    const tops = [[pb.left + pb.width / 2, pb.top + pb.height / 2], [pb.left + 4, pb.top + 4], [pb.right - 4, pb.top + 4], [pb.left + 4, pb.bottom - 4], [pb.right - 4, pb.bottom - 4]].map(([x, y]) => p.contains(document.elementFromPoint(x, y)));
    return {
      expanded: b.getAttribute('aria-expanded'),
      controls: b.getAttribute('aria-controls') === p.id && p.id.length > 0,
      role: p.getAttribute('role'),
      focus: document.activeElement === p,
      inFrame: !!fr && pb.left >= fr.left - 0.5 && pb.right <= fr.right + 0.5 && pb.top >= fr.top - 0.5 && pb.bottom <= fr.bottom + 0.5,
      notOverButton: pb.top >= bb.bottom - 0.5 || pb.bottom <= bb.top + 0.5,
      topmost: tops.every(Boolean),
      width: Math.round(pb.width),
      hostWidth: Math.round(host.width),
      frameWidth: Math.round(fr?.width ?? 0),
      text: p.innerText.replace(/\s+/g, ' ').trim(),
      label: p.getAttribute('aria-label') ?? '',
      links: [...p.querySelectorAll('a')].map((a) => ({ href: a.href, target: a.target, rel: a.rel, name: a.getAttribute('aria-label') })),
      sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    };
  });
  record('opens the full credit, the button says it is expanded', open.expanded === 'true' && open.controls && open.role === 'dialog', `aria-expanded ${open.expanded}, controls ${open.controls}, role ${open.role}`);
  record('moves the focus into the credit', open.focus, String(open.focus));
  record('is inside the calendar and over everything that would clip it', open.inFrame && open.topmost, `inside the frame ${open.inFrame}, on top at 5 points ${open.topmost}`);
  record('does not cover its own button', open.notOverButton, String(open.notOverButton));
  record(f.mode === 'wide' ? 'is 280 px wide (or the frame\'s width less its margins)' : 'is as wide as the card, the banner or the header', f.mode === 'wide' ? open.width === Math.min(280, open.frameWidth - 16) : Math.abs(open.width - Math.min(open.hostWidth, open.frameWidth - 16)) <= 1, `${open.width} px (card ${open.hostWidth}, frame ${open.frameWidth})`);
  record('names the picture, its author and its licence, and says where it is from', /^.+ by .+ Via Wikimedia Commons; .*faded.*\.$/.test(open.text) && /file page/.test(open.text), open.text);
  record('has its links open in a new tab', open.links.length >= 1 && open.links.every((l) => l.target === '_blank' && /noopener/.test(l.rel) && /^https?:/.test(l.href) && (l.name ?? '').length > 5), open.links.map((l) => `${l.name} -> ${l.href}`).join(' | '));
  record('does not scroll the page sideways', !open.sideways, String(!open.sideways));
  texts[`${f.id}/${theme}/${view}`] = `${open.label}: ${open.text}`;
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT, `${f.id}-${theme}-${view}.jpg`), type: 'jpeg', quality: 58 });

  // close: Escape gives the focus back to the button
  await page.keyboard.press('Escape');
  await popup(page).waitFor({ state: 'detached', timeout: 3000 });
  const back = await btn.evaluate((e) => ({ focus: document.activeElement === e, expanded: e.getAttribute('aria-expanded') }));
  record('Escape closes it and gives the focus back to the button', back.focus && back.expanded === 'false', `focus on the button ${back.focus}, aria-expanded ${back.expanded}`);

  // a second tap closes it
  await press(page, f, btn);
  await popup(page).waitFor({ state: 'visible', timeout: 5000 });
  await press(page, f, btn);
  await popup(page).waitFor({ state: 'detached', timeout: 3000 });
  record('a second tap on the button closes it', true, 'closed');

  // a tap outside closes it, and does nothing else
  await press(page, f, btn);
  await popup(page).waitFor({ state: 'visible', timeout: 5000 });
  // (on the emptiest stretch of the top bar, the farthest from every control: a tap on a control would also use the control, which is
  // right but not what is tried here, and a phone's browser moves a tap that lands next to a button onto the button)
  const away = await page.evaluate(() => {
    const bar = document.querySelector('.rw .bar');
    if (!bar) return null;
    const r = bar.getBoundingClientRect();
    const controls = [...bar.querySelectorAll('button, a, input, label, select')].map((c) => c.getBoundingClientRect());
    const far = (x, y) => Math.min(...controls.map((c) => Math.hypot(Math.max(c.left - x, 0, x - c.right), Math.max(c.top - y, 0, y - c.bottom))));
    let best = null;
    for (let x = r.left + 2; x < r.right; x += 3) {
      const y = r.top + r.height / 2;
      if (document.elementFromPoint(x, y) !== bar) continue;
      const d = far(x, y);
      if (!best || d > best.d) best = { x, y, d };
    }
    return best && best.d >= 10 ? best : null;
  });
  if (!away) throw new Error('no empty stretch of the top bar, 10 px clear of every control, to tap');
  if (f.touch) await page.touchscreen.tap(away.x, away.y);
  else await page.mouse.click(away.x, away.y);
  const gone = await popup(page).waitFor({ state: 'detached', timeout: 3000 }).then(() => true, () => false);
  const sheet = await page.locator('.rw .pop').count();
  record('a tap outside closes it and opens nothing else', gone && sheet === 0, `closed ${gone}, day sheet opened ${sheet > 0}`);

  // the keyboard: Enter opens, Tab walks through its links and leaves it, back on the button
  if (!f.touch) {
    await btn.focus();
    await page.keyboard.press('Enter');
    await popup(page).waitFor({ state: 'visible', timeout: 5000 });
    await page.waitForFunction(() => document.activeElement?.classList.contains('pcp'), undefined, { timeout: 3000 }).catch(() => undefined);
    let presses = 0;
    while ((await popup(page).count()) > 0 && presses < 6) {
      await page.keyboard.press('Tab');
      presses += 1;
    }
    const kb = await btn.evaluate((e) => document.activeElement === e);
    record('Enter opens it; Tab leaves it and lands back on the button', presses >= 2 && (await popup(page).count()) === 0 && kb, `${presses} Tab presses, focus on the button ${kb}`);
  }

  // a scroll closes it (where the view scrolls)
  await press(page, f, btn);
  await popup(page).waitFor({ state: 'visible', timeout: 5000 });
  const scrolled = await page.evaluate(() => {
    let e = document.querySelector('.rw .pc.on')?.parentElement ?? null;
    while (e && e !== document.body) {
      if (/(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1) {
        e.scrollTop += e.scrollTop > 40 ? -30 : 30;
        return true;
      }
      e = e.parentElement;
    }
    return false;
  });
  if (scrolled) {
    const closed = await popup(page).waitFor({ state: 'detached', timeout: 3000 }).then(() => true, () => false);
    record('a scroll closes it', closed, String(closed));
  } else {
    record('a scroll closes it', true, 'this view does not scroll: not applicable');
    await page.keyboard.press('Escape');
  }
  await popup(page).waitFor({ state: 'detached', timeout: 3000 }).catch(() => undefined);
}

try {
  for (const f of FORMS) {
    for (const theme of /** @type {const} */ (f.themes)) {
      R.form = f.id;
      R.theme = theme;
      R.view = 'load';
      const ctx = await browser.newContext({ viewport: f.viewport, colorScheme: theme, ...(f.touch ? { deviceScaleFactor: 2, isMobile: true, hasTouch: true } : {}) });
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(`${f.id}/${theme}: ${e.message}`));
      page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push(`${f.id}/${theme} console: ${m.text()}`); });
      await page.goto(`${BASE}/?demo`).catch(async () => { await page.waitForTimeout(3000); await page.goto(`${BASE}/?demo`); });
      await page.waitForSelector('.rw .fab', { timeout: 60_000 });
      const mode = await page.locator('.rw').getAttribute('data-mode');
      record('draws the layout of its form', mode === f.mode, `data-mode ${mode}`);

      // the month: on a wide window each day's cell; on a narrow one the day card of the chosen day
      R.view = 'month';
      await page.locator('.rw .seg button', { hasText: 'Month' }).click();
      await page.waitForSelector('.rw .month', { timeout: 30_000 });
      /** @type {import('playwright-core').Locator | null} */
      let mark = null;
      if (f.mode === 'wide') {
        mark = page.locator('.rw .month .cell.ev .pc.mark').first();
      } else {
        const days = page.locator('.rw .month.narrow .cc.ev');
        const n = await days.count();
        for (let i = 0; i < n && !mark; i += 1) {
          await press(page, f, days.nth(i));
          if ((await page.locator('.rw .daycard .pc.mark').count()) === 1) mark = page.locator('.rw .daycard .pc.mark');
        }
      }
      if (mark && (await mark.count()) > 0) { const m = mark; await attempt(page, () => exercise(page, f, theme, 'month', m)); }
      else record('has a credit mark on a day with a picture', false, 'no cell with a mark found');

      R.view = 'list';
      await page.locator('.rw .seg button', { hasText: 'List' }).click();
      await page.waitForSelector('.rw .list', { timeout: 30_000 });
      const line = page.locator('.rw .list .lg .pc.line').first();
      if ((await line.count()) > 0) await attempt(page, () => exercise(page, f, theme, 'list', line));
      else record('has a credit line on the list banner', false, 'none found');

      R.view = 'weekend';
      await page.locator('.rw .seg button', { hasText: 'Weekend' }).click();
      await page.waitForSelector('.rw .wcard', { timeout: 30_000 });
      const card = page.locator('.rw .wcard .pc.line').first();
      if ((await card.count()) > 0) await attempt(page, () => exercise(page, f, theme, 'weekend', card));
      else record('has a credit line on the weekend card', false, 'none found');

      // a resize closes it (once, on the PC window)
      if (f.id === 'pc' && theme === 'dark') {
        R.view = 'list';
        await page.locator('.rw .seg button', { hasText: 'List' }).click();
        await page.waitForSelector('.rw .list .lg .pc.line', { timeout: 30_000 });
        await page.locator('.rw .list .lg .pc.line').first().click();
        await popup(page).waitFor({ state: 'visible', timeout: 5000 });
        await page.setViewportSize({ width: 1300, height: 900 });
        const gone = await popup(page).waitFor({ state: 'detached', timeout: 3000 }).then(() => true, () => false);
        record('a resize closes it', gone, String(gone));
      }
      await ctx.close();
    }
  }

  // parity: the same round says the same in every form and theme (the list's first banner is the same round everywhere)
  R.form = 'all';
  R.theme = 'all';
  R.view = 'list';
  const lists = Object.entries(texts).filter(([k]) => k.endsWith('/list'));
  const distinct = new Set(lists.map(([, v]) => v));
  const want = FORMS.reduce((n, f) => n + f.themes.length, 0);
  record('the credit says the same in every form and theme', lists.length === want && distinct.size === 1, `${lists.length} of ${want} forms and themes, ${distinct.size} distinct text${distinct.size === 1 ? '' : 's'}: ${[...distinct][0] ?? ''}`);
  record('no page error and no console error', errors.length === 0, errors.length === 0 ? 'none' : errors.join(' | '));
} finally {
  await browser.close();
  await vite.close();
  const failed = results.filter((r) => !r.ok);
  fs.writeFileSync(path.join(OUT, process.argv[3] ? `results-${process.argv[3]}.json` : 'results.json'), `${JSON.stringify({ checked: results.length, failed: failed.length, errors, results }, null, 1)}\n`);
  console.log(`\n${results.length - failed.length} of ${results.length} checks ok`);
  if (failed.length > 0) process.exitCode = 1;
}
