/* RW.CARS.DESIGN checks: all five pages at 1440 and 390 wide in Edge (launched by Playwright over the pipe, no debugging port).
   Per page and width: no console errors or page errors, document.scrollWidth <= innerWidth, no outside requests, no em or en dash, screenshot.
   Index only: six textareas, every comment reaches the answer text, the Formula E toggle flips the colour class, Copy does not throw.
   Run: node art/cars/build/check.cjs [screenshot dir]  (the dir defaults to the OS temp folder, subfolder rw-cars-check) */
'use strict';
const path = require('path');
const fs = require('fs');
const os = require('os');
const { chromium } = require('C:/git_accenture/ai-project-hub/node_modules/playwright-core');

const dir = path.resolve(__dirname, '..', '..', 'proposals');
const shots = process.argv[2] || path.join(os.tmpdir(), 'rw-cars-check');
fs.mkdirSync(shots, { recursive: true });
const pages = ['RW.CARS.DESIGN.html', 'RW.CARS.DESIGN-a.html', 'RW.CARS.DESIGN-b.html', 'RW.CARS.DESIGN-c.html', 'RW.CARS.DESIGN-d.html'];
const widths = [{ w: 1440, h: 900 }, { w: 390, h: 844 }];
let fails = 0;
const say = (ok, msg) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + msg); };

(async () => {
  const browser = await chromium.launch({ channel: 'msedge' });
  for (const f of pages) {
    const file = path.join(dir, f);
    const text = fs.readFileSync(file, 'utf8');
    say(!/[\u2013\u2014]/.test(text), f + ': no em or en dash');
    say(!/(src|href)\s*=\s*["']https?:/i.test(text) && !/url\(\s*["']?https?:/i.test(text) && !/<script[^>]+src=/i.test(text), f + ': no outside script, font or link');
    for (const vp of widths) {
      const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 1 });
      const p = await ctx.newPage();
      const errs = [], reqs = [];
      p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
      p.on('pageerror', (e) => errs.push(String(e)));
      p.on('request', (r) => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) reqs.push(r.url()); });
      await p.goto('file:///' + file.replace(/\\/g, '/'));
      await p.waitForTimeout(400);
      const m = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, bw: document.body.scrollWidth, iw: window.innerWidth }));
      const tag = f + ' @' + vp.w;
      say(errs.length === 0, tag + ': no console errors' + (errs.length ? ' ' + JSON.stringify(errs) : ''));
      say(m.sw <= m.iw && m.bw <= m.iw, tag + ': no horizontal overflow (scrollWidth ' + m.sw + ', body ' + m.bw + ', inner ' + m.iw + ')');
      say(reqs.length === 0, tag + ': no outside requests' + (reqs.length ? ' ' + reqs.join(',') : ''));
      // every scaled mock fits its box
      // scrollWidth ignores the CSS scale, so compare the drawn (transformed) box with the container
      const fit = await p.evaluate(() => Array.from(document.querySelectorAll('.fit')).every((x) => x.firstElementChild.getBoundingClientRect().width <= x.clientWidth + 1));
      say(fit, tag + ': scaled mocks fit their boxes');
      await p.screenshot({ path: path.join(shots, f.replace('.html', '') + '-' + vp.w + '.png'), fullPage: true });
      if (f === 'RW.CARS.DESIGN.html' && vp.w === 1440) {
        const n = await p.locator('textarea').count();
        say(n === 6, tag + ': six textareas (5 question comments + Additional comments), found ' + n);
        const ids = ['c-q1', 'c-q2', 'c-q3', 'c-q4', 'c-q5', 'c-extra'];
        for (const id of ids) await p.fill('#' + id, 'comment-' + id);
        await p.check('input[name=q1] >> nth=2');
        await p.check('input[name=q2] >> nth=0');
        const out = await p.textContent('#out');
        say(ids.every((id) => out.includes('comment-' + id)), tag + ': every comment is in the answer text');
        say(/Q1\./.test(out) && /Q5\./.test(out) && /Additional comments: comment-c-extra/.test(out) && /Answer: C: Ink and marker/.test(out), tag + ': answer text is labelled by question and holds the pick');
        await p.click('.fet button[data-fe=blue]');
        say(await p.evaluate(() => document.documentElement.classList.contains('fe-blue')), tag + ': Formula E toggle sets fe-blue');
        say(/electric blue/.test(await p.textContent('#out')), tag + ': answer text notes the Formula E colour shown');
        await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
        await p.click('#copy');
        say(errs.length === 0, tag + ': Copy runs without error');
        await p.screenshot({ path: path.join(shots, 'RW.CARS.DESIGN-answered-1440.png'), fullPage: true });
      }
      await ctx.close();
    }
  }
  await browser.close();
  console.log(fails ? fails + ' check(s) FAILED' : 'all checks passed');
  process.exit(fails ? 1 : 0);
})();
