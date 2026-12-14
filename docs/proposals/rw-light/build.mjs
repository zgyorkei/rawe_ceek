// @ts-check
// RW.THEME.LIGHT.DESIGN: four light options beside the dark first look, as self-contained pages (a.html to d.html and
// index.html with the questions). The user, 2026-11-26, on RW.DESIGN Q12: "Dark first, a light option later". Each page
// draws the same mock of the made app (the month with the day sheet, the list with the champion window, and the phone)
// with the app's own cars, flags and track outlines, inlined, so a page needs nothing from outside.
//
//   node docs/proposals/rw-light/build.mjs
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const OUT = import.meta.dirname;
const read = (p) => fs.readFileSync(path.join(ROOT, p));
const dataUri = (p, type) => `data:${type};base64,${read(p).toString('base64')}`;
const circuits = JSON.parse(read('src/art/circuits.json').toString('utf8')).circuits;

const SERIES = [
  { id: 'f1', code: 'F1', name: 'Formula 1', color: '#d40000', car: 'f1' },
  { id: 'f2', code: 'F2', name: 'Formula 2', color: '#1c5fd8', car: 'f2' },
  { id: 'f3', code: 'F3', name: 'Formula 3', color: '#ff7a00', car: 'f3' },
  { id: 'f1a', code: 'F1A', name: 'F1 Academy', color: '#ffd500', car: 'f1a' },
  { id: 'wec', code: 'WEC', name: 'World Endurance', color: '#c4161c', car: 'wec51' },
  { id: 'fe', code: 'FE', name: 'Formula E', color: '#00b4ff', car: 'fe' },
];
const S = Object.fromEntries(SERIES.map((s) => [s.id, s]));
const FLAGS = ['qa', 'us', 'it', 'ae'];

// The month of the mock: November 2026 as the demo data has it, the viewer's times in Budapest (UTC+1).
/** @type {Record<string, { flag: string, city: string, circuit: string, rows: [string, string, string][] }>} */
const DAYS = {
  '2026-11-06': { flag: 'it', city: 'Monza', circuit: 'monza', rows: [['wec', '10:30', 'Free Practice 1'], ['wec', '14:30', 'Free Practice 2']] },
  '2026-11-07': { flag: 'it', city: 'Monza', circuit: 'monza', rows: [['wec', '10:30', 'Free Practice 3'], ['wec', '15:00', 'Qualifying'], ['wec', '15:20', 'Hyperpole']] },
  '2026-11-08': { flag: 'it', city: 'Monza', circuit: 'monza', rows: [['wec', '11:00', '6 Hours of Monza']] },
  '2026-11-20': { flag: 'us', city: 'Las Vegas', circuit: 'vegas', rows: [['f1', '01:30', 'Practice 1'], ['f1a', '03:00', 'Practice'], ['f1', '05:00', 'Practice 2'], ['f1a', '06:30', 'Qualifying']] },
  '2026-11-21': { flag: 'us', city: 'Las Vegas', circuit: 'vegas', rows: [['f1', '01:30', 'Practice 3'], ['f1a', '03:15', 'Race 1'], ['f1', '05:00', 'Qualifying']] },
  '2026-11-22': { flag: 'us', city: 'Las Vegas', circuit: 'vegas', rows: [['f1a', '01:20', 'Race 2'], ['f1', '05:00', 'Race']] },
  '2026-11-27': { flag: 'qa', city: 'Lusail', circuit: 'losail', rows: [['f2', '12:00', 'Practice'], ['f1', '14:30', 'Practice 1'], ['f2', '16:00', 'Qualifying'], ['f1', '18:00', 'Practice 2']] },
  '2026-11-28': { flag: 'qa', city: 'Lusail', circuit: 'losail', rows: [['f1', '15:30', 'Practice 3'], ['f2', '17:15', 'Sprint'], ['f1', '19:00', 'Qualifying']] },
  '2026-11-29': { flag: 'qa', city: 'Lusail', circuit: 'losail', rows: [['f2', '13:00', 'Feature race'], ['f1', '17:00', 'Race']] },
};
const TODAY = '2026-11-27';

// ---------- the parts, the same markup for every option ----------

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const outline = (key, cls = 'trk') => {
  const o = circuits[key]?.outline;
  return o ? `<svg class="${cls}" viewBox="${o.viewBox}" aria-hidden="true"><path d="${o.d}"/></svg>` : '';
};
const flag = (f) => `<i class="flag fl-${f}" aria-hidden="true"></i>`;
const car = (id) => `<i class="car car-${S[id].car}" aria-hidden="true"></i>`;
const row = ([s, t, name], results = false) =>
  `<li class="ses" style="--c:${S[s].color}"><b class="sc">${S[s].code}</b><time>${t}</time><span class="sn">${esc(name)}</span>${results ? '<button class="rb">Results</button>' : ''}</li>`;

function bar(narrow = false) {
  return `<header class="bar">
  <button class="hb" aria-label="Series menu"><i></i><i></i><i></i></button>
  <span class="brand">Rawe Ceek</span>
  <div class="seg">${['Auto', 'Month', 'Weekend', 'List'].map((v, i) => `<button class="${i === 1 ? 'on' : ''}">${v}</button>`).join('')}</div>
  ${narrow ? '' : '<div class="mn"><button aria-label="Previous month">&lsaquo;</button><b>November 2026</b><button aria-label="Next month">&rsaquo;</button></div>'}
  <label class="spoil"><input type="checkbox" checked> Hide winners</label>
</header>`;
}

function rail() {
  return `<nav class="rail"><div class="rh">Series</div><ul>${SERIES.map((s, i) => `<li class="si${i === 3 ? ' off' : ''}" style="--c:${s.color}">${car(s.id)}<span class="nm">${s.name}</span><span class="tg">${i === 3 ? 'hidden' : 'shown'}</span><button class="cal" aria-label="Add to calendar"><svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="1.5"/><path d="M3.5 9.5h17M8 3v4M16 3v4M12 12.5v5M9.5 15h5"/></svg></button></li>`).join('')}</ul>
<div class="rcal"><div class="rh">Your calendar</div><button class="all">Add my series</button></div></nav>`;
}

