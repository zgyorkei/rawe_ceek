// RW.FONT.F1-LIKE.CHOICES: writes the research page docs/research/RW.FONT.F1-LIKE.html (self-contained, the specimen picture inlined)
// and its Markdown copy docs/research/RW.FONT.F1-LIKE.md (the picture next to it as RW.FONT.F1-LIKE-specimen.jpg), from the measured
// numbers in measure.json and the findings of build/NOTES.md. No font file is read here.
//
//   node research.mjs <the repository root> <specimen.jpg>
import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { esc } from './lib.mjs';

const [root, specimen] = process.argv.slice(2);
if (!root || !specimen) { console.error('usage: node research.mjs <repo root> <specimen.jpg>'); process.exit(2); }
const here = dirname(fileURLToPath(import.meta.url));
const M = JSON.parse(readFileSync(join(here, 'measure.json'), 'utf8'));
const outDir = join(root, 'docs/research');
mkdirSync(outDir, { recursive: true });
copyFileSync(specimen, join(outDir, 'RW.FONT.F1-LIKE-specimen.jpg'));
const specB64 = readFileSync(specimen).toString('base64');

// ---------- the candidates table, from the measurements ----------
const ORDER = ['titillium-web', 'saira', 'jost', 'archivo', 'exo-2', 'oxanium', 'chakra-petch', 'barlow', 'sofia-sans', 'play', 'russo-one', 'michroma', 'rajdhani', 'bai-jamjuree', 'kanit', 'anybody', 'unbounded', 'syncopate', 'goldman', 'audiowide', 'sarpanch', 'tomorrow', 'jura', 'space-grotesk', 'lexend', 'big-shoulders-display', 'orbitron', 'zen-dots', 'share-tech', 'quantico', 'electrolize'];
const VERDICT = {
  'titillium-web': ['A', 'The open font F1 itself names beside its licensed one (formula1.com serves it). Compact, sporty, tabular digits by default, small files. Narrower than F1 Wide.'],
  'saira': ['B', 'The closest open shape: squared, geometric, a width axis up to 125 percent for F1-Wide-like headlines, a heavy 800 to 900. The width file is the heaviest of the four (about 163 KB), subset to Latin when applied.'],
  'jost': ['C', 'A Futura-style geometric (the FIA site uses Futura PT). Round and calm, very legible small, less racing attitude.'],
  'archivo': ['D', 'A grotesque with width 62 to 125: expanded cut for race and place names only, with today\'s monospace kept for the numbers. Smallest change.'],
  'exo-2': ['runner up', 'Squared and techno, tnum works. Close to Saira in mood but rounder and less wide; Saira has the width axis.'],
  'oxanium': ['runner up', 'Squared, tabular digits by default, nice small caps feel. More game-like than F1.'],
  'chakra-petch': ['no', 'Cut corners, strong racing flavour, but proportional digits (the 1 is 0.36 em against 0.63 for the 0) and no tnum: times would jitter in a column.'],
  'barlow': ['no', 'Neutral highway-sign grotesk, a good text face, little F1 attitude.'],
  'sofia-sans': ['no', 'Neutral and clean, a text face; no width axis, no squared shapes.'],
  'play': ['no', 'Tabular digits and a squared feel, but soft corners and only two weights.'],
  'russo-one': ['no', 'Wide and heavy, but one weight only and no tnum: fine for a title, wrong for a body.'],
  'michroma': ['no', 'The widest (1.35, closest to Formula1 Wide for big titles) but one weight, near-tabular digits, and far too wide for place names in a 118 px cell.'],
  'rajdhani': ['no', 'Narrow and thin, no tnum: reads as a label font, not as a heading.'],
  'bai-jamjuree': ['no', 'Rounded corners, proportional digits.'],
  'kanit': ['no', 'Wide and heavy, rounder than F1, proportional digits.'],
  'anybody': ['no', 'A width axis from 50 to 150 (it can be very wide) but letter shapes are playful; heavy files.'],
  'unbounded': ['no', 'Wide and round, very large files (about 170 KB for one weight file with the extended subset).'],
  'syncopate': ['no', 'Apache 2.0. Wide capitals, but the lowercase is small capitals: hard to read at 11 px.'],
  'goldman': ['no', 'Wide, squared, only two weights, proportional digits.'],
  'audiowide': ['no', 'Round display face, one weight.'],
  'sarpanch': ['no', 'Squared and wide, but looks like a game logo, proportional digits.'],
  'tomorrow': ['no', 'Squared techno, proportional digits, not wide.'],
  'jura': ['no', 'Thin rounded techno, not a heading face.'],
  'space-grotesk': ['no', 'Quirky grotesk, not squared.'],
  'lexend': ['no', 'Designed for reading speed, not racing; no tnum.'],
  'big-shoulders-display': ['no', 'Condensed: the opposite of the wide F1 headline.'],
  'orbitron': ['out', 'No Hungarian o-double-acute and u-double-acute (the latin-ext subset is missing).'],
  'zen-dots': ['out', 'No Hungarian o-double-acute and u-double-acute.'],
  'share-tech': ['out', 'No Hungarian o-double-acute and u-double-acute.'],
  'quantico': ['out', 'No Hungarian o-double-acute and u-double-acute.'],
  'electrolize': ['out', 'No Hungarian o-double-acute and u-double-acute.'],
};
function row(id) {
  const f = M[id]; const vs = Object.keys(f.variants); const v = f.variants['400'] || f.variants[vs[0]];
  const ws = f.weights; const lo = Math.min(...ws), hi = Math.max(...ws);
  const axes = f.axes && f.axes.wdth ? `, width ${f.axes.wdth.min} to ${f.axes.wdth.max}` : '';
  const weights = ws.length === 1 ? String(ws[0]) : f.variable ? `${lo} to ${hi}, variable${axes}` : `${lo} to ${hi}, ${ws.length} files`;
  const dw = Array.isArray(v.digitWidths) ? v.digitWidths : null;
  const spread = dw ? Math.max(...dw) - Math.min(...dw) : 0;
  const digits = v.tabularDefault ? 'tabular by default' : dw && spread <= 0.002 ? 'tabular by default' + (v.tnum ? ' (tnum too)' : '')
    : v.tnum ? 'tabular with tnum' : dw && spread / Math.max(...dw) < 0.06 ? 'nearly tabular' : 'proportional, no tnum';
  const accents = v.missingHU ? 'lacks o-double-acute and u-double-acute' : 'Hungarian, Spanish, Portuguese ok';
  const kb = Math.round((v.sizeLatin + v.sizeExt) / 1024);
  return { name: f.family, licence: f.license === 'OFL-1.1' ? 'OFL 1.1' : f.license === 'Apache-2.0' ? 'Apache 2.0' : f.license, weights, digits, wide: v.capsWideness.toFixed(2), accents, kb, verdict: VERDICT[id][0], why: VERDICT[id][1] };
}
const ROWS = ORDER.map(row);

