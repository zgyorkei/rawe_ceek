/* RW.CARS.DESIGN app views: the series rail, month day cells, weekend card, PC and phone mocks, in Pit wall (dark graphite, 1px rules,
   monospace labels, cyan, radius 2 to 4 px) mixed with Night glass (translucent blurred panels, series glows, colour blobs, gradient accent).
   Every page is self-contained: inline CSS, inline SVG symbols from styles.cjs, one small inline script. Sample data only. */
'use strict';
const geom = require('./geom.cjs');
const st = require('./styles.cjs');
const cars = geom.all();

const STYLES = [
  { k: 'A', file: 'a', name: 'Flat livery', line: 'Solid colour fills, a thin dark outline and one soft white highlight: the drawing language of the helmet icons. The clearest of the four when it is small.' },
  { k: 'B', file: 'b', name: 'Technical line', line: 'A blueprint: hairline strokes, tinted fills, wheel crosshairs and dimension lines. Reads like telemetry and sits well with the Pit wall look.' },
  { k: 'C', file: 'c', name: 'Ink and marker', line: 'A wobbling ink line over marker colour that sits a little off the outline, with a paper-white sticker edge. The most playful, hand-made feel.' },
  { k: 'D', file: 'd', name: 'Soft gloss', line: 'Gradients, glossy tyres, light streaks and a soft ground shadow. The closest to a real car, and the busiest one in a small cell.' }
];
const SERIES = [
  { id: 'f1', code: 'F1', name: 'Formula 1', c: '#d40000', cars: ['f1'], note: 'Ferrari colours' },
  { id: 'f2', code: 'F2', name: 'Formula 2', c: '#1c5fd8', cars: ['f2'], note: 'blue' },
  { id: 'f3', code: 'F3', name: 'Formula 3', c: '#ff7a00', cars: ['f3'], note: 'orange' },
  { id: 'f1a', code: 'F1A', name: 'F1 Academy', c: '#ffd500', cars: ['f1a'], note: 'the #32 car colours' },
  { id: 'wec', code: 'WEC', name: 'WEC', c: '#c4161c', cars: ['wec50', 'wec51'], note: 'Ferrari 499P #50 and #51' },
  { id: 'fe', code: 'FE', name: 'Formula E', c: 'var(--fe-ser)', cars: ['fe'], note: 'current generation car' }
];
const SBY = Object.fromEntries(SERIES.map((s) => [s.id, s]));
const CARNAME = { f1: 'Formula 1', f2: 'Formula 2', f3: 'Formula 3', f1a: 'F1 Academy #32', fe: 'Formula E', wec50: 'Ferrari 499P #50', wec51: 'Ferrari 499P #51' };

/* sample weekend, Silverstone (BST) and the Formula E stand-in (its own local time); kinds p practice, q qualifying, s sprint, r race */
const WK = [
  { d: 3, l: 'Fri 3 Jul', s: [['f3', '08:30', 'Practice', 'p'], ['f2', '10:30', 'Practice', 'p'], ['f1a', '11:15', 'Reverse Grid Race', 's'], ['f1', '12:30', 'Practice 1', 'p'], ['f2', '14:35', 'Qualifying', 'q'], ['f1', '16:30', 'Sprint Qualifying', 'q']] },
  { d: 4, l: 'Sat 4 Jul', s: [['f3', '08:45', 'Sprint Race', 's'], ['f2', '10:25', 'Sprint Race', 's'], ['f1', '12:00', 'Sprint', 's'], ['f1a', '13:45', 'Feature Race', 'r'], ['f1', '16:00', 'Qualifying', 'q']] },
  { d: 5, l: 'Sun 5 Jul', s: [['f3', '09:30', 'Feature Race', 'r'], ['f2', '11:35', 'Feature Race', 'r'], ['f1', '15:00', 'Race', 'r']] }
];
const FEW = [
  { d: 4, l: 'Sat 4 Jul', s: [['fe', '10:00', 'Practice', 'p'], ['fe', '13:40', 'Qualifying', 'q'], ['fe', '16:03', 'Race 1', 'r']] },
  { d: 5, l: 'Sun 5 Jul', s: [['fe', '10:00', 'Practice', 'p'], ['fe', '13:40', 'Qualifying', 'q'], ['fe', '16:03', 'Race 2', 'r']] }
];
const KIND = { p: 'P', q: 'Q', s: 'S', r: 'R' };
const KCLS = { p: 'k-practice', q: 'k-quali', s: 'k-sprint', r: 'k-race' };

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* one car as an inline svg that uses the style's symbol; w in px (the small symbol below 140 px) */
function car(style, id, w, cls) {
  const v = st.vb(cars, id), small = w < 140;
  return '<svg class="car' + (cls ? ' ' + cls : '') + '" viewBox="0 0 ' + v.w + ' ' + v.h + '" width="' + w + '" height="' + Math.round((w * v.h) / v.w) + '" role="img" aria-label="' + esc(CARNAME[id]) + '"><use href="#' + style + '-' + id + (small ? '-s' : '') + '"/></svg>';
}
const cw = (style, id, w, extra) => '<span class="cw' + (extra ? ' ' + extra : '') + '">' + car(style, id, w) + '</span>';

/* ---------- series rail: open (names), folded (small car and code), drawer (phone) ---------- */
function rail(style, mode) {
  const w = mode === 'folded' ? 50 : (mode === 'drawer' ? 100 : 94);
  let h = mode === 'folded' ? '' : '<div class="menu-h">Series</div>';
  for (const s of SERIES) {
    const pair = s.cars.length > 1;
    const cs = s.cars.map((id) => car(style, id, pair && mode !== 'folded' ? w - 6 : w)).join('');
    h += '<div class="si on" style="--c:' + s.c + '"><button type="button" aria-pressed="true"><span class="cw' + (pair ? ' pair' : '') + '">' + cs + '</span>' +
      '<span class="nm">' + esc(s.name) + '<small>' + esc(s.note) + '</small></span><span class="tg">Shown</span><span class="cd">' + s.code + '</span></button></div>';
  }
  if (mode !== 'folded') h += '<div class="menu-f">Tap a series to show or hide it. Hidden series keep their colour but grey out.</div>';
  return '<nav class="menu ' + mode + '" aria-label="Series">' + h + '</nav>';
}

