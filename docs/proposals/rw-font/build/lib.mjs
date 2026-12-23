// RW.FONT.F1-LIKE.CHOICES: shared helpers of the build: the @font-face rules with the woff2 files embedded as base64
// (latin and latin-ext, each under its own unicode-range, so the browser only decodes what the text needs), read from the
// downloads folder that download.mjs filled. Nothing here reaches the network.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export const RANGES = {
  latin: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
  'latin-ext': 'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF',
};

/**
 * @param {string} dl the downloads folder
 * @param {string} id the Fontsource id (the file prefix)
 * @param {string} css the family name to use in CSS
 * @param {{ weights?: number[], vf?: 'wght'|'wdth', range?: string, stretch?: string }} spec
 *   weights: the static files to embed; vf: embed the variable file with only the weight axis, or with weight and width;
 *   range: the font-weight range of a variable file ("100 900"); stretch: its font-stretch range ("50% 125%")
 */
export function faces(dl, id, css, spec) {
  const out = [];
  const subsets = ['latin', 'latin-ext'];
  const emit = (file, weight, stretch) => {
    const p = join(dl, 'files', file);
    if (!existsSync(p)) return;
    const sub = file.endsWith('latin-ext.woff2') ? 'latin-ext' : 'latin';
    const b64 = readFileSync(p).toString('base64');
    out.push(`@font-face{font-family:"${css}";font-style:normal;font-weight:${weight};${stretch ? `font-stretch:${stretch};` : ''}font-display:block;src:url(data:font/woff2;base64,${b64}) format("woff2");unicode-range:${RANGES[sub]}}`);
  };
  if (spec.vf) for (const s of subsets) emit(`${id}.vf-${spec.vf}.${s}.woff2`, spec.range ?? '100 900', spec.stretch);
  else for (const w of spec.weights ?? [400, 700]) for (const s of subsets) emit(`${id}.${w}.${s}.woff2`, w);
  return out.join('\n');
}

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