// ---------- the content, as blocks rendered twice (HTML and Markdown) ----------
const SRC = {
  guidelines: 'https://www.formula1.com/en/toolbar/guidelines.html',
  legal: 'https://formula1.com/en/toolbar/legal-notices.html',
  fontscss: 'https://www.formula1.com/s/fonts.css',
  nicethat: 'https://itsnicethat.com/news/wieden-and-kennedy-formula-1-graphic-design-271117',
  fia: 'https://www.fia.com',
  eap: 'https://rallyislascanarias.com/es/wp-content/uploads/2025/04/FIA_EAP_Logo_Guidelines-2.pdf',
  fontsource: 'https://api.fontsource.org',
  ofl: 'https://openfontlicense.org',
};
const B = [];
const h = (t) => B.push({ k: 'h2', t });
const h3 = (t) => B.push({ k: 'h3', t });
const p = (t) => B.push({ k: 'p', t });
const ul = (items) => B.push({ k: 'ul', items });
const q = (t, cite) => B.push({ k: 'quote', t, cite });

B.push({ k: 'verdict', t: 'No. The official Formula 1 typeface (Formula1, called Formula1 Display in the brief) is copyrighted by the Formula 1 companies and "cannot be used under any circumstances without an express written license"; their guidelines add that other intellectual property "cannot be used in apps". It is not downloaded, embedded or used here. The FIA\'s own site uses Futura PT and Myriad Pro through Adobe Fonts, which are licensed to the FIA and not redistributable. Formula 1 itself names Titillium Web (SIL OFL) as the open source font it uses beside its own, and four open fonts that come close are shown as choices A to D.' });