/* ---------- a session row and a month day cell ---------- */
function sess(style, s, full) {
  const [id, t, name, k] = s;
  return '<div class="sr ' + KCLS[k] + '" style="--c:' + SBY[id].c + '" title="' + esc(SBY[id].name + ', ' + name) + '"><span class="cr">' + car(style, SBY[id].cars[0], 36) + '</span>' +
    '<span class="tm"><b class="sc">' + SBY[id].code + '</b> <i>' + KIND[k] + '</i></span><span class="tx">' + t + '</span><span class="nm">' + esc(name) + '</span></div>';
}
function cell(style, d, opts) {
  opts = opts || {};
  const day = opts.day;
  const list = (opts.rows || []).map((s) => sess(style, s)).join('');
  const more = opts.more ? '<div class="more"><button type="button">+' + opts.more + ' more</button></div>' : '';
  const cc = opts.venue ? '<span class="cc">' + opts.venue + '</span>' : '';
  return '<div class="cell' + (opts.rows ? ' ev' : '') + (opts.today ? ' today' : '') + (opts.out ? ' out' : '') + (opts.card ? ' card' : '') + '"><div class="hd">' + cc + (opts.title ? '<b>' + esc(opts.title) + '</b>' : '') + '<span class="dn">' + (opts.dl || d) + '</span></div>' + (list ? '<div class="sl">' + list + '</div>' : '') + more + '</div>';
}
function dayCells(style) {
  const row = (i, n) => WK[i].s.slice(0, n);
  const fe = (n) => FEW[n].s.map((s) => s);
  return {
    fri: cell(style, 3, { rows: row(0, 4), more: 2, venue: 'GB' }),
    sat: cell(style, 4, { rows: WK[1].s.slice(0, 3).concat([FEW[0].s[2]]), more: 2, today: true, venue: 'GB' }),
    sun: cell(style, 5, { rows: WK[2].s.concat([FEW[1].s[2]]), venue: 'GB' })
  };
}

/* ---------- month grid, PC ---------- */
function monthGrid(style) {
  const dow = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => '<span>' + d + '</span>').join('');
  const c = dayCells(style);
  let g = '';
  // 29 Jun .. 2 Aug 2026, Monday first
  const days = [];
  for (let i = 0; i < 35; i++) { const n = 29 + i; days.push(n <= 30 ? { d: n, out: true } : (n <= 61 ? { d: n - 30 } : { d: n - 61, out: true })); }
  days.forEach((o, i) => {
    if (!o.out && o.d === 3) g += c.fri; else if (!o.out && o.d === 4) g += c.sat; else if (!o.out && o.d === 5) g += c.sun;
    else g += '<div class="cell' + (o.out ? ' out' : '') + '"><span class="dn">' + o.d + '</span></div>';
  });
  return '<div class="month"><div class="dow">' + dow + '</div><div class="grid">' + g + '</div></div>';
}

/* ---------- weekend cards ---------- */
function cardHead(style, ids, title, sub, tag, cc) {
  const figs = ids.map((id) => {
    const s = SERIES.find((x) => x.cars.includes(id));
    return '<figure class="cg" style="--c:' + s.c + '">' + cw(style, id, 120) + '<figcaption><b>' + s.code + '</b> ' + esc(s.name) + '</figcaption></figure>';
  }).join('');
  return '<header class="wh"><div class="wt"><span class="cc">' + cc + '</span><b>' + esc(title) + '</b>' + (tag ? '<em class="tag">' + esc(tag) + '</em>' : '') + '</div><div class="ws">' + esc(sub) + '</div><div class="cargrid">' + figs + '</div></header>';
}
function weekendCard(style, which) {
  const fe = which === 'fe';
  const days = (fe ? FEW : WK).map((d) => '<section class="wd"><h4>' + d.l + '</h4>' + d.s.map((s) => sess(style, s, true)).join('') + '</section>').join('');
  const head = fe
    ? cardHead(style, ['fe'], 'Stand-in E-Prix, double-header', 'Sample City, stand-in venue | local time | sample data', 'Stand-in', 'XX')
    : cardHead(style, ['f1', 'f2', 'f3', 'f1a'], 'British Grand Prix weekend', 'Silverstone Circuit, United Kingdom | 3 to 5 Jul 2026 | local time (BST) | sample data', '', 'GB');
  return '<article class="wcard" style="--c:' + (fe ? 'var(--fe-ser)' : '#d40000') + '">' + head + '<div class="days">' + days + '</div></article>';
}

/* ---------- the two PC mocks and two phone mocks ---------- */
const topbar = (extra) => '<div class="bar"><button class="hb" type="button" aria-label="Menu"><i></i><i></i><i></i></button><span class="brand">RAWE CEEK</span>' + (extra || '') + '</div>';
const seg = '<div class="seg"><button class="on" type="button">Month</button><button type="button">List</button></div>';
const monthNav = '<div class="mn"><button type="button" aria-label="Previous">&lsaquo;</button><b>July 2026</b><button type="button" aria-label="Next">&rsaquo;</button></div>';