function month() {
  const first = Date.UTC(2026, 10, 1);
  const lead = (new Date(first).getUTCDay() + 6) % 7; // Monday first
  const cells = [];
  for (let i = 0; i < 35; i++) {
    const day = new Date(first + (i - lead) * 86_400_000).toISOString().slice(0, 10);
    const inMonth = day.slice(5, 7) === '11';
    const d = DAYS[day];
    const cls = ['cell', inMonth ? '' : 'out', d ? 'ev' : '', day === TODAY ? 'today' : ''].filter(Boolean).join(' ');
    cells.push(`<div class="${cls}"><span class="dn">${Number(day.slice(8))}</span>${d ? `${outline(d.circuit, 'bgtrk')}<div class="hd">${flag(d.flag)}<span>${d.city}</span></div><ul>${d.rows.slice(0, 3).map((r) => row(r)).join('')}</ul>${d.rows.length > 3 ? `<span class="more">+${d.rows.length - 3} more</span>` : ''}` : ''}</div>`);
  }
  return `<div class="month"><div class="wd">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((w) => `<span>${w}</span>`).join('')}</div><div class="grid">${cells.join('')}</div></div>`;
}

const WX = [['12', 'sun', 27, 0, 14], ['13', 'sun', 28, 0, 15], ['14', 'sun', 28, 0, 16], ['15', 'part', 27, 0, 17], ['16', 'part', 26, 0, 15], ['17', 'clear', 25, 0, 13], ['18', 'clear', 24, 0, 12], ['19', 'clear', 23, 0, 11]];
const wxIcon = (k) => (k === 'part'
  ? '<svg class="wxi" viewBox="0 0 32 32"><circle cx="12" cy="12" r="5" class="sun"/><path class="cl" d="M11 25a5 5 0 0 1 0-10 7 7 0 0 1 13.5-1.5A5.5 5.5 0 0 1 24 25z"/></svg>'
  : k === 'clear'
    ? '<svg class="wxi" viewBox="0 0 32 32"><path class="moon" d="M20 6a10 10 0 1 0 6 16 8 8 0 0 1-6-16z"/></svg>'
    : '<svg class="wxi" viewBox="0 0 32 32"><circle cx="16" cy="16" r="6" class="sun"/><path class="ray" d="M16 4v3M16 25v3M4 16h3M25 16h3M7.5 7.5l2 2M22.5 22.5l2 2M7.5 24.5l2-2M22.5 9.5l2-2"/></svg>');

function sheet(narrow = false) {
  const d = DAYS[TODAY];
  const track = { '12:00': '14:00', '14:30': '16:30', '16:00': '18:00', '18:00': '20:00' };
  return `<aside class="sheet${narrow ? ' bottom' : ''}" role="dialog" aria-label="Friday 27 November">
  <div class="ph">${outline('losail', 'bgtrk')}<div class="pt">${flag('qa')}<div><h3>Fri 27 Nov, Lusail</h3><p>Qatar Grand Prix: Formula 1 round 22, Formula 2 round 13</p></div></div><button class="x" aria-label="Close">&times;</button></div>
  <section class="prog"><h4>Programme</h4><ol>${d.rows.map(([s, t, n]) => `<li style="--c:${S[s].color}"><span class="tm"><b>${t}</b><small>${track[t]} track</small></span><span class="sb">${S[s].code}</span><span class="sn">${n}</span><span class="st">upcoming</span></li>`).join('')}</ol></section>
  <section class="wx"><h4>Weather at the track (sample)</h4><table><thead><tr><th>Hour</th><th></th><th>Temp</th><th>Rain</th><th>Wind</th></tr></thead><tbody>${WX.map(([h, k, t, r, w]) => `<tr class="${['14', '16', '18'].includes(h) ? 'on' : ''}"><td>${h}:00</td><td>${wxIcon(k)}</td><td>${t}&deg;</td><td>${r}%</td><td>${w} km/h</td></tr>`).join('')}</tbody></table></section>
</aside>`;
}

function list() {
  const weekends = [
    { flag: 'qa', title: 'Qatar Grand Prix', where: 'Lusail', dates: 'Fri 27 to Sun 29 Nov', series: ['f1', 'f2'], days: ['2026-11-27', '2026-11-28', '2026-11-29'], circuit: 'losail' },
    { flag: 'ae', title: 'Abu Dhabi', where: 'Yas Marina', dates: 'Thu 3 to Sat 5 Dec', series: ['f2'], days: [], circuit: 'yas_marina' },
  ];
  return `<div class="list">${weekends.map((w) => `<article class="lw"><header>${outline(w.circuit, 'bgtrk')}${flag(w.flag)}<div><h3>${w.title}</h3><p>${w.where}, ${w.dates}</p></div><span class="chips">${w.series.map((s) => `<b style="--c:${S[s].color}">${S[s].code}</b>`).join('')}</span></header>${w.days.length ? `<ul>${w.days.flatMap((day) => DAYS[day].rows.map((r) => row(r, day < TODAY))).join('')}</ul>` : '<p class="tbd">Sessions: Thu 3 Dec 21:00 Practice, Qualifying; Fri 4 Dec Sprint; Sat 5 Dec Feature race</p>'}</article>`).join('')}</div>`;
}

const HEAD = dataUri('art/final/head/3d/head-3d@2x.png', 'image/png');
const fab = () => `<button class="fab"><img src="${HEAD}" alt="" width="30" height="30"><span>Champion?</span></button>`;