h('1. The official Formula 1 typeface');
p('Formula 1 introduced its current visual identity in its November 2017 rebrand. The logo was "designed by a team, led by Richard Turley, at Wieden + Kennedy London", with "a trio of typefaces" named F1 Regular, F1 Torque and F1 Turbo (It\'s Nice That, 27 November 2017). The type designer is reported as Marc Rouault, a French designer; the one page that would confirm it could not be read, so treat that name as reported, not confirmed.');
p('The live site formula1.com loads its fonts from its own stylesheet, which names the families Formula1 (Regular 400, Bold 500, Black 900, Italic), Formula1Wide (500) and Formula1Digits, and, beside them, Titillium Web (300 to 700, self-hosted). So the family on the site is called "Formula1"; the name "Formula1 Display" is what fan sites that circulate the files, and the brief, call it. The stylesheet was read as text only; no font file was fetched.');
p('Owner: the Formula 1 companies (Formula One Licensing BV and Formula One World Championship Limited), by the copyright line of their guidelines page.');

h('2. What the owner\'s own rules say');
p('The Formula 1 brand guidelines page (read 2026-12-23, no last-updated date, footer "(c) 2003-2026 Formula One World Championship Limited") says:');
ul([
  'Section "Typefaces and fonts": the header typefaces and fonts "are protected by copyright which is owned by the Formula 1 companies" and "cannot be used under any circumstances without an express written license".',
  'The next sentence: "The Titillium font is a common font available for download via an open source licence" (and it must not be used to suggest an unauthorised association with the Championship or the Formula 1 companies).',
  '"Official Typeface" is in the list of "Other Intellectual Property Rights" the companies own, and: "Other Intellectual Property Rights cannot be used in apps." Word marks may be used editorially and non-commercially in app descriptions; the logos may not be used by fans.',
  'An unofficial site needs the disclaimer: "This website is unofficial and is not associated in any way with the Formula 1 companies." Licensing contact on the page: brandprotection@f1.com.',
  'The legal notices page allows the site content for "personal, non-commercial use only" and names the logos as trademarks of Formula One Licensing BV; it says nothing that licenses the fonts.',
]);
p('The guideline quotes are short fragments; read the page itself for the full wording before relying on one.');

h('3. What the FIA uses');
ul([
  'fia.com loads two Adobe Fonts kits: Futura PT and Myriad Pro (read from the page and its Typekit stylesheet; no font file fetched). Adobe Fonts serves them under the site owner\'s subscription; they are not offered for re-hosting in another app.',
  'The FIA logo guidelines (an EAP edition, reached through a search snippet; the PDF itself could not be opened) are reported to name Futura Std as the FIA primary font. The FIA Rallycross brand guidelines (March 2025) embed fonts of the HeroNew family. The FIA Brand Identity Guidelines page could not be read (403).',
  'No FIA font is offered for reuse anywhere that was found.',
]);
p('The nearest open cousin of Futura is Jost (SIL OFL), choice C below.');

