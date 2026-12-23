// RW.FONT.F1-LIKE.CHOICES: builds the four proposal pages (a.html .. d.html) and the index page (index.html) from
//  - the app's real stylesheet (src/styles.css base rules and src/calendar.css, the light look switched on by data-look on .rw),
//  - the real markup captured from the running demo app by capture.mjs (the month, the race weekend card, the results sheet,
//    at a PC and a phone width), and
//  - the candidate fonts, embedded as base64 woff2 (the downloads folder that download.mjs filled).
// Each page is self-contained: no outside script, font, picture or stylesheet. The markup is the same for every choice; a choice
// is only a font stack and a few rules on .rw.ch-a .. .rw.ch-d. Nothing of the app's code is changed.
//
//   node build.mjs <the repository root> <capture folder> <downloads folder> <out folder>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { faces, esc } from './lib.mjs';

const [root, capDir, dl, outDir] = process.argv.slice(2);
if (!root || !capDir || !dl || !outDir) { console.error('usage: node build.mjs <repo root> <capture folder> <downloads folder> <out folder>'); process.exit(2); }
mkdirSync(outDir, { recursive: true });

// ---------- the app's stylesheet ----------
const calendarCss = readFileSync(join(root, 'src/calendar.css'), 'utf8')
  .replace(/"Segoe UI", system-ui, sans-serif/g, 'var(--sans)')
  .replace(/:root\[data-theme="light"\] \.rw/g, '.rw[data-look="light"]');