function champion(narrow = false) {
  const rows = [['Antonelli', 402, '9 / 3 / 4'], ['Verstappen', 304, '4 / 5 / 4'], ['Hamilton', 267, '1 / 3 / 3'], ['Russell', 264, '3 / 4 / 1'], ['Norris', 264, '3 / 2 / 2'], ['Leclerc', 250, '1 / 3 / 2'], ['Piastri', 167, '0 / 1 / 2']];
  return `<div class="champ${narrow ? ' full' : ''}" role="dialog" aria-label="Champion window">
  <header class="chh"><img src="${HEAD}" alt="" width="28" height="28"><h3>Can Charles Leclerc still be champion?</h3><button class="x" aria-label="Close">&times;</button></header>
  <div class="chb">
    <p class="chead"><b>Not this season.</b> Mathematically out since the United States Grand Prix (round 18, 25 Oct 2026).</p>
    <p class="csub">Antonelli is champion since the Mexico City Grand Prix (round 19). What is still open for Charles: 3rd place in the standings.</p>
    <div class="sum"><code>250 + 50 = 300 &lt; 304</code><span>His best total is below Verstappen's 304, so 2nd place and the title are out of reach.</span></div>
    <p class="goal">3rd is still possible if he scores at least 18 more points than Hamilton (17 more on a better countback), and at least 15 more than Russell and Norris (14 on a better countback).</p>
    <table class="ladder"><caption>Standings 2026 after round 21, Las Vegas Grand Prix</caption><thead><tr><th>#</th><th>Driver</th><th>Pts</th><th>Gap</th><th>W / 2 / 3</th></tr></thead><tbody>${rows.map(([n, p, c], i) => `<tr class="${n === 'Leclerc' ? 'me' : ''}"><td>${i + 1}</td><td>${n}</td><td>${p}</td><td>${i ? `-${402 - Number(p)}` : ''}</td><td>${c}</td></tr>`).join('')}</tbody></table>
    <div class="ex">${[['Wins every race left', 300, 'Hamilton may add at most 33 points. Russell and Norris at most 35.'], ['Wins one race, 2nd in the other', 293, 'Hamilton may add at most 26 points. Russell and Norris at most 28.'], ['2nd in every race left', 286, 'Hamilton may add at most 19 points. Russell and Norris at most 21.']].map(([t, p, n]) => `<div class="exc"><h4>${t}</h4><b>${p} points</b><p>${n}</p><button>Try it below</button></div>`).join('')}</div>
    <div class="calc"><fieldset><legend>Qatar GP, 29 Nov</legend>${['Leclerc', 'Hamilton', 'Russell', 'Norris'].map((n, i) => `<label class="${i ? '' : 'me'}"><span>${n}</span><select><option>${i ? 'outside the points' : 'P1 (25 pts)'}</option></select></label>`).join('')}</fieldset><p class="verdict">Charles ends <b>3rd</b> with 300 points.</p></div>
  </div>
</div>`;
}

function phoneMonth() {
  const first = Date.UTC(2026, 10, 1);
  const lead = (new Date(first).getUTCDay() + 6) % 7;
  const cells = [];
  for (let i = 0; i < 35; i++) {
    const day = new Date(first + (i - lead) * 86_400_000).toISOString().slice(0, 10);
    const d = DAYS[day];
    cells.push(`<span class="pcell${day.slice(5, 7) === '11' ? '' : ' out'}${day === TODAY ? ' today sel' : ''}${d ? ' ev' : ''}"><b>${Number(day.slice(8))}</b>${d ? `<i class="dots">${[...new Set(d.rows.map((r) => r[0]))].map((s) => `<em style="--c:${S[s].color}"></em>`).join('')}</i>` : ''}</span>`);
  }
  return `<div class="pmonth"><div class="pmh"><button>&lsaquo;</button><b>November 2026</b><button>&rsaquo;</button></div><div class="pwd">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((w) => `<span>${w}</span>`).join('')}</div><div class="pgrid">${cells.join('')}</div>
  <article class="pday">${outline('losail', 'bgtrk')}<header>${flag('qa')}<div><h3>Fri 27 Nov, Lusail</h3><p>Qatar Grand Prix</p></div></header><ul>${DAYS[TODAY].rows.map((r) => row(r)).join('')}</ul></article></div>`;
}

function pages() {
  const pc0 = `<div class="app pc">${bar()}<div class="shell">${rail()}<main class="view">${month()}</main></div>${fab()}</div>`;
  const pc1 = `<div class="app pc">${bar()}<div class="shell">${rail()}<main class="view">${month()}</main></div><div class="layer side">${sheet()}</div>${fab()}</div>`;
  const pc2 = `<div class="app pc">${bar()}<div class="shell">${rail()}<main class="view">${list()}</main></div><div class="layer mid">${champion()}</div>${fab()}</div>`;
  const ph1 = `<div class="app phone">${bar(true)}<main class="view">${phoneMonth()}</main>${fab()}</div>`;
  const ph2 = `<div class="app phone">${bar(true)}<main class="view">${phoneMonth()}</main><div class="layer up">${sheet(true)}</div></div>`;
  const ph3 = `<div class="app phone">${champion(true)}</div>`;
  const ph4 = `<div class="app phone">${bar(true)}<main class="view">${list()}</main>${fab()}</div>`;
  return { pc0, pc1, pc2, ph1, ph2, ph3, ph4 };
}

// ---------- the base layout, shared ----------

const art = `${SERIES.map((s) => `.car-${s.car}{background-image:url("${dataUri(`art/final/cars/svg/${s.car}-small.svg`, 'image/svg+xml')}")}`).join('\n')}
${FLAGS.map((f) => `.fl-${f}{background-image:url("${dataUri(`public/flags/${f}.svg`, 'image/svg+xml')}")}`).join('\n')}`;