function pcMock(style, mode) {
  const body = mode === 'open'
    ? '<div class="view">' + monthGrid(style) + '</div>'
    : '<div class="view"><div class="cards2">' + weekendCard(style, 'sil') + weekendCard(style, 'fe') + '</div></div>';
  return '<div class="fit" data-w="1040"><div class="in" style="width:1040px"><div class="rw pc ' + (mode === 'open' ? 'open' : 'closed') + '">' +
    topbar(seg + monthNav + '<span class="chip">Today</span>') + '<div class="shell">' + rail(style, mode === 'open' ? 'open' : 'folded') + body + '</div></div></div></div>';
}
function miniMonth(style) {
  const dots = { 3: ['f1', 'f2', 'f3', 'f1a'], 4: ['f1', 'f2', 'f3', 'f1a', 'fe'], 5: ['f1', 'f2', 'f3', 'fe'] };
  let g = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => '<span class="dw">' + d + '</span>').join('');
  for (let i = 0; i < 35; i++) {
    const n = 29 + i, out = n <= 30 || n > 61, d = n <= 30 ? n : (n <= 61 ? n - 30 : n - 61);
    const ds = !out && dots[d] ? '<span class="dots">' + dots[d].map((id) => '<i style="background:' + SBY[id].c + '"></i>').join('') + '</span>' : '';
    g += '<span class="md' + (out ? ' out' : '') + (!out && d === 4 ? ' sel' : '') + '"><b>' + d + '</b>' + ds + '</span>';
  }
  return '<div class="mini">' + g + '</div>';
}
function phoneMock(style, mode) {
  const bar = '<div class="bar"><button class="hb" type="button" aria-label="Menu"' + (mode === 'drawer' ? ' aria-expanded="true"' : '') + '><i></i><i></i><i></i></button><span class="brand">RAWE CEEK</span>' + monthNav + seg + '</div>';
  const day = cell(style, 4, { card: true, rows: WK[1].s.concat([FEW[0].s[2]]), venue: 'GB', title: 'British GP', dl: 'Sat 4 Jul' });
  const view = mode === 'drawer'
    ? '<div class="view">' + miniMonth(style) + '<div class="daycard">' + day + '</div></div><div class="scrim-m"></div>' + rail(style, 'drawer')
    : '<div class="view">' + weekendCard(style, 'sil') + weekendCard(style, 'fe') + '</div>';
  return '<div class="fit" data-w="390"><div class="in" style="width:390px"><div class="rw ph ' + mode + '">' + bar + '<div class="shell">' + view + '</div></div></div></div>';
}

/* ---------- gallery of the seven drawings ---------- */
function gallery(style, w) {
  return '<div class="gal">' + Object.keys(cars).map((id) => {
    const sid = SERIES.find((x) => x.cars.includes(id));
    return '<figure style="--c:' + sid.c + '">' + cw(style, id, w || 330) + '<figcaption><b>' + sid.code + '</b> ' + esc(CARNAME[id]) + '</figcaption></figure>';
  }).join('') + '</div>';
}
function sizes(style) {
  const row = (w, label) => '<div class="szr"><span class="szl">' + label + '</span>' + SERIES.map((s) => '<span class="szc" style="--c:' + s.c + '">' + s.cars.map((id) => cw(style, id, w)).join('') + '</span>').join('') + '</div>';
  return '<div class="sizes">' + row(50, '50 px folded rail') + row(94, '94 px open rail') + row(36, '36 px day cell') + '</div>';
}