// only the base rules of styles.css that the .rw markup relies on (box sizing, buttons, links, textareas, the focus ring)
const baseCss = readFileSync(join(root, 'src/styles.css'), 'utf8').split('\n').filter((l) => /^(\* \{|a \{|button \{|button:disabled|textarea \{|:focus-visible)/.test(l)).join('\n');

// ---------- the captured markup ----------
const FRAMES = ['pc-nov-month', 'pc-nov-weekend', 'pc-nov-results', 'phone-nov-month', 'phone-nov-weekend', 'phone-nov-results'];
const IMG = [];
const seen = new Map();
const DOM = {};
const TPL = {};
for (const k of FRAMES) {
  const j = JSON.parse(readFileSync(join(capDir, `${k}.json`), 'utf8'));
  DOM[k] = { w: j.viewport.width, h: Math.round(j.h) };
  TPL[k] = j.html.replace(/<!--[\s\S]*?-->/g, '').replace(/ src="(data:[^"]+)"/g, (_, u) => {
    let i = seen.get(u);
    if (i === undefined) { i = IMG.length; IMG.push(u); seen.set(u, i); }
    return ` data-i="${i}"`;
  });
}

// ---------- the choices ----------
const WIDTH_NUM = '.rw.ch-NN, .rw.ch-NN * { font-variant-numeric: tabular-nums !important; }';
const CHOICES = {
  a: {
    letter: 'A', name: 'Titillium Web', short: 'F1’s own open companion font, everywhere',
    blurb: 'The open source font that Formula 1’s own guidelines name beside their licensed typeface (formula1.com serves it too). Compact and sporty, one family for names, labels, times and tables; the monospace goes. Digits are tabular by default.',
    licence: 'SIL OFL 1.1', source: 'Google Fonts (Fontsource copy)', weights: '400, 600, 700, 900', digits: 'tabular by default',
    faceCss: faces(dl, 'titillium-web', 'Titillium Web', { weights: [400, 600, 700, 900] }),
    stack: '"Titillium Web", "Segoe UI", system-ui, sans-serif',
    css: `.rw.ch-a { --sans: "Titillium Web", "Segoe UI", system-ui, sans-serif; --mono: "Titillium Web", "Segoe UI", system-ui, sans-serif; font-size: 14px; }
.rw.ch-a .wh .rn, .rw.ch-a .lt > .rn, .rw.ch-a .ph .rn { font-weight: 900; letter-spacing: .02em; }
.rw.ch-a .loc b { font-size: 13px; }
.rw.ch-a .rt, .rw.ch-a .ladder, .rw.ch-a .wxt { font-size: 13.5px; }`,
    kind: 'one family everywhere',
  },
  b: {
    letter: 'B', name: 'Saira, semi-expanded', short: 'the squared, wide shapes: the closest open look to F1’s headings',
    blurb: 'A squared geometric sans with a width axis. Headlines and place names are set in the expanded cut (125 percent, heavy), the rest in the normal width; one family everywhere, the numbers tabular through the tnum feature. The nearest open shape to the Formula1 Wide and Bold headings.',
    licence: 'SIL OFL 1.1', source: 'Google Fonts (Fontsource copy)', weights: '100 to 900, width 50 to 125 (one variable file)', digits: 'tabular through tnum',
    faceCss: faces(dl, 'saira', 'Saira', { vf: 'wdth', range: '100 900', stretch: '50% 125%' }),
    stack: '"Saira", "Segoe UI", system-ui, sans-serif',
    css: `.rw.ch-b { --sans: "Saira", "Segoe UI", system-ui, sans-serif; --mono: "Saira", "Segoe UI", system-ui, sans-serif; font-size: 14px; }
${WIDTH_NUM.replace(/NN/g, 'b')}
.rw.ch-b .wh .rn, .rw.ch-b .lt > .rn, .rw.ch-b .ph .rn { font-stretch: 125%; font-weight: 800; letter-spacing: .02em; }
.rw.ch-b .loc b { font-stretch: 112%; font-weight: 700; font-size: 12.5px; }
.rw.ch-b .brand, .rw.ch-b .sbt b { font-stretch: 112%; }
.rw.ch-b .rt, .rw.ch-b .ladder, .rw.ch-b .wxt { font-size: 13px; }
.rw.ch-b[data-mode="narrow"] .rt, .rw.ch-b[data-mode="narrow"] .ladder, .rw.ch-b[data-mode="narrow"] .wxt { font-size: 11.5px; }`,
    kind: 'one family everywhere',
  },
  c: {
    letter: 'C', name: 'Jost', short: 'a Futura-style geometric: the FIA’s own direction, calmer and rounder',
    blurb: 'A Futura-like geometric sans. The FIA’s own website is set in Futura PT, so this is the open cousin of the FIA look: round, airy and very legible small, with less racing attitude than A and B. One family everywhere, numbers tabular through tnum.',
    licence: 'SIL OFL 1.1', source: 'Google Fonts (Fontsource copy)', weights: '100 to 900 (one variable file)', digits: 'tabular through tnum',
    faceCss: faces(dl, 'jost', 'Jost', { vf: 'wght', range: '100 900' }),
    stack: '"Jost", "Segoe UI", system-ui, sans-serif',
    css: `.rw.ch-c { --sans: "Jost", "Segoe UI", system-ui, sans-serif; --mono: "Jost", "Segoe UI", system-ui, sans-serif; font-size: 14px; }
${WIDTH_NUM.replace(/NN/g, 'c')}
.rw.ch-c .wh .rn, .rw.ch-c .lt > .rn, .rw.ch-c .ph .rn { font-weight: 700; letter-spacing: .05em; }
.rw.ch-c .loc b { font-size: 13px; font-weight: 600; }
.rw.ch-c .rt, .rw.ch-c .ladder, .rw.ch-c .wxt { font-size: 13.5px; }
.rw.ch-c[data-mode="narrow"] .rt, .rw.ch-c[data-mode="narrow"] .ladder, .rw.ch-c[data-mode="narrow"] .wxt { font-size: 12.5px; }`,
    kind: 'one family everywhere',
  },
  d: {
    letter: 'D', name: 'Archivo Expanded headlines + today’s monospace', short: 'F1-style wide headlines, the pit-wall timing look unchanged',
    blurb: 'The smallest change: only the voice of the names moves to Archivo (race names and place names in the expanded 125 percent cut, the rest of the sans in normal width); every label, time and table keeps the monospace the pit-wall look was picked with.',
    licence: 'SIL OFL 1.1', source: 'Google Fonts (Fontsource copy)', weights: '100 to 900, width 62 to 125 (one variable file)', digits: 'the monospace keeps its fixed digits',
    faceCss: faces(dl, 'archivo', 'Archivo', { vf: 'wdth', range: '100 900', stretch: '62% 125%' }),
    stack: '"Archivo", "Segoe UI", system-ui, sans-serif',
    css: `.rw.ch-d { --sans: "Archivo", "Segoe UI", system-ui, sans-serif; }
.rw.ch-d .wh .rn, .rw.ch-d .lt > .rn, .rw.ch-d .ph .rn { font-stretch: 125%; font-weight: 800; letter-spacing: .02em; }
.rw.ch-d .loc b { font-stretch: 112%; font-weight: 700; font-size: 12px; }
.rw.ch-d .sbt b { font-stretch: 112%; }`,
    kind: 'headline voice only',
  },
};
const kb = (s) => Math.round(Buffer.byteLength(s) * 0.75 / 1024);
for (const c of Object.values(CHOICES)) c.kb = kb(c.faceCss);

// ---------- shared CSS and JS ----------
const chromeCss = `
:root { color-scheme: dark; --ink: #e6eaee; --paper: #0b0e13; --accent: #38d6ea; --line: #262d36; --nav-bg: #0f1216; }
html { background: var(--paper); }
body { margin: 0; background: var(--paper); color: var(--ink); font: 14px/1.55 "Segoe UI", system-ui, sans-serif; }
.x-wrap { max-width: 1360px; margin: 0 auto; padding: 22px 26px 90px; }
.x-top { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 18px; margin: 0 0 4px; }
.x-top h1 { margin: 0; font: 700 26px/1.2 "Segoe UI", system-ui, sans-serif; }
.x-top .x-tag { font: 600 12px ui-monospace, Consolas, monospace; letter-spacing: .1em; text-transform: uppercase; color: var(--accent); }
.x-nav { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 0 18px; }
.x-nav a { padding: 5px 12px; border: 1px solid #2c3744; border-radius: 3px; text-decoration: none; color: var(--ink); font: 600 12px ui-monospace, Consolas, monospace; letter-spacing: .06em; text-transform: uppercase; }
.x-nav a.on { border-color: var(--accent); color: var(--accent); }
.x-lead { max-width: 900px; margin: 0 0 14px; color: #c3ccd5; }
.x-facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 1px; background: #243040; border: 1px solid #243040; border-radius: 4px; overflow: hidden; margin: 0 0 20px; }
.x-facts div { background: #10151c; padding: 9px 12px; }
.x-facts div:last-child { grid-column: 1 / -1; }
.x-facts b { display: block; font: 600 10.5px ui-monospace, Consolas, monospace; letter-spacing: .12em; text-transform: uppercase; color: #8a98a8; margin-bottom: 2px; }
.x-ctl { position: sticky; top: 0; z-index: 50; display: flex; flex-wrap: wrap; gap: 8px 22px; align-items: center; margin: 0 -26px 16px; padding: 9px 26px; background: rgba(11, 14, 19, .94); border-bottom: 1px solid #1c2530; backdrop-filter: blur(8px); }
.x-ctl .x-grp { display: flex; align-items: center; gap: 0; }
.x-ctl .x-grp > span { margin-right: 8px; font: 600 10.5px ui-monospace, Consolas, monospace; letter-spacing: .12em; text-transform: uppercase; color: #8a98a8; }
.x-ctl button { padding: 5px 12px; background: transparent; border: 1px solid #2c3744; border-right-width: 0; border-radius: 0; color: var(--ink); font: 600 12px ui-monospace, Consolas, monospace; letter-spacing: .06em; text-transform: uppercase; cursor: pointer; }
.x-ctl button:last-child { border-right-width: 1px; border-radius: 0 3px 3px 0; }
.x-ctl button:first-of-type { border-radius: 3px 0 0 3px; }
.x-ctl button[aria-pressed="true"] { background: #16323a; border-color: var(--accent); color: var(--accent); }
.x-h2 { margin: 28px 0 10px; font: 700 12px ui-monospace, Consolas, monospace; letter-spacing: .16em; text-transform: uppercase; color: var(--accent); }
.x-h3 { margin: 18px 0 8px; font: 600 11px ui-monospace, Consolas, monospace; letter-spacing: .12em; text-transform: uppercase; color: #8a98a8; }
.x-note { margin: 4px 0 0; color: #8a98a8; font-size: 12.5px; }
.x-spec { border: 1px solid #243040; border-radius: 4px; overflow: hidden; }
.x-spec .rw { flex: none; padding: 14px 18px 16px; display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 14px 30px; }
.x-spec .x-cell { min-width: 0; }
.x-spec .wh { min-height: 0; padding: 8px 0; }
.x-spec .x-cap { margin: 0 0 5px; font: 600 10px ui-monospace, Consolas, monospace; letter-spacing: .12em; text-transform: uppercase; color: var(--mut, #8a98a8); }
.x-spec .loc { margin: 0 0 4px; }
.x-spec .rn { display: block; }
.x-spec .x-nums { display: flex; flex-wrap: wrap; gap: 4px 14px; font: 600 13px var(--mono); color: var(--fg); }
.x-spec .x-nums small { font: 11px var(--mono); color: var(--mut); }
.x-frames { display: flex; flex-wrap: wrap; gap: 18px; align-items: flex-start; }
.x-frames.pc { display: block; }
.x-frames.pc .frame { max-width: 1180px; margin: 0 0 22px; }
.x-frames .frame { flex: 0 0 auto; }
.x-fl { margin: 0 0 5px; font: 600 10.5px ui-monospace, Consolas, monospace; letter-spacing: .1em; text-transform: uppercase; color: #8a98a8; }
.frame { position: relative; width: 100%; border: 1px solid #243040; border-radius: 4px; overflow: hidden; background: #000; }
.frame .crop { position: relative; overflow: hidden; }
.frame .shift { position: absolute; left: 0; top: 0; }
.frame .dev { position: relative; display: flex; flex-direction: column; overflow: hidden; transform: translateZ(0); }
body[data-size="pc"] .x-sec-phone, body[data-size="phone"] .x-sec-pc { display: none; }
body[data-view="dark"] .x-look-light, body[data-view="light"] .x-look-dark { display: none; }
.x-ask { margin: 26px 0 0; padding: 18px 20px; border: 1px solid #243040; border-radius: 4px; background: #10151c; }
.x-q { margin: 0 0 18px; }
.x-q h3 { margin: 0 0 6px; font: 600 15px/1.35 "Segoe UI", system-ui, sans-serif; }
.x-q label.x-opt { display: inline-flex; align-items: center; gap: 6px; margin: 0 16px 6px 0; cursor: pointer; }
.x-q textarea, .x-ask textarea { display: block; width: 100%; min-height: 54px; margin: 6px 0 0; padding: 7px 9px; background: #0b0e13; border: 1px solid #2c3744; border-radius: 3px; color: var(--ink); font: 13px/1.45 "Segoe UI", system-ui, sans-serif; resize: vertical; }
.x-q .x-cm, .x-ask .x-cm { display: block; margin-top: 6px; font: 600 10.5px ui-monospace, Consolas, monospace; letter-spacing: .1em; text-transform: uppercase; color: #8a98a8; }
.x-btns { display: flex; flex-wrap: wrap; gap: 10px; margin: 6px 0 10px; }
.x-btns button { padding: 8px 16px; background: #16323a; border: 1px solid var(--accent); border-radius: 3px; color: var(--accent); font: 700 12px ui-monospace, Consolas, monospace; letter-spacing: .08em; text-transform: uppercase; cursor: pointer; }
.x-out { white-space: pre-wrap; margin: 0; padding: 10px 12px; background: #0b0e13; border: 1px dashed #2c3744; border-radius: 3px; font: 12px/1.5 ui-monospace, Consolas, monospace; color: #c3ccd5; }
.x-cols { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; align-items: start; }
.x-col h2 { margin: 0 0 2px; font: 700 18px/1.25 "Segoe UI", system-ui, sans-serif; }
.x-col .x-tag { font: 600 11px ui-monospace, Consolas, monospace; letter-spacing: .1em; text-transform: uppercase; color: var(--accent); }
.x-col p { margin: 4px 0 10px; color: #c3ccd5; font-size: 13px; }
.x-col a.x-open { display: inline-block; margin: 0 0 12px; font: 600 12px ui-monospace, Consolas, monospace; letter-spacing: .06em; text-transform: uppercase; color: var(--accent); }
.x-col .frame { margin: 0 0 14px; }
.x-col .x-spec .rw { grid-template-columns: 1fr; padding: 10px 12px 12px; gap: 8px; }
@media (max-width: 1100px) { .x-cols { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 640px) { .x-cols { grid-template-columns: minmax(0, 1fr); } }
`;

// the engine: mounts each .frame[data-src] (a captured view) from its script template, inlines the pictures, sets the choice's class
// and the look, fits it to the width of its box, and can crop to a part of the view (data-crop)
const engineJs = `
(function () {
  var DOMS = JSON.parse(document.getElementById('x-dom').textContent);
  var IMG = JSON.parse(document.getElementById('x-img').textContent);
  var frames = [].slice.call(document.querySelectorAll('.frame[data-src]'));
  function look(el) { return el.getAttribute('data-look') === 'follow' ? (document.body.getAttribute('data-view') === 'light' ? 'light' : 'dark') : el.getAttribute('data-look'); }
  function setLook(rw, l) { if (l === 'light') rw.setAttribute('data-look', 'light'); else rw.removeAttribute('data-look'); }
  function mount(el) {
    var k = el.getAttribute('data-src'), m = DOMS[k];
    var crop = document.createElement('div'); crop.className = 'crop';
    var shift = document.createElement('div'); shift.className = 'shift';
    var dev = document.createElement('div'); dev.className = 'dev';
    dev.style.width = m.w + 'px'; dev.style.height = m.h + 'px';
    dev.innerHTML = document.getElementById('t-' + k).textContent;
    var rw = dev.firstElementChild;
    rw.classList.add('ch-' + el.getAttribute('data-ch'));
    setLook(rw, look(el));
    [].forEach.call(rw.querySelectorAll('img[data-i]'), function (i) { i.src = IMG[+i.getAttribute('data-i')]; });
    shift.appendChild(dev); crop.appendChild(shift); el.appendChild(crop);
    el._m = { k: k, m: m, crop: crop, shift: shift, dev: dev, rw: rw, box: null };
  }
  function findBox(el) {
    var c = el.getAttribute('data-crop'); var s = el._m;
    if (!c) return { x: 0, y: 0, w: s.m.w, h: s.m.h };
    c = JSON.parse(c);
    s.dev.parentNode.style.zoom = 1; s.dev.style.zoom = 1;
    var d = s.dev.getBoundingClientRect(), t = null, list = [].slice.call(s.dev.querySelectorAll(c.sel));
    if (c.text) list = list.filter(function (n) { return n.textContent.indexOf(c.text) >= 0; });
    t = list[c.nth || 0];
    if (!t) return { x: 0, y: 0, w: s.m.w, h: s.m.h };
    var r = t.getBoundingClientRect();
    return { x: Math.max(0, r.left - d.left - (c.padX || 0)), y: Math.max(0, r.top - d.top - (c.padY || 0)), w: c.w || r.width, h: c.h || r.height };
  }
  function fit(el) {
    var s = el._m; if (!s) return;
    if (!s.box) s.box = findBox(el);
    var avail = el.clientWidth || s.box.w, z = Math.min(1, avail / s.box.w);
    s.dev.style.zoom = z;
    s.shift.style.transform = 'translate(' + (-s.box.x * z) + 'px,' + (-s.box.y * z) + 'px)';
    s.crop.style.height = (s.box.h * z) + 'px';
    s.crop.style.width = (s.box.w * z) + 'px';
  }
  frames.forEach(mount);
  function all() { frames.forEach(function (el) { el._m.box = null; fit(el); }); }
  window.addEventListener('resize', function () { frames.forEach(fit); });
  window.__fit = all;
  all();
  setTimeout(all, 400);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(all);
  // the look and size switches
  function press(grp, v) { [].forEach.call(document.querySelectorAll('[data-grp="' + grp + '"] button'), function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v') === v)); }); }
  [].forEach.call(document.querySelectorAll('[data-grp] button'), function (b) {
    b.addEventListener('click', function () {
      var g = b.parentNode.getAttribute('data-grp'), v = b.getAttribute('data-v');
      document.body.setAttribute('data-' + g, v); press(g, v);
      frames.forEach(function (el) { if (el.getAttribute('data-look') === 'follow') setLook(el._m.rw, look(el)); });
      [].forEach.call(document.querySelectorAll('.x-follow'), function (n) { setLook(n, v === 'light' ? 'light' : 'dark'); });
      setTimeout(all, 30);
    });
  });
})();
`;

const domScripts = () => `<script type="application/json" id="x-dom">${JSON.stringify(DOM)}</script>
<script type="application/json" id="x-img">${JSON.stringify(IMG)}</script>
${FRAMES.map((k) => `<script type="text/plain" id="t-${k}">${TPL[k]}</script>`).join('\n')}`;

const head = (title, extraCss) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
${baseCss}
${calendarCss}
.rw { --sans: "Segoe UI", system-ui, sans-serif; }
${extraCss}
${chromeCss}
</style></head>`;

const specimen = (id, c) => `<div class="x-spec"><div class="rw ch-${id} x-follow">
  <div class="x-cell"><p class="x-cap">Race names (heading voice)</p><div class="wh"><h2 class="rn">Qatar Grand Prix</h2></div><div class="wh"><h2 class="rn">Las Vegas Grand Prix</h2></div><div class="wh"><h2 class="rn">6 Hours of Monza</h2></div></div>
  <div class="x-cell"><p class="x-cap">Place names, with the accents the calendar needs</p>
    <div class="hd"><span class="loc"><b>São Paulo</b><em>Brazil</em></span></div>
    <div class="hd"><span class="loc"><b>Mogyoród</b><em>Hungary</em></span></div>
    <div class="hd"><span class="loc"><b>México City</b><em>Mexico</em></span></div>
    <div class="hd"><span class="loc"><b>Montréal</b><em>Canada</em></span></div>
    <div class="hd"><span class="loc"><b>Spa-Francorchamps</b><em>Belgium</em></span></div></div>
  <div class="x-cell"><p class="x-cap">Times, results and gaps (digits)</p>
    <div class="x-nums"><span>14:30</span><span>16:30 <small>track</small></span><span>1:32.899</span><span>6:01:33.199</span><span>+35.767</span><span>0123456789</span></div>
    <div class="x-nums" style="margin-top:6px"><span>11:11</span><span>00:00</span><span>88:88</span><span>1 Lap</span><span>191 laps</span></div>
    <p class="x-cap" style="margin-top:10px">Labels (the app’s upper-case tracked voice)</p>
    <div class="x-nums"><span style="letter-spacing:.08em;text-transform:uppercase;font-size:11px">Month &nbsp; Weekend &nbsp; List &nbsp; Results &nbsp; Final classification</span></div></div>
</div></div>`;

const frame = (src, ch, lk, extra = '') => `<div class="frame" data-src="${src}" data-ch="${ch}" data-look="${lk}"${extra}></div>`;

const controls = `<div class="x-ctl">
  <div class="x-grp" data-grp="view"><span>Look</span><button data-v="both" aria-pressed="true">Dark and light</button><button data-v="dark" aria-pressed="false">Dark</button><button data-v="light" aria-pressed="false">Light</button></div>
  <div class="x-grp" data-grp="size"><span>Width</span><button data-v="both" aria-pressed="true">PC and phone</button><button data-v="pc" aria-pressed="false">PC</button><button data-v="phone" aria-pressed="false">Phone</button></div>
</div>`;

const navLinks = (cur) => `<nav class="x-nav"><a href="index.html">The four side by side</a>${Object.keys(CHOICES).map((k) => `<a href="${k}.html"${k === cur ? ' class="on"' : ''}>${CHOICES[k].letter} · ${esc(CHOICES[k].name.split(',')[0].split(' +')[0])}</a>`).join('')}</nav>`;

const VIEWS = [['month', 'Month (a day cell: flag, place name, date)'], ['weekend', 'Race weekend card'], ['results', 'Results table']];
const lookSection = (id, lk) => `<div class="x-look-${lk}">
  <h2 class="x-h2">${lk === 'dark' ? 'Dark look' : 'Light look (Overcast)'}</h2>
  <div class="x-sec-pc"><h3 class="x-h3">PC window, 1280 px</h3><div class="x-frames pc">${VIEWS.map(([v, l]) => `<div><p class="x-fl">${l}</p>${frame(`pc-nov-${v}`, id, lk)}</div>`).join('')}</div></div>
  <div class="x-sec-phone"><h3 class="x-h3">Phone, 390 px</h3><div class="x-frames">${VIEWS.map(([v, l]) => `<div style="width:390px;max-width:100%"><p class="x-fl">${l}</p>${frame(`phone-nov-${v}`, id, lk)}</div>`).join('')}</div></div>
</div>`;

function choicePage(id) {
  const c = CHOICES[id];
  return `${head(`RW.FONT.F1-LIKE.CHOICES: choice ${c.letter}, ${c.name}`, `${c.faceCss}\n${c.css}`)}
<body data-view="both" data-size="both"><div class="x-wrap">
<div class="x-top"><h1>${c.letter} · ${esc(c.name)}</h1><span class="x-tag">${esc(c.short)}</span></div>
${navLinks(id)}
<p class="x-lead">${esc(c.blurb)}</p>
<div class="x-facts">
  <div><b>Licence</b>${esc(c.licence)}: free to self-host and embed in an app, the web site, the PWA and the desktop app</div>
  <div><b>Source</b>${esc(c.source)}</div>
  <div><b>Embedded here</b>weights ${esc(c.weights)}; Latin and Latin Extended, about ${c.kb} KB of woff2</div>
  <div><b>Digits</b>${esc(c.digits)}</div>
  <div><b>Accents</b>Hungarian (ő ű), Spanish, Portuguese, French: all present</div>
  <div><b>What changes</b>${esc(c.kind)}; layout, colours and sizes of the app are unchanged (a size is nudged where the font runs small)</div>
</div>
${controls}
<h2 class="x-h2">Specimen</h2>
${specimen(id, c)}
<p class="x-note">Below: the app’s own markup and stylesheet as they are today (the demo data: the Qatar Grand Prix weekend, November 2026, the WEC race at Monza in the results), with only the font changed. The place name stands under the flag and over the date, as RW.PLACE-NAME.UNDER-FLAG stacks them. Light and dark are the two looks the app has; the captured markup is the same in both.</p>
${lookSection(id, 'dark')}
${lookSection(id, 'light')}
</div>
${domScripts()}
<script>${engineJs}</script>
</body></html>`;
}

function indexPage() {
  const ids = Object.keys(CHOICES);
  const allFaces = ids.map((i) => CHOICES[i].faceCss).join('\n');
  const allCss = ids.map((i) => CHOICES[i].css).join('\n');
  const col = (id) => {
    const c = CHOICES[id];
    return `<div class="x-col">
  <span class="x-tag">${c.letter} · ${esc(c.kind)}</span>
  <h2>${esc(c.name)}</h2>
  <p>${esc(c.short)}.</p>
  <a class="x-open" href="${id}.html">Open the full page &rarr;</a>
  <p class="x-fl">Specimen</p>
  ${specimen(id, c)}
  <p class="x-fl" style="margin-top:12px">Month: three day cells (flag, place, date)</p>
  ${frame('pc-nov-month', id, 'follow', ' data-crop=\'{"sel":".cell.ev","text":"Las Vegas","padX":0,"padY":0,"w":437,"h":280}\'')}
  <p class="x-fl">Race weekend card, header</p>
  ${frame('pc-nov-weekend', id, 'follow', ' data-crop=\'{"sel":".wh","w":437,"h":170,"padX":14,"padY":14}\'')}
  <p class="x-fl">Phone: the month</p>
  ${frame('phone-nov-month', id, 'follow')}
  <p class="x-fl">Phone: the results</p>
  ${frame('phone-nov-results', id, 'follow', ' data-crop=\'{"sel":".pop","w":390,"h":560}\'')}
</div>`;
  };
  const q = (n, title, opts, name) => `<div class="x-q" data-q="${n}"><h3>${n}. ${esc(title)}</h3>
  ${opts.map((o) => `<label class="x-opt"><input type="radio" name="${name}" value="${esc(o)}"> ${esc(o)}</label>`).join('')}
  <label class="x-cm" for="c-${name}">Comment on question ${n} (optional)</label><textarea id="c-${name}" data-comment="${name}" placeholder="Your own words"></textarea></div>`;
  const askJs = `
(function () {
  var QS = [
    ['1', 'Which font do you pick for the whole app?', 'pick'],
    ['2', 'Times, dates and the tables: the same font as the names, or keep today\\u2019s monospace for numbers?', 'numbers'],
    ['3', 'Headlines (race and place names): wide, expanded letters, or normal width?', 'width']
  ];
  var out = document.getElementById('x-out');
  function build() {
    var t = 'RW.FONT.F1-LIKE.CHOICES: my answer\\n';
    QS.forEach(function (q) {
      var r = document.querySelector('input[name="' + q[2] + '"]:checked');
      var c = document.querySelector('textarea[data-comment="' + q[2] + '"]').value.trim();
      t += '\\n' + q[0] + '. ' + q[1] + '\\n   Answer: ' + (r ? r.value : '(no choice)') + '\\n   Comment: ' + (c || '(none)') + '\\n';
    });
    var a = document.getElementById('x-add').value.trim();
    t += '\\nAdditional comments: ' + (a || '(none)') + '\\n';
    return t;
  }
  function show() { out.textContent = build(); }
  [].forEach.call(document.querySelectorAll('.x-ask input, .x-ask textarea'), function (n) { n.addEventListener('input', show); });
  show();
  document.getElementById('x-copy').addEventListener('click', function () {
    var t = build(), done = function () { document.getElementById('x-msg').textContent = 'Copied. Paste it to the agent.'; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, function () { out.focus(); });
    else { var r = document.createRange(); r.selectNodeContents(out); var s = getSelection(); s.removeAllRanges(); s.addRange(r); document.execCommand('copy'); done(); }
  });
  document.getElementById('x-save').addEventListener('click', function () {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([build()], { type: 'text/plain' })); a.download = 'RW.FONT.F1-LIKE.CHOICES-answer.txt'; a.click();
  });
})();`;
  return `${head('RW.FONT.F1-LIKE.CHOICES: the four font choices side by side', `${allFaces}\n${allCss}`)}