const BASE = `
*{box-sizing:border-box}html,body{margin:0}body{font:14px/1.5 "Segoe UI",system-ui,sans-serif;background:var(--page);color:var(--ink)}
.doc{max-width:1280px;margin:0 auto;padding:26px 22px 60px}.doc>h1{margin:0 0 4px;font:700 24px/1.2 var(--head-font)}.doc>.lead{margin:0 0 6px;color:var(--mut);max-width:880px}
.doc h2{margin:30px 0 10px;font:700 13px var(--mono);letter-spacing:.12em;text-transform:uppercase;color:var(--mut)}
.frames{display:flex;flex-wrap:wrap;gap:18px;align-items:flex-start}.fw{display:flex;flex-direction:column;gap:6px}.fw>span{font:600 11px var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--mut)}
.zoom-pc{width:1400px;height:860px;zoom:.86}.zoom-ph{width:390px;height:844px;zoom:.66}
@media (max-width:1300px){.zoom-pc{zoom:.62}}
.app{position:relative;isolation:isolate;overflow:hidden;width:100%;height:100%;display:flex;flex-direction:column;background:var(--bg);color:var(--ink);border:1px solid var(--frame);font-variant-numeric:tabular-nums}
.app :where(button,select){font:inherit;color:inherit}.app :where(ul,ol){list-style:none;margin:0;padding:0}.app :where(h3,h4,p){margin:0}
.flag{display:inline-block;width:24px;height:18px;background-size:cover;background-position:center;border:1px solid var(--rule);flex:0 0 auto}
.car{display:block;width:64px;height:24px;background-size:contain;background-repeat:no-repeat;background-position:center}
.bar{display:flex;align-items:center;gap:10px;padding:8px 12px;background:var(--bar);color:var(--bar-ink);border-bottom:1px solid var(--rule)}
.hb{width:38px;height:38px;display:flex;flex-direction:column;justify-content:center;gap:4px;padding:0 9px;background:transparent;border:1px solid var(--rule);border-radius:var(--r)}.hb i{display:block;height:2px;background:currentColor}
.brand{font:700 15px var(--head-font);letter-spacing:.06em;text-transform:uppercase}
.seg{display:flex;border:1px solid var(--rule);border-radius:var(--r);overflow:hidden}.seg button{padding:7px 12px;background:transparent;border:0;border-right:1px solid var(--rule);font:600 11.5px var(--mono);text-transform:uppercase;letter-spacing:.05em}.seg button:last-child{border-right:0}.seg .on{background:var(--acc);color:var(--on-acc)}
.mn{display:flex;align-items:center;gap:6px;margin-left:auto}.mn button{width:34px;height:34px;background:transparent;border:1px solid var(--rule);border-radius:var(--r)}.mn b{min-width:150px;text-align:center;font:700 13px var(--mono);letter-spacing:.04em}
.spoil{display:flex;align-items:center;gap:6px;font:600 11.5px var(--mono);text-transform:uppercase;letter-spacing:.05em}
.shell{flex:1 1 auto;min-height:0;display:flex}
.rail{width:236px;flex:0 0 auto;display:flex;flex-direction:column;background:var(--rail);border-right:1px solid var(--rule)}
.rh{padding:12px 14px 8px;font:600 10.5px var(--mono);letter-spacing:.16em;text-transform:uppercase;color:var(--mut)}
.si{position:relative;display:grid;grid-template-columns:66px 1fr;grid-template-areas:"car nm" "car tg";gap:0 10px;align-items:center;min-height:54px;padding:6px 50px 6px 9px;border-left:3px solid var(--c);border-bottom:1px solid var(--rule)}
.si .car{grid-area:car}.si .nm{grid-area:nm;font-weight:600;font-size:13px;align-self:end}.si .tg{grid-area:tg;font:600 10px var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--ok);align-self:start}
.si.off .tg,.si.off .nm{color:var(--mut)}.si.off .car{opacity:.35;filter:grayscale(1)}
.cal{position:absolute;right:8px;top:11px;width:32px;height:32px;display:grid;place-items:center;padding:0;background:var(--panel);border:1px solid var(--rule);border-radius:var(--r)}.cal svg,.all svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.6}
.rcal{margin-top:auto;padding-bottom:12px;border-top:1px solid var(--rule)}.all{margin:0 14px;width:calc(100% - 28px);min-height:36px;background:var(--acc-soft);border:1px solid var(--acc);border-radius:var(--r);font:700 11px var(--mono);letter-spacing:.06em;text-transform:uppercase;color:var(--acc-ink)}
.view{flex:1 1 auto;min-width:0;overflow:hidden;padding:12px}
.month{display:flex;flex-direction:column;height:100%}.wd{display:grid;grid-template-columns:repeat(7,1fr);gap:var(--gap)}.wd span{padding:4px 6px;font:600 10.5px var(--mono);letter-spacing:.12em;text-transform:uppercase;color:var(--mut)}
.grid{flex:1 1 auto;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));grid-template-rows:repeat(5,1fr);gap:var(--gap)}
.cell{position:relative;overflow:hidden;padding:5px 6px;background:var(--cell);border:1px solid var(--cell-rule);border-radius:var(--r)}.cell.out{opacity:.45}.cell .dn{font:700 12px var(--mono);color:var(--mut)}
.cell.ev{background:var(--cell-ev)}.cell.today{outline:2px solid var(--today);outline-offset:-2px}.cell.today .dn{color:var(--today)}
.bgtrk{position:absolute;right:-6px;bottom:-10px;width:90px;height:90px;fill:none;stroke:var(--trk);stroke-width:7;pointer-events:none}
.hd{position:relative;display:flex;align-items:center;gap:6px;margin:2px 0 4px;font-weight:600;font-size:12px}.hd .flag{width:20px;height:15px}
.cell ul{position:relative;display:flex;flex-direction:column;gap:2px}
.ses{display:grid;grid-template-columns:auto auto 1fr auto;gap:6px;align-items:center;padding:2px 4px 2px 6px;border-left:3px solid var(--c);background:var(--row);font-size:11.5px}
.ses .sc{font:700 10px var(--mono);color:var(--code)}.ses time{font:600 11.5px var(--mono)}.ses .sn{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rb{padding:1px 7px;background:transparent;border:1px solid var(--acc);border-radius:var(--r);font:600 10px var(--mono);text-transform:uppercase;color:var(--acc-ink)}
.more{position:relative;font:600 10.5px var(--mono);color:var(--mut)}
.layer{position:absolute;inset:0;z-index:5;display:flex;background:var(--scrim)}.layer.side{justify-content:flex-end}.layer.mid{align-items:center;justify-content:center;padding:28px}.layer.up{align-items:flex-end}
.sheet{width:540px;height:100%;overflow:hidden;background:var(--sheet);border-left:1px solid var(--rule);box-shadow:var(--shadow)}.sheet.bottom{width:100%;height:88%;border-left:0;border-top:1px solid var(--rule);border-radius:calc(var(--r)*3) calc(var(--r)*3) 0 0}
.ph{position:relative;overflow:hidden;padding:16px 56px 12px 16px;border-bottom:1px solid var(--rule);background:var(--sheet-head)}.ph .bgtrk{width:130px;height:130px;right:40px;top:-20px}
.pt{position:relative;display:flex;gap:10px;align-items:center}.pt h3{font:700 17px var(--head-font)}.pt p{font-size:12.5px;color:var(--mut)}
.x{position:absolute;right:10px;top:10px;width:36px;height:36px;background:transparent;border:1px solid var(--rule);border-radius:var(--r);font-size:20px;line-height:1}
.prog,.wx{padding:12px 16px}.prog h4,.wx h4{margin-bottom:6px;font:600 10.5px var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--mut)}
.prog li{display:grid;grid-template-columns:88px 40px 1fr auto;gap:8px;align-items:center;padding:6px 8px;border-left:3px solid var(--c);border-bottom:1px solid var(--rule);background:var(--row)}
.tm{display:flex;flex-direction:column}.tm b{font:700 16px var(--mono)}.tm small{font:11px var(--mono);color:var(--mut)}.sb{font:700 11px var(--mono);color:var(--code)}.st{font:600 10px var(--mono);text-transform:uppercase;color:var(--mut)}
.wx table{width:100%;border-collapse:collapse;font:12.5px var(--mono)}.wx th,.wx td{padding:3px 6px;text-align:right;border-bottom:1px solid var(--rule)}.wx th:first-child,.wx td:first-child{text-align:left}.wx th{font-size:10px;color:var(--mut);text-transform:uppercase}.wx tr.on td{background:var(--hi);font-weight:700}
.wxi{width:22px;height:22px;display:inline-block}.wxi .sun{fill:none;stroke:var(--wx-sun);stroke-width:2}.wxi .ray{stroke:var(--wx-sun);stroke-width:2;stroke-linecap:round}.wxi .cl{fill:var(--sheet);stroke:var(--wx-cloud);stroke-width:2}.wxi .moon{fill:none;stroke:var(--wx-cloud);stroke-width:2}
.list{display:flex;flex-direction:column;gap:12px;max-width:900px}.lw{position:relative;overflow:hidden;background:var(--panel);border:1px solid var(--rule);border-radius:var(--r)}
.lw header{position:relative;display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid var(--rule);background:var(--sheet-head)}.lw header h3{font:700 16px var(--head-font)}.lw header p{font-size:12.5px;color:var(--mut)}
.chips{margin-left:auto;display:flex;gap:4px}.chips b{padding:2px 7px;border:1px solid var(--c);border-radius:var(--r);font:700 10.5px var(--mono);color:var(--code)}
.lw ul{display:flex;flex-direction:column;gap:2px;padding:8px}.lw .ses{font-size:12.5px;padding:5px 8px}.tbd{padding:10px 16px;font-size:12.5px;color:var(--mut)}
.fab{position:absolute;right:16px;bottom:16px;z-index:4;height:46px;display:flex;align-items:center;gap:8px;padding:0 14px 0 6px;background:var(--fab);border:1px solid var(--acc);border-radius:var(--r);box-shadow:var(--shadow);font:700 12px var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--acc-ink)}
.champ{width:880px;max-height:100%;display:flex;flex-direction:column;overflow:hidden;background:var(--sheet);border:1px solid var(--rule);border-radius:var(--r);box-shadow:var(--shadow)}.champ.full{width:100%;height:100%;border:0;border-radius:0}
.chh{position:relative;display:flex;align-items:center;gap:10px;padding:8px 54px 8px 12px;background:var(--sheet-head);border-bottom:1px solid var(--rule)}.chh h3{font:700 13.5px var(--head-font);letter-spacing:.04em;text-transform:uppercase}.chh .x{top:5px}
.chb{overflow:hidden;display:flex;flex-direction:column;gap:10px;padding:14px 16px}
.chead{padding:10px 12px;background:var(--panel);border:1px solid var(--rule);border-left:3px solid var(--out);font-size:14px}.chead b{color:var(--out)}.csub{font-size:12.5px;color:var(--mut)}
.sum{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;padding:10px 12px;background:var(--sum-bg);border:1px solid var(--acc)}.sum code{font:700 19px var(--mono);color:var(--num)}.sum span{flex:1 1 220px;font-size:12.5px;color:var(--mut)}
.goal{padding:10px 12px;background:var(--panel);border:1px solid var(--rule);border-left:3px solid var(--num);font-size:12.5px}
.ladder{width:100%;border-collapse:collapse;font:12.5px var(--mono)}.ladder caption{text-align:left;padding-bottom:5px;font:600 10.5px var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--acc-ink)}
.ladder th,.ladder td{padding:3px 8px;text-align:right;border-bottom:1px solid var(--rule)}.ladder th:nth-child(2),.ladder td:nth-child(2){text-align:left}.ladder th{font-size:9.5px;color:var(--mut);text-transform:uppercase}.ladder tr.me td{background:var(--hi);font-weight:700}
.ex{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.exc{display:flex;flex-direction:column;gap:3px;padding:10px 12px;background:var(--panel);border:1px solid var(--rule);border-radius:var(--r)}.exc h4{font:600 10.5px var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--acc-ink)}.exc b{font:700 15px var(--mono);color:var(--num)}.exc p{font-size:12px;color:var(--mut)}.exc button{align-self:flex-start;padding:4px 10px;background:transparent;border:1px solid var(--acc);border-radius:var(--r);font:600 10.5px var(--mono);text-transform:uppercase;color:var(--acc-ink)}
.calc{padding:10px;background:var(--panel);border:1px solid var(--rule);border-radius:var(--r)}.calc fieldset{margin:0;display:grid;grid-template-columns:repeat(4,1fr);gap:8px;border:1px solid var(--rule)}.calc legend{font:600 10.5px var(--mono);text-transform:uppercase;letter-spacing:.1em;color:var(--acc-ink)}.calc label{display:flex;flex-direction:column;gap:2px;font:600 10px var(--mono);text-transform:uppercase;color:var(--mut)}.calc label.me{color:var(--num)}.calc select{height:30px;background:var(--bg);border:1px solid var(--rule);border-radius:var(--r)}
.verdict{margin-top:8px;font:13px var(--mono);color:var(--ok)}
.champ.full .ex{grid-template-columns:1fr}.champ.full .calc fieldset{grid-template-columns:1fr 1fr}.champ.full .ladder th:nth-child(4),.champ.full .ladder td:nth-child(4){display:none}
.phone .bar{flex-wrap:wrap;gap:6px;padding:6px 8px}.phone .brand{flex:1 1 auto}.phone .seg{order:4;flex:1 1 100%}.phone .seg button{flex:1 1 0}.phone .spoil{font-size:10.5px}
.phone .view{overflow:hidden;padding:8px}
.pmonth{display:flex;flex-direction:column;gap:6px}.pmh{display:flex;align-items:center;justify-content:space-between}.pmh button{width:40px;height:36px;background:transparent;border:1px solid var(--rule);border-radius:var(--r)}.pmh b{font:700 14px var(--mono)}
.pwd,.pgrid{display:grid;grid-template-columns:repeat(7,1fr);gap:3px;text-align:center}.pwd span{font:600 10px var(--mono);color:var(--mut)}
.pcell{position:relative;height:44px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;background:var(--cell);border:1px solid var(--cell-rule);border-radius:var(--r)}.pcell b{font:600 12.5px var(--mono)}.pcell.out{opacity:.4}.pcell.ev{background:var(--cell-ev)}.pcell.sel{outline:2px solid var(--today);outline-offset:-2px}
.dots{display:flex;gap:2px}.dots em{width:6px;height:6px;border-radius:50%;background:var(--c)}
.pday{position:relative;overflow:hidden;margin-top:6px;background:var(--panel);border:1px solid var(--rule);border-radius:var(--r)}.pday header{position:relative;display:flex;gap:8px;align-items:center;padding:10px 12px;border-bottom:1px solid var(--rule)}.pday h3{font:700 15px var(--head-font)}.pday p{font-size:12px;color:var(--mut)}.pday ul{position:relative;display:flex;flex-direction:column;gap:2px;padding:6px}.pday .ses{font-size:12.5px;padding:5px 8px}
.phone .sheet .prog li{grid-template-columns:76px 34px 1fr}.phone .sheet .st{display:none}.phone .list .lw header{flex-wrap:wrap}
`;