/* ---------- CSS ---------- */
const CSS = `
:root{--pg-bg:#07090b;--pg-fg:#e6eaee;--pg-mut:#98a3b0;--pg-line:#29313b;--cy:#38d6ea;--grad:linear-gradient(135deg,#46e0d0,#7aa8ff 55%,#c58bff);
--mono:ui-monospace,"Cascadia Mono",Consolas,"SFMono-Regular",Menlo,monospace;--sans:"Segoe UI",system-ui,sans-serif;
--fe-body:#F4F7FB;--fe-body-hi:#FFFFFF;--fe-body-lo:#C3CEDD;--fe-acc:#00B4FF;--fe-ser:#E8EEF6;--b-bg:#0c1424}
html.fe-blue{--fe-body:#00B4FF;--fe-body-hi:#5AD0FF;--fe-body-lo:#0083BD;--fe-acc:#F4F7FB;--fe-ser:#00B4FF}
*{box-sizing:border-box}
html{background:#07090b}
body{margin:0;color:var(--pg-fg);font:14px/1.5 var(--sans);background:radial-gradient(48% 38% at 6% 0%,rgba(212,0,0,.18),transparent 70%),radial-gradient(44% 38% at 96% 6%,rgba(28,95,216,.28),transparent 70%),radial-gradient(52% 44% at 82% 100%,rgba(150,80,255,.18),transparent 70%),radial-gradient(40% 36% at 6% 96%,rgba(255,122,0,.10),transparent 70%),linear-gradient(170deg,#05070f,#0a0e1e 60%,#0c1126);background-attachment:fixed;min-height:100vh}
.pg{max-width:1120px;margin:0 auto;padding:20px 16px 64px}
.pg *{min-width:0}
.k{font:600 11px var(--mono);letter-spacing:.14em;color:var(--cy);text-transform:uppercase}
h1{font:700 30px/1.1 var(--mono);letter-spacing:.02em;text-transform:uppercase;margin:6px 0 8px}
h2{font:700 13px/1.2 var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--cy);margin:34px 0 6px;padding-bottom:6px;border-bottom:1px solid var(--pg-line)}
h3{font:600 15px/1.3 var(--sans);margin:0 0 6px}
p{margin:6px 0}
.mut{color:var(--pg-mut)}
.nav{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0}
.nav a,.fet button,.btn{display:inline-block;padding:7px 12px;border:1px solid rgba(255,255,255,.18);border-radius:2px;background:rgba(255,255,255,.05);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);color:var(--pg-fg);font:600 12px var(--mono);letter-spacing:.04em;text-transform:uppercase;text-decoration:none;cursor:pointer}
.nav a.on,.fet button.on,.btn.pri{background:var(--grad);border-color:transparent;color:#06102a;box-shadow:0 0 18px rgba(122,168,255,.4)}
.fet{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:8px 0}
.fet span{font:600 10.5px var(--mono);letter-spacing:.12em;text-transform:uppercase;color:var(--pg-mut)}
.note{margin:8px 0;padding:10px 14px;border:1px solid rgba(255,255,255,.14);border-left:3px solid var(--cy);border-radius:3px;background:rgba(255,255,255,.05);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);color:#cdd5dd;font-size:13px}
.glass{border:1px solid rgba(255,255,255,.16);border-radius:4px;background:rgba(255,255,255,.05);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 10px 34px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.08)}
.gal{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:12px;margin:12px 0}
.gal figure,.cg{margin:0;padding:10px;border:1px solid color-mix(in srgb,var(--c) 40%,transparent);border-radius:4px;background:radial-gradient(90% 70% at 100% 0%,color-mix(in srgb,var(--c) 26%,transparent),transparent 65%),rgba(255,255,255,.045);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);box-shadow:0 0 26px -12px var(--c)}
.gal figure,.cg{display:flex;flex-direction:column}
.gal figcaption,.cg figcaption{margin-top:auto;padding-top:6px;font:11px var(--mono);letter-spacing:.06em;color:var(--pg-mut);text-transform:uppercase}
.gal figcaption b,.cg figcaption b{color:color-mix(in srgb,var(--c) 55%,#fff)}
.cw{display:inline-flex;align-items:center;justify-content:center;max-width:100%;padding:3px 4px;border:1px solid color-mix(in srgb,var(--c) 42%,transparent);border-radius:3px;background:var(--plate,linear-gradient(135deg,color-mix(in srgb,var(--c) 20%,transparent),rgba(255,255,255,.04)));box-shadow:0 0 14px -6px var(--c)}
.gal .cw{display:flex;width:100%;padding:8px}
.cw svg.car{display:block;max-width:100%;height:auto}
.gal .cw svg.car{width:100%}
.sizes{display:flex;flex-direction:column;gap:8px;margin:10px 0}
.szr{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.szl{flex:0 0 130px;font:10.5px var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--pg-mut)}
.szc{display:inline-flex;flex-direction:column;gap:2px}
.fit{width:100%;overflow:hidden;position:relative;margin:12px 0}
.fit>.in{transform-origin:0 0}
.two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,390px),1fr));gap:18px;align-items:start}
.nat{display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start}
.nat>*{flex:1 1 220px;max-width:100%}
.cell.wide .sr .cr svg.car{width:58px}
.cell.wide .sr{padding:5px 6px}
.cell.wide .sr .tm{font-size:12px}

/* the app mock: Pit wall structure with Night glass material */
.rw{--bg:#0b0d10;--ln:#262d36;--ln2:#36404c;--fg:#e6eaee;--mut:#98a3b0;--dim:#6c7783;--cy:#38d6ea;--am:#ffb62e;--gr:#30e07a;--bf:blur(12px) saturate(1.3);
position:relative;isolation:isolate;display:flex;flex-direction:column;overflow:hidden;color:var(--fg);font:13px/1.35 var(--sans);font-variant-numeric:tabular-nums;border:1px solid var(--ln2);border-radius:4px;background:linear-gradient(165deg,#05070f,#090d1b 55%,#0b1024)}
.rw::before{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background:radial-gradient(34% 30% at 14% 20%,rgba(212,0,0,.30),transparent 70%),radial-gradient(32% 30% at 86% 14%,rgba(28,95,216,.40),transparent 70%),radial-gradient(36% 32% at 78% 82%,rgba(255,122,0,.18),transparent 70%),radial-gradient(30% 28% at 22% 86%,rgba(120,70,255,.28),transparent 70%),radial-gradient(26% 24% at 52% 50%,rgba(70,224,208,.10),transparent 70%)}
.rw.pc{min-height:560px}
.rw.ph{height:780px}
.rw button{font:inherit;color:inherit;cursor:pointer}
.rw svg{display:block}
.bar{position:relative;z-index:5;display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;padding:8px 12px;background:rgba(15,18,22,.62);border-bottom:1px solid var(--ln);backdrop-filter:var(--bf);-webkit-backdrop-filter:var(--bf);box-shadow:0 8px 24px rgba(0,0,0,.25)}
.hb{width:38px;height:38px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:0;background:transparent;border:1px solid var(--ln2);border-radius:2px}
.hb i{display:block;width:16px;height:2px;background:var(--fg)}
.hb[aria-expanded=true]{border-color:var(--cy);box-shadow:0 0 14px -4px var(--cy)}
.hb[aria-expanded=true] i{background:var(--cy)}
.brand{display:flex;align-items:center;gap:7px;font:700 13px var(--mono);letter-spacing:.08em;color:#fff}
.brand::before{content:"";width:8px;height:8px;border-radius:50%;background:var(--grad);box-shadow:0 0 10px #7aa8ff}
.seg{display:flex;border:1px solid var(--ln2);border-radius:2px;overflow:hidden}
.seg button{height:32px;padding:0 12px;background:transparent;border:0;border-right:1px solid var(--ln2);font:600 11px var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--mut)}
.seg button:last-child{border-right:0}
.seg button.on{background:rgba(70,224,208,.14);color:#46e0d0;box-shadow:inset 0 -2px 0 #7aa8ff}
.mn{margin-left:auto;display:flex;align-items:center;gap:4px}
.mn b{min-width:104px;text-align:center;font:700 12px var(--mono);letter-spacing:.06em;text-transform:uppercase}
.mn button{width:32px;height:32px;padding:0;background:transparent;border:1px solid var(--ln2);border-radius:2px;font-size:18px;line-height:1}
.chip{display:inline-flex;align-items:center;height:32px;padding:0 10px;border:1px solid var(--cy);border-radius:2px;font:600 11px var(--mono);letter-spacing:.06em;text-transform:uppercase;color:var(--cy)}
.shell{flex:1 1 auto;min-height:0;display:flex;position:relative}
.view{flex:1 1 0;min-width:0;overflow:hidden;padding:12px}
.menu{flex:0 0 auto;display:flex;flex-direction:column;background:rgba(15,18,22,.55);border-right:1px solid var(--ln);backdrop-filter:var(--bf);-webkit-backdrop-filter:var(--bf)}
.menu.open{width:252px}
.menu.folded{width:64px}
.menu.drawer{position:absolute;z-index:30;left:0;top:0;bottom:0;width:318px;box-shadow:12px 0 40px rgba(0,0,0,.55);background:rgba(10,14,28,.78)}
.scrim-m{position:absolute;inset:0;z-index:20;background:rgba(2,4,8,.62)}
.menu-h{padding:12px 14px 8px;font:600 10.5px var(--mono);letter-spacing:.16em;text-transform:uppercase;color:var(--mut);border-bottom:1px solid var(--ln)}
.si{border-bottom:1px solid var(--ln)}
.si>button{width:100%;min-height:56px;display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:4px 10px;padding:6px 12px 6px 9px;background:transparent;border:0;border-left:3px solid var(--c);text-align:left;box-shadow:inset 22px 0 30px -26px var(--c)}
.si>button:hover{background:rgba(255,255,255,.05)}
.si .cw.pair{flex-direction:column;gap:2px}
.si .nm{display:flex;flex-direction:column;font-weight:600;font-size:13px;line-height:1.25}
.si .nm small{font:10px var(--mono);letter-spacing:.04em;color:var(--mut);font-weight:400}
.si .tg{font:600 9.5px var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--gr)}
.si .cd{display:none}
.menu-f{margin-top:auto;padding:12px 14px;font-size:10.5px;line-height:1.45;color:var(--mut);border-top:1px solid var(--ln)}
.menu.folded .si>button{grid-template-columns:1fr;justify-items:center;gap:3px;padding:8px 2px 7px;min-height:60px;border-left-width:3px}
.menu.folded .nm,.menu.folded .tg{display:none}
.menu.folded .cd{display:block;font:700 11px var(--mono);letter-spacing:.06em;color:color-mix(in srgb,var(--c) 55%,#fff)}
.menu.folded .cw{padding:2px 2px}
.menu.folded .cw.pair{gap:1px}
.menu.drawer .si>button{min-height:62px}
.month .dow{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:1px;padding:0 1px 4px}
.dow span{padding:2px 6px;font:600 10px var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--mut)}
.grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));grid-auto-rows:minmax(84px,auto);gap:1px;background:var(--ln);border:1px solid var(--ln)}
.cell{position:relative;min-width:0;padding:5px 5px 6px;background:rgba(15,18,22,.78);overflow:hidden;display:flex;flex-direction:column;gap:4px}
.cell.out{background:rgba(11,13,16,.8)}
.cell>.dn{font:11px var(--mono);color:var(--mut)}
.cell.out>.dn{color:var(--dim)}
.cell.ev{background:linear-gradient(180deg,rgba(122,168,255,.13),rgba(255,255,255,.035)),rgba(15,18,22,.7);box-shadow:inset 0 1px 0 rgba(255,255,255,.08)}
.cell.today::after{content:"";position:absolute;inset:0;border:1px solid #7aa8ff;box-shadow:inset 0 0 16px -4px #7aa8ff;pointer-events:none}
.hd{display:flex;align-items:center;gap:5px;min-width:0}
.hd .dn{margin-left:auto;font:700 11px var(--mono);color:var(--mut)}
.cell.today .dn{color:var(--am)}
.cc{flex:0 0 auto;padding:1px 4px;border:1px solid rgba(255,255,255,.22);border-radius:2px;font:600 9.5px var(--mono);letter-spacing:.06em;color:var(--mut)}
.hd b{font-size:11.5px}
.sl{display:flex;flex-direction:column;gap:3px}
.sr{--cc:color-mix(in srgb,var(--c) 55%,#fff);display:grid;grid-template-columns:auto minmax(0,1fr);grid-template-areas:"cr tm" "cr tx";align-items:center;gap:0 6px;padding:3px 4px 3px 5px;background:linear-gradient(90deg,color-mix(in srgb,var(--c) 18%,transparent),rgba(11,13,16,.6) 70%);border-left:2px solid var(--c);line-height:1.25}
.sr .cr{grid-area:cr;display:block}
.sr .cr svg.car{width:34px;height:auto}
.sr .tm{grid-area:tm;font:700 10.5px var(--mono);letter-spacing:.03em;white-space:nowrap}
.sr .tm .sc{color:var(--cc)}
.sr .tm i{font-style:normal;color:var(--mut)}
.sr .tx{grid-area:tx;font:600 11.5px var(--mono);color:var(--fg)}
.sr .nm{display:none}
.k-quali .tx{color:var(--cy)}.k-sprint .tx{color:#ff7fcc}.k-race .tx{color:var(--am)}.k-practice .tx{color:#d3dae1}
.more button{width:100%;padding:2px 6px;background:transparent;border:1px dashed var(--ln2);border-radius:2px;font:600 10.5px var(--mono);letter-spacing:.06em;color:var(--cy);text-align:left}
/* weekend card and the day card show session names and larger cars */
.cell.card,.wcard .sr{--cw:46px}
.cell.card{padding:8px;gap:6px;border:1px solid var(--ln2);border-radius:4px;background:rgba(15,18,22,.6);backdrop-filter:var(--bf);-webkit-backdrop-filter:var(--bf)}
.cell.card .hd{padding-bottom:6px;border-bottom:1px solid var(--ln)}
.cell.card .hd .dn{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--am)}
.cell.card .sr,.wcard .sr{grid-template-columns:auto auto minmax(0,1fr) auto;grid-template-areas:"cr tm nm tx";gap:0 8px;padding:5px 8px 5px 7px}
.cell.card .sr .cr svg.car,.wcard .sr .cr svg.car{width:46px}
.cell.card .sr .nm,.wcard .sr .nm{display:block;grid-area:nm;font-size:12.5px;overflow-wrap:anywhere}
.cell.card .sr .tx,.wcard .sr .tx{font-size:12px}
.k-race .nm{font-weight:700;color:#fff}
.rw.ph .cell.card .sr,.rw.ph .wcard .sr{grid-template-columns:auto minmax(0,1fr) auto;grid-template-areas:"cr tm tx" "cr nm nm"}
.cards2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}
.wcard{--c:#d40000;border:1px solid var(--ln2);border-radius:4px;overflow:hidden;background:rgba(15,18,22,.6);backdrop-filter:var(--bf);-webkit-backdrop-filter:var(--bf);box-shadow:0 0 34px -14px var(--c),0 10px 30px rgba(0,0,0,.35);margin-bottom:12px;color:var(--fg);font:13px/1.35 var(--sans)}
.cards2 .wcard{margin-bottom:0}
.wh{padding:12px 14px;border-bottom:1px solid var(--ln);background:radial-gradient(120% 90% at 100% 0%,color-mix(in srgb,var(--c) 30%,transparent),transparent 62%),radial-gradient(90% 70% at 0% 100%,rgba(120,70,255,.2),transparent 70%)}
.wt{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
.wt b{font:700 14px var(--mono);letter-spacing:.04em;text-transform:uppercase}
.tag{padding:1px 6px;border:1px solid rgba(255,182,46,.5);border-radius:2px;font:600 10px var(--mono);font-style:normal;letter-spacing:.08em;text-transform:uppercase;color:var(--am)}
.ws{margin:3px 0 10px;font:10.5px/1.4 var(--mono);color:var(--mut)}
.cargrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(98px,1fr));gap:8px}
.cg{padding:6px}
.cg .cw{display:flex;width:100%}
.cg .cw svg.car{width:100%}
.days{padding:8px 12px 12px;display:flex;flex-direction:column;gap:8px}
.wd{display:flex;flex-direction:column;gap:3px}
.wd h4{margin:0 0 3px;padding-bottom:3px;border-bottom:1px solid var(--ln);font:600 10px var(--mono);letter-spacing:.12em;text-transform:uppercase;color:var(--cy)}
.daycard{margin-top:10px}
.mini{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:1px;background:var(--ln);border:1px solid var(--ln)}
.mini .dw{padding:3px 0;text-align:center;font:600 9.5px var(--mono);letter-spacing:.1em;color:var(--mut);background:rgba(15,18,22,.8)}
.md{display:flex;flex-direction:column;align-items:center;gap:3px;padding:4px 0 5px;min-height:42px;background:rgba(15,18,22,.7)}
.md b{font:600 11px var(--mono)}
.md.out{opacity:.45}
.md.sel{outline:1px solid #7aa8ff;outline-offset:-1px;background:rgba(122,168,255,.18);box-shadow:0 0 14px -2px rgba(122,168,255,.7)}
.dots{display:flex;gap:2px}
.dots i{width:5px;height:5px;border-radius:50%}
.rw.ph .bar{padding:6px 8px;gap:6px}
.rw.ph .mn{margin-left:auto}
.rw.ph .mn b{min-width:0;font-size:11.5px}
.rw.ph .seg{flex:1 1 100%}
.rw.ph .seg button{flex:1 1 0;height:40px}
.rw.ph .view{padding:8px}
.rw.ph .mn button,.rw.ph .hb{height:40px}
.rw.ph .hb{width:40px}
.rw.ph .brand{flex:1 1 auto}
/* hover and focus */
.rw :focus-visible,.pg :focus-visible{outline:2px solid var(--cy);outline-offset:2px}

/* index form */
.cards4{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,480px),1fr));gap:14px}
.sc4{padding:12px 14px}
.sc4 h3 span{display:inline-block;margin-right:8px;padding:0 7px;border-radius:2px;background:var(--grad);color:#06102a;font:700 13px var(--mono)}
.sc4 .gal{grid-template-columns:repeat(auto-fill,minmax(min(100%,150px),1fr));gap:8px}
.sc4 .gal figure{padding:6px}
.sc4 .gal .cw{padding:4px}
.q{margin:14px 0;padding:12px 14px}
.q h3 span{display:inline-block;margin-right:8px;padding:0 7px;border-radius:2px;background:#ffb62e;color:#1a1204;font:700 12px var(--mono)}
.q label{display:flex;align-items:flex-start;gap:8px;margin:4px 0}
.q input[type=radio],.q input[type=checkbox]{margin-top:3px;accent-color:#7aa8ff}
.q textarea{display:block;width:100%;min-height:62px;margin-top:8px;padding:8px;border:1px solid var(--ln2,#36404c);border-radius:2px;background:rgba(5,7,15,.7);color:var(--pg-fg);font:13px/1.4 var(--sans);resize:vertical}
.q .hint{font:10.5px var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--pg-mut);margin-top:8px}
.checks{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:0 14px}
pre.out{padding:12px;margin:10px 0;max-height:360px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.45 var(--mono);color:#cdd5dd}
.act{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}
`;