h('4. May either be used in this app?');
p('The app is a personal, non-commercial race calendar that is published (Vercel), installable (PWA) and packaged (desktop app). Publishing and installing means that the font file is sent to every visitor and stored on every device: that is distribution, not private use, so "personal, non-commercial" does not help.');
B.push({ k: 'table', head: ['Channel', 'Official Formula1 font', 'FIA fonts (Futura PT, Myriad Pro)'], rows: [
  ['Web site on Vercel (self-hosted @font-face)', 'No: copyright, no public licence, "cannot be used in apps"', 'No: Adobe Fonts licence is for the FIA\'s own site'],
  ['PWA (cached by the service worker)', 'No: the same, the file would be copied to every device', 'No'],
  ['Desktop app (files inside the installer)', 'No: the same', 'No'],
  ['Loading the font from formula1.com or fia.com', 'No: hot-linking is not a licence, and the owner can block it or change the file', 'No'],
  ['A fan-site download of "Formula1 Display"', 'No: not an official source, the copy is unlicensed; using it would infringe', 'Not applicable'],
] });
p('The only lawful route to the official face is a written licence from the Formula 1 companies (their guidelines point to brandprotection@f1.com). Nothing in what was read suggests that one is given to a fan app, and the guidelines say the opposite for apps. Titillium Web, by contrast, is under the SIL Open Font License 1.1: it may be embedded and redistributed in an app, a web site, a PWA and a desktop app, provided the copyright notice and the licence text travel with the files and the font is not sold on its own. Using it grants no right to any Formula 1 mark, so the app should carry an "unofficial" notice.');

h('5. Look-alikes under a licence that allows embedding');
p('31 open fonts were downloaded (Fontsource copies of the Google Fonts catalogue, each with its own licence file), and measured from the real files: weights, width axis, digit widths (tabular or proportional, tnum feature), the width of the capitals over their height (wider is more like Formula1 Wide), and the characters the calendar needs (Hungarian o-double-acute and u-double-acute, Spanish and Portuguese accents, for example São Paulo and México City, the euro sign). Nineteen of them (Saira in two widths) were set side by side in the specimen below, in the F1 manner: wide, squared, heavy headings, upper-case place names, tabular times.');
B.push({ k: 'img', alt: 'Specimen: twenty open fonts set the same way: a race name, place names with accents, times and digits', file: 'RW.FONT.F1-LIKE-specimen.jpg' });
p('All are SIL OFL 1.1 except Syncopate (Apache 2.0); all allow self-hosting and embedding. Five fonts lack the Hungarian o-double-acute and u-double-acute and are out for a calendar that has the Hungarian race. "Wide" is the capitals\' width over their cap height (about 0.85 is a normal sans, above 1.0 is extended). The shape judgement is by eye from the specimen.');
B.push({ k: 'cands', rows: ROWS });

h('6. The four choices shown in the app');
ul([
  'A. Titillium Web everywhere: the font Formula 1 names as its open one; compact, tabular digits by default, about 73 KB for four weights.',
  'B. Saira, semi-expanded: the closest squared, wide shape; one family for everything, expanded 125 percent for race and place names, tnum for the numbers; about 163 KB for the width file (less once subset to Latin).',
  'C. Jost: a Futura-style geometric, the FIA\'s direction; calmer and rounder, very legible small; about 43 KB.',
  'D. Archivo, expanded headlines with today\'s monospace for labels, times and tables: the smallest change.',
]);
p('Recommendation: B, Saira. It is the only one of those tested with both the squared shapes and a real width axis, so the race and place names get the wide Formula1 Wide feel while the small text stays compact; A is the safe second (it is what Formula 1 itself pairs with its own font, and it is the lightest), and D if the pit-wall monospace timing look should stay. The decision is the user\'s: the four pages are in docs/proposals/rw-font (index.html puts them side by side), and the apply item RW.FONT.F1-LIKE.APPLY waits for the pick.');
p('For the apply item: self-host the chosen font files in the app (subset to Latin and Latin Extended), add font-display: swap, add the OFL text and copyright of the family to the about page or a licences file, and keep the "unofficial" notice.');

h('7. What is not verified');
ul([
  'The type designer\'s name (Marc Rouault) rests on a search summary; the page that would confirm it returned 403.',
  'The FIA brand and EAP logo guidelines were not opened (403 and 429); the FIA font statements rest on the live site\'s own code and on snippets.',
  'The Formula 1 guideline quotes are fragments taken from a fetch that limits each quote; the page has no date, so it can change.',
  'Fan-site pages that offer "Formula1 Display" (visor.ph, imjustcreative.com) returned 403 and were not read; none was used.',
  'The look judgements are from one specimen sheet and the four built pages, not from a user test on real phones.',
]);