// ---------- the four options ----------

/** @type {{ id: string, name: string, idea: string, vars: string, extra: string }[]} */
const OPTIONS = [
  {
    id: 'a',
    name: 'A. Timing sheet',
    idea: 'Paper and ink: an off-white page like a printed timing sheet, black type, hairline rules, every number in monospace, the series colours only as thin bars. No glass, no shadows: the dark look turned into print.',
    vars: '--page:#ece8de;--bg:#f6f3ea;--panel:#fffdf7;--sheet:#fffdf7;--sheet-head:#f1ede2;--rail:#f1ede2;--bar:#f6f3ea;--bar-ink:#17191c;--ink:#17191c;--mut:#686c72;--rule:#d6cfbf;--frame:#c9c1af;--cell:#fffdf7;--cell-ev:#fffdf7;--cell-rule:#ddd6c6;--row:#f6f2e8;--code:#17191c;--acc:#17191c;--acc-ink:#17191c;--acc-soft:#ece6d6;--on-acc:#fffdf7;--today:#c8102e;--ok:#1d7a3e;--out:#c8102e;--num:#a35200;--hi:#f3e7c9;--sum-bg:#fffdf7;--fab:#fffdf7;--scrim:rgba(40,34,20,.28);--shadow:none;--trk:rgba(23,25,28,.10);--wx-sun:#a35200;--wx-cloud:#5b6068;--r:0px;--gap:0px;--mono:ui-monospace,"Cascadia Mono",Consolas,monospace;--head-font:Georgia,"Times New Roman",serif',
    extra: '.grid{border-top:1px solid var(--rule);border-left:1px solid var(--rule)}.cell{border-width:0 1px 1px 0;border-color:var(--rule)}.ses{background:transparent;border-left-width:2px}.brand{font-style:italic;text-transform:none;letter-spacing:0;font-size:18px}.seg .on{background:#17191c}.chead{border-left-width:4px}',
  },
  {
    id: 'b',
    name: 'B. Daylight glass',
    idea: 'Night glass in daylight: frosted white panels over soft glows of the series colours, blurred through, rounded corners, a cool blue accent. The closest relative of the dark look, only brighter.',
    vars: '--page:#e9eef5;--bg:radial-gradient(40% 40% at 6% 0%,rgba(212,0,0,.14),transparent 70%),radial-gradient(42% 40% at 96% 6%,rgba(28,95,216,.16),transparent 70%),radial-gradient(44% 40% at 86% 100%,rgba(0,180,255,.14),transparent 70%),linear-gradient(170deg,#f4f7fb,#e6edf6);--panel:rgba(255,255,255,.66);--sheet:rgba(255,255,255,.82);--sheet-head:rgba(255,255,255,.55);--rail:rgba(255,255,255,.5);--bar:rgba(255,255,255,.6);--bar-ink:#12202c;--ink:#12202c;--mut:#5b6b7a;--rule:rgba(18,32,44,.12);--frame:#c6d2e0;--cell:rgba(255,255,255,.48);--cell-ev:rgba(255,255,255,.72);--cell-rule:rgba(255,255,255,.9);--row:rgba(255,255,255,.7);--code:#12202c;--acc:#0a7fc2;--acc-ink:#076aa3;--acc-soft:rgba(10,127,194,.12);--on-acc:#fff;--today:#0a7fc2;--ok:#138a4b;--out:#c2185b;--num:#b45f00;--hi:rgba(255,196,0,.2);--sum-bg:rgba(255,255,255,.8);--fab:rgba(255,255,255,.75);--scrim:rgba(160,175,195,.35);--shadow:0 10px 34px rgba(30,60,100,.16);--trk:rgba(10,127,194,.16);--wx-sun:#e08a00;--wx-cloud:#6a7f94;--r:10px;--gap:6px;--mono:ui-monospace,"Cascadia Mono",Consolas,monospace;--head-font:"Segoe UI",system-ui,sans-serif',
    extra: '.app{background:var(--bg)}.bar,.rail,.cell,.sheet,.champ,.lw,.pday,.fab{backdrop-filter:blur(16px) saturate(1.3)}.ses{border-radius:6px}.cal,.all,.rb,.exc button{border-radius:999px}.seg{border-radius:999px}.seg .on{border-radius:999px}',
  },
  {
    id: 'c',
    name: 'C. Pit lane white',
    idea: 'Bright white with bold blocks: the top bar stays a black pit-wall strip, each day and weekend gets a header in its series colour, heavy type and big numbers, square corners and 2 px rules. Loud and sporty, readable at a glance.',
    vars: '--page:#f2f2f2;--bg:#ffffff;--panel:#ffffff;--sheet:#ffffff;--sheet-head:#f4f4f4;--rail:#fafafa;--bar:#111316;--bar-ink:#ffffff;--ink:#111316;--mut:#5f6368;--rule:#d9d9d9;--frame:#bdbdbd;--cell:#ffffff;--cell-ev:#ffffff;--cell-rule:#e3e3e3;--row:#f6f6f6;--code:#ffffff;--acc:#d40000;--acc-ink:#b00000;--acc-soft:#fde8e8;--on-acc:#fff;--today:#d40000;--ok:#0a8a3a;--out:#d40000;--num:#d40000;--hi:#fff1c2;--sum-bg:#ffffff;--fab:#111316;--scrim:rgba(17,19,22,.4);--shadow:0 6px 22px rgba(0,0,0,.18);--trk:rgba(17,19,22,.07);--wx-sun:#e07000;--wx-cloud:#5f6368;--r:0px;--gap:4px;--mono:ui-monospace,"Cascadia Mono",Consolas,monospace;--head-font:"Segoe UI",system-ui,sans-serif',
    extra: '.ses .sc,.sb,.chips b{background:var(--c);padding:1px 5px;color:#fff}.chips b{border-color:var(--c)}.cell.ev .hd{margin:-5px -6px 4px;padding:4px 6px;background:#111316;color:#fff}.cell{border-width:2px}.brand{font-weight:900;letter-spacing:.12em}.fab{color:#fff}.seg{border-color:#444}.seg button{border-color:#444}.bar .hb,.bar .mn button{border-color:#444}.lw header{background:#111316;color:#fff}.lw header p{color:#c9c9c9}.tm b{font-size:18px}.chead{border-left-width:6px}.sum code{font-size:22px}.ses{border-left-width:4px}.prog li{border-left-width:5px}',
  },
  {
    id: 'd',
    name: 'D. Overcast',
    idea: 'Soft grey, low glare: a mid-light grey page with slightly lighter cards, muted series colours, teal and amber accents and gentle shadows. Light without the white: easy on the eyes beside the dark look, and calm for a long read.',
    vars: '--page:#d5dade;--bg:#dfe3e7;--panel:#eceff2;--sheet:#eef1f4;--sheet-head:#e4e8ec;--rail:#e6e9ed;--bar:#e6e9ed;--bar-ink:#2a3138;--ink:#2a3138;--mut:#66707a;--rule:#c5ccd3;--frame:#b9c1c9;--cell:#e9ecef;--cell-ev:#f1f3f5;--cell-rule:#d0d6dc;--row:#e4e8ec;--code:#3a434c;--acc:#127e86;--acc-ink:#0f6a71;--acc-soft:rgba(18,126,134,.12);--on-acc:#fff;--today:#c27a00;--ok:#2d7d46;--out:#a23b62;--num:#a86400;--hi:rgba(194,122,0,.14);--sum-bg:#f1f3f5;--fab:#eef1f4;--scrim:rgba(60,70,80,.3);--shadow:0 4px 16px rgba(40,50,60,.14);--trk:rgba(42,49,56,.10);--wx-sun:#b06e00;--wx-cloud:#6b7680;--r:6px;--gap:5px;--mono:ui-monospace,"Cascadia Mono",Consolas,monospace;--head-font:"Segoe UI",system-ui,sans-serif',
    extra: '.ses{border-left-color:color-mix(in srgb,var(--c) 70%,#888)}.si{border-left-color:color-mix(in srgb,var(--c) 70%,#888)}.car{filter:saturate(.8)}.cell,.lw,.pday,.exc,.calc{box-shadow:inset 0 1px 0 rgba(255,255,255,.6)}',
  },
];