/* ---------- inline script: scale the fixed-width mocks, Formula E colour, and (index) the answer ---------- */
const FIT_JS = `
function fit(){document.querySelectorAll('.fit').forEach(function(f){var i=f.firstElementChild,w=+f.dataset.w,s=Math.min(1,f.clientWidth/w);i.style.transform='scale('+s+')';f.style.height=Math.ceil(i.offsetHeight*s)+'px';});}
function setFE(m){document.documentElement.classList.toggle('fe-blue',m==='blue');document.querySelectorAll('.fet button').forEach(function(b){b.classList.toggle('on',b.dataset.fe===m);b.setAttribute('aria-pressed',b.dataset.fe===m);});if(window.feChanged)window.feChanged(m);}
document.querySelectorAll('.fet button').forEach(function(b){b.addEventListener('click',function(){setFE(b.dataset.fe);});});
window.addEventListener('resize',fit);window.addEventListener('load',fit);fit();setFE('white');
`;

const feToggle = '<div class="fet" role="group" aria-label="Formula E colour"><span>Formula E car</span><button type="button" data-fe="white" aria-pressed="true">White with blue</button><button type="button" data-fe="blue" aria-pressed="false">Electric blue</button></div>' +
  '<p class="note">Formula E colour: your Q9 answer on 26 Nov was "Electric blue"; your 30 Nov answer says white for every look. Both are one click here (white car with electric blue accents, or an electric blue car). The index asks which one you want, and white is the default until you say.</p>';

