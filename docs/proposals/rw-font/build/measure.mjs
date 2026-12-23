// RW.FONT.F1-LIKE.CHOICES: measures each downloaded candidate (latin + latin-ext woff2 together): which of the accents the
// races need it has (Hungarian, Spanish, Portuguese, plus the common European ones), whether its digits are tabular by
// default or through the tnum feature, its caps width and its variation axes. Reads fontkit (installed in a scratch folder,
// never in the repository): node measure.mjs <downloads folder> <folder that holds node_modules/fontkit> <out json>
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const [dir, tools, outFile] = process.argv.slice(2);
if (!dir || !tools || !outFile) { console.error('usage: node measure.mjs <downloads> <tools folder> <out json>'); process.exit(2); }
const require = createRequire(join(tools, 'x.js'));
const fontkit = require('fontkit');
const meta = JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8'));
const files = readdirSync(join(dir, 'files'));

const HU = 'áéíóöőúüűÁÉÍÓÖŐÚÜŰ';
const ES = 'ñÑ¿¡áéíóúüÁÉÍÓÚÜ';
const PT = 'ãõÃÕçÇâêôÂÊÔàÀáéíóúÁÉÍÓÚ';
const EXTRA = 'ß€°·–—’“”…×';
const DIG = '0123456789';
const TIMES = ':.+-/';

const open = (f) => fontkit.create(readFileSync(join(dir, 'files', f)));
const has = (font, str) => [...str].filter((c) => !font.hasGlyphForCodePoint(c.codePointAt(0)));
const adv = (font, ch) => font.glyphForCodePoint(ch.codePointAt(0)).advanceWidth;

const out = {};
for (const id of Object.keys(meta)) {
  const m = meta[id];
  if (!m || m.error) continue;
  const mine = files.filter((f) => f.startsWith(id + '.'));
  // group by variant key: "700", "vf-wght", "vf-wdth"
  const keys = [...new Set(mine.map((f) => f.slice(id.length + 1).replace(/\.(latin|latin-ext)\.woff2$/, '')))];
  const res = { family: m.family, license: m.license, weights: m.weights, variable: m.variable, axes: m.axes, subsets: m.subsets, variants: {} };
  for (const key of keys) {
    const lat = mine.find((f) => f === `${id}.${key}.latin.woff2`);
    const ext = mine.find((f) => f === `${id}.${key}.latin-ext.woff2`);
    if (!lat) continue;
    const a = open(lat);
    const b = ext ? open(ext) : null;
    const covers = (ch) => a.hasGlyphForCodePoint(ch.codePointAt(0)) || (b && b.hasGlyphForCodePoint(ch.codePointAt(0)));
    const missing = (str) => [...str].filter((c) => !covers(c));
    const font = a;
    const upm = font.unitsPerEm;
    const widths = [...DIG].map((d) => adv(font, d));
    const tabularDefault = new Set(widths).size === 1;
    const feats = font.availableFeatures || [];
    const caps = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((c) => adv(font, c));
    const capsAvg = caps.reduce((s, x) => s + x, 0) / caps.length / upm;
    const capH = font.capHeight / upm;
    const xH = font.xHeight / upm;
    const o = adv(font, 'O') / upm;
    const word = 'MEXICO CITY';
    const wordW = [...word].reduce((s, c) => s + adv(font, c), 0) / upm;
    res.variants[key] = {
      upm,
      missingHU: missing(HU).join(''), missingES: missing(ES).join(''), missingPT: missing(PT).join(''), missingExtra: missing(EXTRA).join(''),
      digitWidths: [...new Set(widths)].length === 1 ? widths[0] / upm : widths.map((w) => +(w / upm).toFixed(3)),
      tabularDefault, tnum: feats.includes('tnum'), lnum: feats.includes('lnum'), zero: feats.includes('zero'), smcp: feats.includes('smcp'), c2sc: feats.includes('c2sc'),
      capHeight: +capH.toFixed(3), xHeight: +xH.toFixed(3), capsAvgAdvance: +capsAvg.toFixed(3), widthOfO: +o.toFixed(3),
      capsWideness: +(capsAvg / capH).toFixed(3), mexicoCityEm: +wordW.toFixed(2),
      axes: font.variationAxes && Object.keys(font.variationAxes).length ? font.variationAxes : null,
      glyphs: font.numGlyphs + (b ? b.numGlyphs : 0),
      sizeLatin: readFileSync(join(dir, 'files', lat)).length, sizeExt: ext ? readFileSync(join(dir, 'files', ext)).length : 0,
      names: { full: font.fullName, version: font.version, copyright: font.copyright, license: font.getName ? font.getName('licenseDescription') : undefined },
    };
  }
  out[id] = res;
  const v = res.variants[keys.includes('700') ? '700' : keys.includes('400') ? '400' : keys[0]];
  console.log(id.padEnd(22), 'HU-miss:' + (v.missingHU || '-').padEnd(6), 'ES-miss:' + (v.missingES || '-').padEnd(4), 'PT-miss:' + (v.missingPT || '-').padEnd(4), 'tab:' + (v.tabularDefault ? 'Y' : 'n'), 'tnum:' + (v.tnum ? 'Y' : 'n'), 'capsW/H:' + v.capsWideness, 'MEXICO CITY em:' + v.mexicoCityEm);
}
writeFileSync(outFile, JSON.stringify(out, null, 1));