function page(o) {
  const p = pages();
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rawe Ceek light option ${o.name}</title>
<style>
:root{${o.vars}}
${BASE}
${o.extra}
${art}
</style>
</head>
<body>
<div class="doc">
<p class="lead"><a href="index.html">All four options and the questions</a></p>
<h1>${o.name}</h1>
<p class="lead">${o.idea}</p>
<p class="lead">The same app as the dark first look (direction A, Pit wall, with Night glass): the same cars, flags and track outlines, the same layout, only the light treatment differs. The data is the demo's November 2026; the weather is a sample.</p>
<h2>PC-sized window: the month</h2>
<div class="frames"><div class="fw"><div class="zoom-pc">${p.pc0}</div></div></div>
<h2>PC-sized window: a race day opened in the side sheet</h2>
<div class="frames"><div class="fw"><div class="zoom-pc">${p.pc1}</div></div></div>
<h2>PC-sized window: the list with the champion window</h2>
<div class="frames"><div class="fw"><div class="zoom-pc">${p.pc2}</div></div></div>
<h2>Phone</h2>
<div class="frames">
<div class="fw"><span>Month and the day</span><div class="zoom-ph">${p.ph1}</div></div>
<div class="fw"><span>Day sheet</span><div class="zoom-ph">${p.ph2}</div></div>
<div class="fw"><span>Champion window</span><div class="zoom-ph">${p.ph3}</div></div>
<div class="fw"><span>List</span><div class="zoom-ph">${p.ph4}</div></div>
</div>
</div>
</body>
</html>
`;
}

const QUESTIONS = [
  { id: 'q1', text: 'Which light option do you want?', options: OPTIONS.map((o) => o.name).concat(['None of these: say what in the comment']) },
  { id: 'q2', text: 'How does the app pick light or dark?', options: ['A switch in the app (dark by default)', 'Follow the system setting of the device', 'Follow the system, with a switch to override it'] },
  { id: 'q3', text: 'What should change in the option you picked?', options: [] },
];

function index() {
  const cards = OPTIONS.map((o) => `<a class="card" href="${o.id}.html"><b>${o.name}</b><span>${o.idea}</span><em>Open ${o.id}.html</em></a>`).join('');
  const qs = QUESTIONS.map((q, i) => `<fieldset data-q="${q.id}"><legend>Q${i + 1}. ${q.text}</legend>
${q.options.map((opt) => `<label class="opt"><input type="radio" name="${q.id}" value="${esc(opt)}"> ${esc(opt)}</label>`).join('\n')}
<label class="cm">${q.options.length ? 'Comment (optional)' : 'Your answer'}<textarea name="${q.id}-comment" rows="3"></textarea></label>
</fieldset>`).join('\n');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rawe Ceek: four light options</title>
<style>
:root{color-scheme:light;--ink:#1b2026;--mut:#5d6670;--rule:#d5dbe1;--acc:#0a7fc2}
*{box-sizing:border-box}body{margin:0;background:#f3f5f7;color:var(--ink);font:15px/1.55 "Segoe UI",system-ui,sans-serif}
main{max-width:1060px;margin:0 auto;padding:28px 22px 60px}h1{margin:0 0 6px;font-size:26px}p.lead{color:var(--mut);margin:0 0 18px}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;margin-bottom:26px}
.card{display:flex;flex-direction:column;gap:6px;padding:14px;background:#fff;border:1px solid var(--rule);border-radius:8px;color:inherit;text-decoration:none}.card:hover{border-color:var(--acc)}.card span{font-size:13.5px;color:var(--mut)}.card em{margin-top:auto;font-style:normal;font-weight:600;color:var(--acc)}
fieldset{margin:0 0 16px;padding:12px 16px 14px;background:#fff;border:1px solid var(--rule);border-radius:8px}legend{padding:0 6px;font-weight:700}
.opt{display:block;padding:4px 0}.cm{display:flex;flex-direction:column;gap:4px;margin-top:8px;font-size:13px;color:var(--mut)}textarea{width:100%;font:inherit;padding:8px;border:1px solid var(--rule);border-radius:6px}
.actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:8px}button{padding:9px 16px;font:inherit;font-weight:600;background:var(--acc);color:#fff;border:0;border-radius:6px;cursor:pointer}button.alt{background:#fff;color:var(--acc);border:1px solid var(--acc)}
#out{white-space:pre-wrap;margin-top:12px;padding:12px;background:#fff;border:1px dashed var(--rule);border-radius:6px;font:13px ui-monospace,Consolas,monospace;display:none}
</style>
</head>
<body>
<main>
<h1>Rawe Ceek: four light options</h1>
<p class="lead">Your answer on RW.DESIGN Q12 was "Dark first, a light option later". Here are four genuinely different light looks for the made app: the month with the day sheet, the list with the champion window, and the phone, each with the same cars, flags and track outlines. Open each, then answer below. Nothing in the app changes until you pick.</p>
<div class="cards">${cards}</div>
<form id="f">
${qs}
<fieldset><legend>Additional comments</legend><label class="cm">Anything else (optional)<textarea name="additional" rows="4"></textarea></label></fieldset>
<div class="actions"><button type="button" id="copy">Copy my answers</button><button type="button" class="alt" id="save">Save my answers</button></div>
<div id="out"></div>
</form>
</main>
<script>
const QS = ${JSON.stringify(QUESTIONS.map((q, i) => ({ id: q.id, n: i + 1, text: q.text })))};
function answers() {
  const f = document.getElementById('f');
  const lines = ['Rawe Ceek light options (RW.THEME.LIGHT.DESIGN), answers of ' + new Date().toISOString().slice(0, 10), ''];
  for (const q of QS) {
    const picked = f.querySelector('input[name="' + q.id + '"]:checked');
    const comment = f.querySelector('textarea[name="' + q.id + '-comment"]').value.trim();
    lines.push('Q' + q.n + '. ' + q.text);
    if (f.querySelector('input[name="' + q.id + '"]')) lines.push('Answer: ' + (picked ? picked.value : '(none picked)'));
    lines.push('Comment on Q' + q.n + ': ' + (comment || '(none)'), '');
  }
  lines.push('Additional comments', 'Text: ' + (f.querySelector('textarea[name="additional"]').value.trim() || '(none)'));
  return lines.join('\\n');
}
function show(t) { const o = document.getElementById('out'); o.style.display = 'block'; o.textContent = t; }
document.getElementById('copy').addEventListener('click', async () => {
  const t = answers();
  try { await navigator.clipboard.writeText(t); show('Copied:\\n\\n' + t); } catch { show('Copy this:\\n\\n' + t); }
});
document.getElementById('save').addEventListener('click', () => {
  const t = answers();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([t], { type: 'text/plain' }));
  a.download = 'rawe-ceek-light-answers.txt';
  a.click();
  show('Saved:\\n\\n' + t);
});
</script>
</body>
</html>
`;
}

for (const o of OPTIONS) fs.writeFileSync(path.join(OUT, `${o.id}.html`), page(o));
fs.writeFileSync(path.join(OUT, 'index.html'), index());
console.log(`wrote ${OPTIONS.map((o) => `${o.id}.html`).join(', ')} and index.html in ${path.relative(ROOT, OUT)}`);