const NAVHTML = (cur) => '<nav class="nav" aria-label="Pages"><a href="RW.CARS.DESIGN.html"' + (cur === 'idx' ? ' class="on"' : '') + '>Index and questions</a>' +
  STYLES.map((s) => '<a href="RW.CARS.DESIGN-' + s.file + '.html"' + (cur === s.k ? ' class="on"' : '') + '>' + s.k + ' ' + s.name + '</a>').join('') + '</nav>';

function head(title) {
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(title) + '</title><style>' + CSS + '</style></head>';
}

/* ---------- one style's page ---------- */
function stylePage(k) {
  const S = STYLES.find((x) => x.k === k);
  const plate = k === 'B' ? '<style>.rw,.gal,.sizes,.cards4{--plate:var(--b-bg)}</style>' : '';
  const dc = dayCells(k);
  const cellsHtml = '<div class="nat">' + [dc.fri, dc.sat, dc.sun].map((c) => '<div class="grid1" style="max-width:300px">' + c.replace('class="cell ', 'class="cell wide ') + '</div>').join('') + '</div>';
  return head('Rawe Ceek cars, style ' + k + ': ' + S.name) + '<body>' + st.symbols(k, cars) + plate +
    '<main class="pg"><div class="k">RW.CARS.DESIGN | style ' + k + ' of 4</div><h1>' + S.k + ' ' + S.name + '</h1><p>' + esc(S.line) + '</p>' + NAVHTML(k) + feToggle +
    '<h2>The seven drawings</h2><p class="mut">Six series, seven cars: the Ferrari 499P is drawn twice (#50 and #51, with the crown on #51). Side-on, like the logo\'s classic profile. Colours, shapes and numbers only, no logos or sponsor marks.</p>' + gallery(k) +
    '<h2>At the sizes the app uses</h2><p class="mut">The three sizes the cars really get: the folded rail, the open rail and a day cell. The small versions drop fine detail and numbers.</p>' + sizes(k) +
    '<h2>Left rail, month and day cells (PC)</h2><p class="mut">The rail open with names, the month view with the Silverstone weekend (sample data), the cars on every session row. Pit wall structure, Night glass material.</p>' + pcMock(k, 'open') +
    '<h2>Left rail folded, weekend cards (PC)</h2><p class="mut">The rail folded to 64 px (small car and series code), and the weekend cards: Silverstone with the F1, F2, F3 and F1 Academy cars, and the Formula E stand-in.</p>' + pcMock(k, 'folded') +
    '<h2>Phone</h2><p class="mut">Left: the drawer from the left over the month, with the day card. Right: the weekend cards on a phone.</p><div class="two">' + phoneMock(k, 'drawer') + phoneMock(k, 'cards') + '</div>' +
    '<h2>Month day cells, close up</h2><p class="mut">Fri 3, Sat 4 (today) and Sun 5 Jul, shown larger than in the month grid. Sample data.</p><div class="cellrow">' + cellsHtml + '</div>' +
    '</main><script>' + FIT_JS + '</script></body></html>';
}