h('8. Sources');
ul([
  `Formula 1 brand guidelines (typefaces and fonts, other intellectual property, apps, the unofficial disclaimer): ${SRC.guidelines}`,
  `Formula 1 legal notices: ${SRC.legal}`,
  `formula1.com font stylesheet (family names, read as text): ${SRC.fontscss}`,
  `It's Nice That, "Wieden + Kennedy ... Formula 1" (designers, the typefaces F1 Regular, Torque and Turbo): ${SRC.nicethat}`,
  `FIA site (Adobe Fonts kits futura-pt and myriad-pro, read from its HTML and Typekit stylesheet): ${SRC.fia}`,
  `FIA EAP logo guidelines (Futura Std, by search snippet only): ${SRC.eap}`,
  `Fontsource API, the font catalogue with each family's licence, weights and axes: ${SRC.fontsource}`,
  `SIL Open Font License 1.1 and its FAQ: ${SRC.ofl}`,
  'The measurements: docs/proposals/rw-font/build/measure.json, made by build/measure.mjs from the downloaded files; the notes of the work: build/NOTES.md.',
]);

// ---------- Markdown ----------
const mdTable = (head, rows) => ['| ' + head.join(' | ') + ' |', '| ' + head.map(() => '---').join(' | ') + ' |', ...rows.map((r) => '| ' + r.map((c) => String(c).replace(/\|/g, '/')).join(' | ') + ' |')].join('\n');
const CH = ['Font', 'Licence', 'Weights', 'Digits', 'Wide', 'Accents', 'KB', 'Verdict'];
const rowsOf = (rs) => rs.map((r) => [r.name, r.licence, r.weights, r.digits, r.wide, r.accents, r.kb, `${r.verdict}: ${r.why}`]);
const md = ['# RW.FONT.F1-LIKE: can the official F1 / FIA font be used, and what comes close', '',
  'Research for the work item RW.FONT.F1-LIKE.CHOICES, 2026-12-23. The same content as RW.FONT.F1-LIKE.html (which is self-contained).', ''];
for (const b of B) {
  if (b.k === 'verdict') md.push('> **Answer.** ' + b.t, '');
  else if (b.k === 'h2') md.push('## ' + b.t, '');
  else if (b.k === 'h3') md.push('### ' + b.t, '');
  else if (b.k === 'p') md.push(b.t, '');
  else if (b.k === 'ul') md.push(...b.items.map((i) => '- ' + i), '');
  else if (b.k === 'table') md.push(mdTable(b.head, b.rows), '');
  else if (b.k === 'img') md.push(`![${b.alt}](${b.file})`, '');
  else if (b.k === 'cands') md.push(mdTable(CH, rowsOf(b.rows)), '', 'Columns: Wide is the capitals\' width over their cap height; KB is one weight, Latin plus Latin Extended, woff2; Verdict A to D are the four shown choices.', '');
}
writeFileSync(join(outDir, 'RW.FONT.F1-LIKE.md'), md.join('\n'));

