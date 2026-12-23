// RW.FONT.F1-LIKE.CHOICES: reads each candidate's licence, subsets, weights and axes from the Fontsource API
// (https://api.fontsource.org, the Google Fonts catalogue mirrored with each family's own licence) and writes meta.json
// into the folder given as the first argument (the downloads folder, never this one).
// usage: node meta.mjs <out folder>
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2];
if (!out) { console.error('usage: node meta.mjs <out folder>'); process.exit(2); }
mkdirSync(out, { recursive: true });

const IDS = [
  'titillium-web', 'exo-2', 'saira', 'chakra-petch', 'oxanium', 'rajdhani', 'russo-one', 'michroma',
  'archivo', 'barlow', 'bai-jamjuree', 'anybody', 'orbitron', 'syncopate', 'kanit', 'zen-dots',
  'unbounded', 'sofia-sans', 'tomorrow', 'play', 'jura', 'audiowide', 'goldman', 'big-shoulders-display',
  'lexend', 'space-grotesk', 'sarpanch', 'share-tech', 'quantico', 'electrolize',
];

const meta = {};
for (const id of IDS) {
  const r = await fetch(`https://api.fontsource.org/v1/fonts/${id}`);
  if (!r.ok) { meta[id] = { error: r.status }; console.log(id, 'HTTP', r.status); continue; }
  const j = await r.json();
  let axes = null;
  if (j.variable) {
    const v = await fetch(`https://api.fontsource.org/v1/variable/${id}`);
    if (v.ok) { const vj = await v.json(); axes = vj.axes ?? null; }
  }
  meta[id] = {
    family: j.family, license: j.license, category: j.category, subsets: j.subsets, weights: j.weights,
    styles: j.styles, variable: j.variable, axes, version: j.version, npmVersion: j.npmVersion, source: j.source,
    lastModified: j.lastModified, unicodeRange: j.unicodeRange,
  };
  console.log(id, j.family, j.license, j.weights.join(','), j.variable ? 'variable ' + JSON.stringify(axes) : 'static');
}
writeFileSync(join(out, 'meta.json'), JSON.stringify(meta, null, 1));