/* ---------- the index with the questions ---------- */
function indexPage() {
  const symbols = STYLES.map((s) => st.symbols(s.k, cars)).join('');
  const cards = STYLES.map((s) => '<section class="glass sc4" id="sty-' + s.k + '"><h3><span>' + s.k + '</span>' + s.name + '</h3><p class="mut">' + esc(s.line) + '</p><div class="stylewrap" data-style="' + s.k + '">' + gallery(s.k, 150) + sizes(s.k) + '</div><p><a class="btn pri" href="RW.CARS.DESIGN-' + s.file + '.html">Open style ' + s.k + ' in the app</a></p></section>').join('');
  const radio = (name, v, label) => '<label><input type="radio" name="' + name + '" value="' + esc(label) + '"> <span>' + esc(label) + '</span></label>';
  const chk = (name, label) => '<label><input type="checkbox" name="' + name + '" value="' + esc(label) + '"> <span>' + esc(label) + '</span></label>';
  const ta = (id) => '<div class="hint">Your comment on this question (optional)</div><textarea id="c-' + id + '" data-q="' + id + '" aria-label="Comment on this question"></textarea>';
  const Q = [
    ['q1', 'Which drawing style do you want?', STYLES.map((s) => radio('q1', s.k, s.k + ': ' + s.name)).join('') + radio('q1', 'mix', 'A mix (say which parts in the comment)') + radio('q1', 'none', 'None of them, draw four more')],
    ['q2', 'What should change in the style you picked?', '<div class="checks">' + ['Larger numbers on the cars', 'More detail', 'Less detail', 'Brighter colours', 'Calmer colours', 'Thicker outlines', 'Thinner outlines', 'Cars look too cartoon-like', 'Cars look too stiff or technical'].map((l) => chk('q2', l)).join('') + '</div>'],
    ['q3', 'Anything for a particular series or car?', '<div class="checks">' + ['Formula 1: should look more like the Ferrari', 'Formula 2: the blue is off', 'Formula 3: the orange is off', 'F1 Academy: not enough like the #32 car', 'WEC: the 499P #50 or #51 needs work', 'Formula E: the shape needs work'].map((l) => chk('q3', l)).join('') + '</div>'],
    ['q4', 'Formula E colour: white or electric blue?', radio('q4', 'w', 'White with electric blue accents (your 30 Nov answer)') + radio('q4', 'b', 'Electric blue car (your Q9 answer on 26 Nov)') + radio('q4', 'both', 'White in some looks and blue in others (say which in the comment)')],
    ['q5', 'Do you also want a three-quarter view?', '<p class="mut">All four styles are side-on, as you asked for the logo\'s classic profile. A three-quarter view is possible for the big weekend card header if you want it.</p>' + radio('q5', 'n', 'No, side-on only') + radio('q5', 'y', 'Yes, also a three-quarter view for the weekend card header') + radio('q5', 'l', 'Later, not now')]
  ];
  const qs = Q.map((q, i) => '<section class="glass q"><h3><span>Q' + (i + 1) + '</span>' + q[1] + '</h3>' + q[2] + ta(q[0]) + '</section>').join('');
  const js = `
var QS=${JSON.stringify(Q.map((q) => ({ id: q[0], t: q[1] })))};
function ans(name,multi){var el=document.querySelectorAll('input[name='+name+']:checked'),o=[];el.forEach(function(e){o.push(e.value);});return o.length?o.join('; '):'(no answer)';}
function build(){var L=['RW.CARS.DESIGN answers, Rawe Ceek car drawings',''];QS.forEach(function(q,i){var c=document.getElementById('c-'+q.id).value.trim();L.push('Q'+(i+1)+'. '+q.t);L.push('Answer: '+ans(q.id));L.push('Comment on Q'+(i+1)+': '+(c||'(none)'));L.push('');});var a=document.getElementById('c-extra').value.trim();L.push('Additional comments: '+(a||'(none)'));L.push('');L.push('Formula E colour shown on this page when the answer was made: '+(document.documentElement.classList.contains('fe-blue')?'electric blue':'white with blue accents'));return L.join('\\n');}
function upd(){document.getElementById('out').textContent=build();}
document.addEventListener('input',upd);document.addEventListener('change',upd);window.feChanged=upd;
document.getElementById('copy').addEventListener('click',function(){var t=build(),b=document.getElementById('copy');function ok(){b.textContent='Copied';setTimeout(function(){b.textContent='Copy answer';},1800);}
if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(ok,function(){fb(t);ok();});}else{fb(t);ok();}});
function fb(t){var x=document.createElement('textarea');x.value=t;document.body.appendChild(x);x.select();try{document.execCommand('copy');}catch(e){}document.body.removeChild(x);}
document.getElementById('save').addEventListener('click',function(){var u=URL.createObjectURL(new Blob([build()],{type:'text/plain'})),a=document.createElement('a');a.href=u;a.download='RW.CARS.DESIGN-answers.txt';document.body.appendChild(a);a.click();document.body.removeChild(a);setTimeout(function(){URL.revokeObjectURL(u);},500);});
upd();
`;
  return head('Rawe Ceek: four ways to draw the series\' cars') + '<body>' + symbols + '<style>.rw,.gal,.sizes,.stylewrap[data-style=B]{--plate:initial}.stylewrap[data-style=B] .cw{--plate:var(--b-bg)}</style>' +
    '<main class="pg"><div class="k">RW.CARS.DESIGN | four suggestions</div><h1>Rawe Ceek: the cars, drawn four ways</h1>' +
    '<p>You asked for the series\' cars to look like the real cars, as drawings, with four different suggestions, in the Pit wall look with Night glass mixed in. Here are the four: <b>A flat livery</b>, <b>B technical line</b>, <b>C ink and marker</b>, <b>D soft gloss</b>. Each one has all seven drawings (F1 in Ferrari colours, F2 blue, F3 orange, F1 Academy in the #32 car colours, the Ferrari 499P #50 and #51, and the Formula E car), side-on, and a page that shows it in the rail, the month cells and the weekend card at PC and phone size. Colours, shapes and numbers only, no logos, wordmarks or sponsor marks. All data on the pages is sample data.</p>' +
    NAVHTML('idx') + feToggle + '<h2>The four styles</h2><div class="cards4">' + cards + '</div>' +
    '<h2>Your answers</h2><p class="mut">Every question has an optional comment box, and there is one box for anything else at the end. Copy answer or Save as a text file: both include every comment, labelled by question.</p>' + qs +
    '<section class="glass q"><h3><span>+</span>Additional comments</h3><div class="hint">Anything else (optional)</div><textarea id="c-extra" aria-label="Additional comments"></textarea></section>' +
    '<div class="act"><button class="btn pri" id="copy" type="button">Copy answer</button><button class="btn" id="save" type="button">Save as .txt</button></div><h2>Your answer as text</h2><pre class="glass out" id="out" aria-live="polite"></pre>' +
    '</main><script>' + FIT_JS + js + '</script></body></html>';
}

module.exports = { stylePage, indexPage, STYLES, SERIES, cars, rail, car, cw };