<body data-view="dark" data-size="both"><div class="x-wrap">
<div class="x-top"><h1>An F1-like font for Rawe Ceek: four choices</h1><span class="x-tag">RW.FONT.F1-LIKE.CHOICES</span></div>
<nav class="x-nav"><a href="index.html" class="on">The four side by side</a>${ids.map((k) => `<a href="${k}.html">${CHOICES[k].letter} · ${esc(CHOICES[k].name.split(',')[0].split(' +')[0])}</a>`).join('')}<a href="../../research/RW.FONT.F1-LIKE.html">The research: may the official font be used?</a></nav>
<p class="x-lead"><b>The official Formula 1 typeface (Formula1) and the FIA’s fonts cannot be used in this app</b> (the owner’s guidelines: not without an express written licence, and “other intellectual property cannot be used in apps”). So these are four open, self-hostable fonts (SIL OFL) that come close, each drawn in the app as it looks today with the real markup and stylesheet: the month, a race weekend card and the results table. Every choice is open on its own page with the light and dark looks at a PC and a phone width.</p>
<div class="x-ctl"><div class="x-grp" data-grp="view"><span>Look</span><button data-v="dark" aria-pressed="true">Dark</button><button data-v="light" aria-pressed="false">Light</button></div></div>
<div class="x-cols">${ids.map(col).join('\n')}</div>
<div class="x-ask">
  <h2 class="x-h2" style="margin-top:0">Your pick</h2>
  ${q(1, 'Which font do you pick for the whole app?', ['A Titillium Web', 'B Saira', 'C Jost', 'D Archivo + monospace', 'none of these, I want something else'], 'pick')}
  ${q(2, 'Times, dates and the tables: the same font as the names, or keep today’s monospace for numbers?', ['the same font everywhere', 'keep the monospace for numbers', 'no preference'], 'numbers')}
  ${q(3, 'Headlines (race and place names): wide, expanded letters, or normal width?', ['wide (expanded)', 'normal width', 'no preference'], 'width')}
  <div class="x-q"><label class="x-cm" for="x-add">Additional comments</label><textarea id="x-add" placeholder="Anything else: sizes, weights, another font you saw"></textarea></div>
  <div class="x-btns"><button id="x-copy" type="button">Copy my answer</button><button id="x-save" type="button">Save as a text file</button><span id="x-msg" class="x-note"></span></div>
  <p class="x-note">What the buttons return (every comment is in it, labelled by its question):</p>
  <pre class="x-out" id="x-out"></pre>
</div>
</div>
${domScripts()}
<script>${engineJs}</script>
<script>${askJs}</script>
</body></html>`;
}

for (const id of Object.keys(CHOICES)) writeFileSync(join(outDir, `${id}.html`), choicePage(id));
writeFileSync(join(outDir, 'index.html'), indexPage());
console.log(JSON.stringify({ images: IMG.length, imageKB: Math.round(IMG.reduce((s, u) => s + u.length, 0) / 1024), fonts: Object.fromEntries(Object.entries(CHOICES).map(([k, c]) => [k, c.kb + ' KB'])) }));