// ---------- HTML ----------
const linkify = (t) => esc(t).replace(/(https?:\/\/[^\s<)]+)/g, '<a href="$1">$1</a>');
const html = [];
for (const b of B) {
  if (b.k === 'verdict') html.push(`<div class="verdict"><b>Answer</b><p>${esc(b.t)}</p></div>`);
  else if (b.k === 'h2') html.push(`<h2>${esc(b.t)}</h2>`);
  else if (b.k === 'h3') html.push(`<h3>${esc(b.t)}</h3>`);
  else if (b.k === 'p') html.push(`<p>${esc(b.t)}</p>`);
  else if (b.k === 'ul') html.push('<ul>' + b.items.map((i) => `<li>${linkify(i)}</li>`).join('') + '</ul>');
  else if (b.k === 'table') html.push(`<div class="tw"><table><thead><tr>${b.head.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${b.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
  else if (b.k === 'img') html.push(`<figure><img alt="${esc(b.alt)}" src="data:image/jpeg;base64,${specB64}"><figcaption>${esc(b.alt)}. Set on the dark look of the app.</figcaption></figure>`);
  else if (b.k === 'cands') html.push(`<div class="tw"><table class="cand"><thead><tr>${CH.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${b.rows.map((r) => `<tr class="v-${/^[ABCD]$/.test(r.verdict) ? 'pick' : r.verdict === 'out' ? 'out' : 'no'}"><td><b>${esc(r.name)}</b></td><td>${esc(r.licence)}</td><td>${esc(r.weights)}</td><td>${esc(r.digits)}</td><td>${esc(r.wide)}</td><td>${esc(r.accents)}</td><td>${r.kb}</td><td><b>${esc(r.verdict)}</b>: ${esc(r.why)}</td></tr>`).join('')}</tbody></table></div><p class="note">Wide is the capitals' width over their cap height; KB is one weight file, Latin plus Latin Extended, woff2. Rows in the colour of a pick are the four shown choices A to D.</p>`);
}
const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>RW.FONT.F1-LIKE: can the official F1 / FIA font be used, and what comes close</title>
<style>
:root { color-scheme: dark; --ink: #e6eaee; --mut: #8a98a8; --paper: #0b0e13; --card: #10151c; --line: #243040; --accent: #38d6ea; }
html { background: var(--paper); }
body { margin: 0; color: var(--ink); font: 15px/1.6 "Segoe UI", system-ui, sans-serif; }
.wrap { max-width: 1180px; margin: 0 auto; padding: 28px 26px 90px; }
h1 { margin: 0 0 4px; font-size: 28px; line-height: 1.2; }
.sub { margin: 0 0 18px; color: var(--mut); font: 600 12px ui-monospace, Consolas, monospace; letter-spacing: .1em; text-transform: uppercase; }
h2 { margin: 34px 0 8px; padding-top: 10px; border-top: 1px solid var(--line); font-size: 19px; color: var(--accent); }
h3 { margin: 18px 0 6px; font-size: 15px; }
p, li { max-width: 920px; }
li { margin: 0 0 5px; }
a { color: var(--accent); overflow-wrap: anywhere; }
.verdict { margin: 0 0 8px; padding: 14px 18px; background: #1a1418; border: 1px solid #7a2a34; border-left: 5px solid #e10600; border-radius: 4px; }
.verdict b { display: block; margin-bottom: 2px; font: 700 12px ui-monospace, Consolas, monospace; letter-spacing: .14em; text-transform: uppercase; color: #ff6a63; }
.verdict p { margin: 0; max-width: none; }
.tw { overflow-x: auto; margin: 10px 0; border: 1px solid var(--line); border-radius: 4px; }
table { width: 100%; border-collapse: collapse; font-size: 13.5px; }
th, td { padding: 7px 10px; text-align: left; vertical-align: top; border-bottom: 1px solid var(--line); }
thead th { position: sticky; top: 0; background: var(--card); font: 600 11px ui-monospace, Consolas, monospace; letter-spacing: .1em; text-transform: uppercase; color: var(--mut); white-space: nowrap; }
table.cand td:nth-child(3), table.cand td:nth-child(4), table.cand td:nth-child(6) { min-width: 120px; }
table.cand td:last-child { min-width: 300px; }
tr.v-pick td { background: #0f2a30; }
tr.v-out td { color: var(--mut); }
figure { margin: 14px 0; }
figure img { display: block; max-width: 100%; height: auto; border: 1px solid var(--line); border-radius: 4px; }
figcaption, .note { color: var(--mut); font-size: 12.5px; margin-top: 6px; }
</style></head><body><div class="wrap">
<h1>Can the official F1 / FIA font be used, and what comes close?</h1>
<p class="sub">RW.FONT.F1-LIKE.CHOICES · research · 2026-12-23 · the four font pages: docs/proposals/rw-font/index.html</p>
${html.join('\n')}
</div></body></html>`;
writeFileSync(join(outDir, 'RW.FONT.F1-LIKE.html'), page);
console.log(JSON.stringify({ rows: ROWS.length, mdKB: Math.round(md.join('\n').length / 1024), htmlKB: Math.round(page.length / 1024) }));
