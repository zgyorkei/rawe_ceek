// RW.FONT.F1-LIKE.CHOICES: one specimen sheet of the look-alike candidates (the fonts embedded from the downloads folder), to judge the
// shapes by eye before the four choices are picked: a headline in the race-name style (bold, upper case), a place line with the accents
// the calendar needs, and the times and a results line in the font's digits. Nothing here is the official Formula 1 typeface.
// usage: node specimen.mjs <downloads folder> <out html>
import { writeFileSync } from 'node:fs';
import { faces, esc } from './lib.mjs';

const [dl, out] = process.argv.slice(2);
if (!dl || !out) { console.error('usage: node specimen.mjs <downloads folder> <out html>'); process.exit(2); }

// [css family, label, face spec, css for the sample, note]
const WD = { vf: 'wdth', range: '100 900', stretch: '50% 125%' };
const ROWS = [
  ['Titillium Web', 'Titillium Web', { weights: [400, 700, 900] }, '', 'the open font F1 names itself'],
  ['Saira', 'Saira (normal width)', WD, '', ''],
  ['Saira', 'Saira (semi-expanded, 125%)', WD, 'font-stretch:125%', ''],
  ['Chakra Petch', 'Chakra Petch', { weights: [400, 700] }, '', ''],
  ['Oxanium', 'Oxanium', { vf: 'wght', range: '200 800' }, '', ''],
  ['Exo 2', 'Exo 2', { vf: 'wght' }, '', ''],
  ['Rajdhani', 'Rajdhani', { weights: [400, 700] }, '', ''],
  ['Russo One', 'Russo One', { weights: [400] }, '', ''],
  ['Michroma', 'Michroma', { weights: [400] }, '', ''],
  ['Archivo', 'Archivo (expanded, 125%)', { vf: 'wdth', range: '100 900', stretch: '62% 125%' }, 'font-stretch:125%', ''],
  ['Barlow', 'Barlow', { weights: [400, 700] }, '', ''],
  ['Jost', 'Jost (Futura-like)', { vf: 'wght' }, '', ''],
  ['Sofia Sans', 'Sofia Sans', { vf: 'wght', range: '1 1000' }, '', ''],
  ['Play', 'Play', { weights: [400, 700] }, '', ''],
  ['Kanit', 'Kanit', { weights: [400, 700] }, '', ''],
  ['Bai Jamjuree', 'Bai Jamjuree', { weights: [400, 700] }, '', ''],
  ['Unbounded', 'Unbounded', { vf: 'wght', range: '200 900' }, '', ''],
  ['Tomorrow', 'Tomorrow', { weights: [400, 700] }, '', ''],
  ['Anybody', 'Anybody (expanded)', { vf: 'wdth', range: '100 900', stretch: '50% 150%' }, 'font-stretch:130%', ''],
  ['Syncopate', 'Syncopate', { weights: [400, 700] }, '', ''],
];
const IDS = { 'Titillium Web': 'titillium-web', Saira: 'saira', 'Chakra Petch': 'chakra-petch', Oxanium: 'oxanium', 'Exo 2': 'exo-2', Rajdhani: 'rajdhani', 'Russo One': 'russo-one', Michroma: 'michroma', Archivo: 'archivo', Barlow: 'barlow', Jost: 'jost', 'Sofia Sans': 'sofia-sans', Play: 'play', Kanit: 'kanit', 'Bai Jamjuree': 'bai-jamjuree', Unbounded: 'unbounded', Tomorrow: 'tomorrow', Anybody: 'anybody', Syncopate: 'syncopate' };

const css = [...new Map(ROWS.map((r) => [r[0] + JSON.stringify(r[2]), r])).values()].map((r) => faces(dl, IDS[r[0]], r[0], r[2])).join('\n');
const rows = ROWS.map(([fam, label, , extra]) => `<section>
  <h3>${esc(label)}</h3>
  <div class="s" style="font-family:'${fam}',sans-serif;${extra}">
    <p class="rn">QATAR GRAND PRIX &nbsp; Las Vegas &nbsp; WEC 6 HOURS OF MONZA</p>
    <p class="pl">São Paulo · Mogyoród · México · Zandvoort · Spa-Francorchamps · ŐŰ őű</p>
    <p class="num">14:30 &nbsp;16:30 track &nbsp;1:32.899 &nbsp;6:01:33.199 &nbsp;0123456789 &nbsp;111 000</p>
  </div>
</section>`).join('\n');

writeFileSync(out, `<!doctype html><meta charset="utf-8"><title>specimen</title><style>
${css}
body{margin:0;padding:18px 22px;background:#0b0f14;color:#e6eaee;font:13px system-ui,sans-serif;columns:2;column-gap:40px;width:1700px}
section{break-inside:avoid;margin:0 0 14px;padding:0 0 10px;border-bottom:1px solid #243040}
h3{margin:0 0 4px;font:600 11px ui-monospace,Consolas,monospace;color:#38d6ea;letter-spacing:.08em;text-transform:uppercase}
.s p{margin:2px 0}
.rn{font-weight:700;font-size:21px;letter-spacing:.03em;color:#fff}
.pl{font-weight:600;font-size:14px}
.num{font-size:14px;font-variant-numeric:tabular-nums;color:#c4ccd5}
</style>${rows}`);
console.log('ok', rows.length);
