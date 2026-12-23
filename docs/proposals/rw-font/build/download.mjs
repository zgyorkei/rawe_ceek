// RW.FONT.F1-LIKE.CHOICES: downloads the woff2 subsets (latin and latin-ext) of each candidate family from Fontsource
// (jsDelivr's mirror of the Google Fonts files; every family here is under the SIL OFL 1.1 or the Apache 2.0, see meta.json)
// into the downloads folder given as the first argument (a folder of its own, empty at the start; the files are treated as
// untrusted data and only ever read as bytes by the build). Needs meta.json there (node meta.mjs <folder> first).
// usage: node download.mjs <downloads folder> [id id ...]   (no ids: every family in meta.json)
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) { console.error('usage: node download.mjs <downloads folder> [ids]'); process.exit(2); }
const meta = JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8'));
const ids = process.argv.length > 3 ? process.argv.slice(3) : Object.keys(meta);
const SUBSETS = ['latin', 'latin-ext'];
const WANT = [300, 400, 500, 600, 700, 800, 900];
mkdirSync(join(dir, 'files'), { recursive: true });

const get = async (url, name) => {
  const target = join(dir, 'files', name);
  if (existsSync(target)) return 'have';
  const r = await fetch(url);
  if (!r.ok) return `HTTP ${r.status}`;
  writeFileSync(target, Buffer.from(await r.arrayBuffer()));
  return 'ok';
};

for (const id of ids) {
  const m = meta[id];
  if (!m || m.error) continue;
  const jobs = [];
  if (m.variable) {
    const kinds = ['wght'];
    if (m.axes && m.axes.wdth) kinds.push('wdth');
    for (const k of kinds) for (const s of SUBSETS) jobs.push([`https://cdn.jsdelivr.net/fontsource/fonts/${id}:vf@latest/${s}-${k}-normal.woff2`, `${id}.vf-${k}.${s}.woff2`]);
  } else {
    for (const w of m.weights.filter((x) => WANT.includes(x))) for (const s of SUBSETS) jobs.push([`https://cdn.jsdelivr.net/fontsource/fonts/${id}@latest/${s}-${w}-normal.woff2`, `${id}.${w}.${s}.woff2`]);
  }
  const res = [];
  for (const [u, n] of jobs) res.push(n.replace(`${id}.`, '') + ':' + (await get(u, n)));
  console.log(id, res.join(' '));
}
