// The circuits' art for the calendar views (RW.VIEWS, RW.RESEARCH 4.11): run again with `node scripts/circuit-art.mjs`.
//
// It writes, from public sources only and with each file's licence recorded beside it:
// - src/art/circuits.json: per circuit of service/sync/circuits.mjs its coordinates (for the weather), the track
//   outline (one path, drawn in currentColor) and the approved corner with its picture's credit, or null;
// - public/corners/<key>.jpg: the corner pictures, 800 px wide, from Wikimedia Commons;
// - public/flags/<cc>.svg and public/flags/LICENSE.txt: the flags, from flag-icons (MIT), never emoji (4.5).
//
// Sources: F1DB (CC BY 4.0, outlines by Jules Roy) for the outlines and the coordinates; Commons SVGs (public domain,
// CC BY or CC BY-SA, the licence recorded per file) for Le Mans and Formula E's venues of their own, which F1DB lacks
// or draws in another layout; Commons for the pictures. The corners are the ones the
// user approved on RW.CORNERS.REVIEW (26 Nov 2026); a picture is named below only where a Commons file shows that
// corner with no race car, sponsor board or recognisable face (looked at by eye, RW.VIEWS, 11 Dec 2026). Everywhere
// else the outline stands alone (4.7, "Where Commons has no good photo, show the silhouette alone").
import fs from 'node:fs';
import path from 'node:path';
import { CIRCUITS } from '../service/sync/circuits.mjs';
import { politeGet } from '../service/sync/http.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const F1DB = 'https://raw.githubusercontent.com/f1db/f1db/main/src';
const COMMONS = 'https://commons.wikimedia.org/w/api.php';
const FLAGS = 'https://raw.githubusercontent.com/lipis/flag-icons/main';
const PICTURE_WIDTH = 800;

/**
 * A Commons outline: the SVG file, its track line (the path's id, or its place among the file's <path> elements from 0
 * where the file gives it no id), and the layout it draws, as the About page names it.
 * @typedef {{ file: string, path: string | number, layout: string }} CommonsOutline
 */
/**
 * Per circuit key: its F1DB circuit and the layout the 2026 and 2027 rounds use (read from F1DB's race.yml files on
 * 11 Dec 2026), or the Commons outline; the name where neither source gives the right one; the approved corner; the
 * chosen picture; coordinates where F1DB has none.
 * @typedef {{ f1db?: string, layout?: string, commonsOutline?: CommonsOutline, name?: string, corner: string | null, picture?: string, coords?: [number, number] }} Entry
 * @type {Record<string, Entry>}
 */
export const TABLE = {
  albert_park: { f1db: 'melbourne', layout: 'melbourne-2', corner: 'Turns 1 and 2 by the lake', picture: 'File:Albert Park & Australia Grand Prix Circuit.jpg' },
  shanghai: { f1db: 'shanghai', layout: 'shanghai-1', corner: 'Turns 1 to 3, the opening spiral' },
  suzuka: { f1db: 'suzuka', layout: 'suzuka-2', corner: '130R', picture: 'File:Suzukacircuit 130R.jpg' },
  bahrain: { f1db: 'bahrain', layout: 'bahrain-1', corner: 'The Turn 10 and 11 downhill switchback' },
  jeddah: { f1db: 'jeddah', layout: 'jeddah-1', corner: 'The seafront high-speed esses' },
  miami: { f1db: 'miami', layout: 'miami-1', corner: 'The Hard Rock Stadium section', picture: 'File:Circuito Internacional de Miami.jnp.jpg' },
  villeneuve: { f1db: 'montreal', layout: 'montreal-6', corner: 'The Wall of Champions', picture: 'File:Circuit Gilles Villeneuve Famous Wall.jpg' },
  monaco: { f1db: 'monaco', layout: 'monaco-6', corner: 'The Loews (Fairmont) hairpin', picture: "File:Tornante all'hotel Fairmont, Monaco.jpg" },
  // The label follows the photo: the Commons file is "Curvas 1-6" (Turns 1 to 6, after the start straight), not Turn 3
  // alone, and it shows no last chicane (RW.REVIEW1.NITS, 18 Dec 2026, after the Pro night check).
  catalunya: { f1db: 'catalunya', layout: 'catalunya-6', corner: 'Turns 1 to 6, the opening corners', picture: 'File:Curvas 1-6 de Circuit de Barcelona-Catalunya Montmeló (2023).jpg' },
  red_bull_ring: { f1db: 'spielberg', layout: 'spielberg-3', corner: 'Turn 3 (Remus) with the hills' },
  silverstone: { f1db: 'silverstone', layout: 'silverstone-8', corner: 'Copse', picture: 'File:Copse Corner, Silverstone - geograph.org.uk - 4586571.jpg' },
  spa: { f1db: 'spa-francorchamps', layout: 'spa-francorchamps-4', corner: 'Eau Rouge and Raidillon', picture: 'File:EauRougeInTheSnow.jpg' },
  // The user's change on the review: "use the Michael Schumacher corner (named this year)", and which turn it is (the
  // user, 11 Dec 2026): "the last corner leading into the start/finish line", Turn 14 of hungaroring-3, the 4.381 km
  // layout of 14 turns. No Commons file was found that shows Turn 14 without race cars, sponsor boards or a face (the
  // gate 3 views of September 2022 are taken by Turn 11, from their camera point and the OpenStreetMap track; the others
  // have no place given), so the outline stands alone (RW.VIEWS.HUNGARORING, 11 Dec 2026).
  hungaroring: { f1db: 'hungaroring', layout: 'hungaroring-3', corner: 'The Michael Schumacher corner, Turn 14 onto the start/finish straight' },
  zandvoort: { f1db: 'zandvoort', layout: 'zandvoort-5', corner: 'Tarzan', picture: 'File:Circuit Zandvoort - Tarzanbocht en Paddock Club.JPG' },
  monza: { f1db: 'monza', layout: 'monza-7', corner: 'Parabolica, now Curva Alboreto' },
  imola: { f1db: 'imola', layout: 'imola-3', corner: 'Acque Minerali or Tamburello' },
  madring: { f1db: 'madring', layout: 'madring-1', corner: 'La Monumental, the banked corner' },
  baku: { f1db: 'baku', layout: 'baku-1', corner: 'Turn 8, the old town section' },
  sepang: { f1db: 'sepang', layout: 'sepang-1', corner: 'Turn 14, the final hairpin' },
  marina_bay: { f1db: 'marina-bay', layout: 'marina-bay-4', corner: 'The night skyline section', picture: 'File:1 singapore f1 night race 2012 city skyline.jpg' },
  americas: { f1db: 'austin', layout: 'austin-1', corner: 'Turn 1, the steep uphill hairpin', picture: 'File:COTA 2012 08 05 turn 1.jpg' },
  rodriguez: { f1db: 'mexico-city', layout: 'mexico-city-3', corner: 'The Foro Sol stadium section', picture: 'File:ForoSolGrande.jpg' },
  interlagos: { f1db: 'interlagos', layout: 'interlagos-2', corner: 'The Senna S', picture: 'File:S do Senna, Interlagos.jpg' },
  vegas: { f1db: 'las-vegas', layout: 'las-vegas-1', corner: 'The Strip straight past the casinos' },
  losail: { f1db: 'lusail', layout: 'lusail-1', corner: 'Turn 1 and the floodlit straight', picture: 'File:Grand Stand.JPG' },
  yas_marina: { f1db: 'yas-marina', layout: 'yas-marina-2', corner: 'The hotel section over the track' },
  portimao: { f1db: 'portimao', layout: 'portimao-1', corner: 'Turn 1 and the hills' },
  istanbul: { f1db: 'istanbul', layout: 'istanbul-1', corner: 'Turn 8, the long triple-apex left', picture: 'File:Istanbul Park aerial.jpg' },
  fuji: { f1db: 'fuji', layout: 'fuji-2', corner: 'The start straight with Mount Fuji behind', picture: 'File:Fuji Speedway with Mount Fuji.jpg' },
  // F1DB has only the Bugatti circuit at Le Mans; its coordinates are within a few km of the Sarthe circuit, enough for
  // a weather grid of 1 to 25 km (RW.RESEARCH 3.7). The outline is the 2002 layout, public domain (4.3).
  le_mans: {
    f1db: 'bugatti',
    name: 'Circuit de la Sarthe',
    commonsOutline: { file: 'File:Circuit_de_la_sarthe_rev12.svg', path: 'path2294', layout: '2002 layout' },
    corner: 'The Porsche Curves',
  },
  // Formula E's venues of their own: the outlines and corners the user picked on the RW.VIEWS.FE-ART review (12 Dec
  // 2026); where he picked "None: the outline only" the corner stays null, and Tokyo has no outline by his pick. Brands
  // Hatch: Formula E races the full Grand Prix circuit, "with some small modifications to support Formula E regeneration,
  // subject to FIA homologation" (Brands Hatch's announcement of June 2026), so the outline is the Grand Prix circuit as
  // drawn in 2003. The coordinates of the venues F1DB lacks are the venue's own point, to a few hundred metres, for the
  // weather only.
  anhembi: {
    commonsOutline: { file: 'File:Anhembi.svg', path: 'path2712', layout: 'the street circuit round the Anhembi Sambadrome' },
    corner: null,
    coords: [-23.5154, -46.6359],
  },
  sanya: {
    commonsOutline: { file: 'File:Sanya Street Circuit 2019.svg', path: 'path1', layout: 'the street circuit at Haitang Bay, 2019 layout' },
    corner: null,
    coords: [18.2528, 109.5119],
  },
  tempelhof: {
    commonsOutline: { file: 'File:Berlin Tempelhof 2020 circuit.svg', path: 'path847', layout: 'the airport street circuit, 2020 layout' },
    corner: 'The airfield with the radar tower',
    picture: 'File:Vorfeld, Taxiway, Radarturm und Flughafengeb\u00e4ude ehemaliger Flughafen Berlin Tempelhof.jpg',
    coords: [52.4731, 13.4039],
  },
  jarama: {
    f1db: 'jarama',
    commonsOutline: { file: 'File:Circuito Permanente del Jarama.svg', path: 'path2417', layout: 'the permanent circuit' },
    corner: null,
  },
  odaiba: { corner: 'Past Tokyo Big Sight', picture: 'File:Tokyo International Exhibition Center 20221216.jpg', coords: [35.6298, 139.7942] },
  // Brands Hatch 2003.svg gives its paths no ids; the 37th is the one it draws (the four black loops after it are copies
  // that are not shown).
  brands_hatch: {
    f1db: 'brands-hatch',
    commonsOutline: { file: 'File:Brands Hatch 2003.svg', path: 36, layout: 'the Grand Prix circuit, as drawn in 2003' },
    corner: 'Graham Hill Bend',
    picture: 'File:Brands Hatch Graham Hill Bend 7-6-2026.jpg',
  },
  // The file draws its black layout with a <use> of path3610 (path3623 beside it is the pit lane).
  miami_ia: {
    commonsOutline: { file: 'File:Homestead-Miami Speedway track map--Main Road Course.svg', path: 'path3610', layout: 'the main road course' },
    corner: null,
    coords: [25.4517, -80.4087],
  },
};

/** The licences the research allows (RW.RESEARCH 4.3), for outlines and pictures alike. */
const FREE = /^(CC0|Public domain|CC BY(-SA)? [0-9.]+)$/i;

/** @param {string} html */
const plain = (html) => html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/\s+/g, ' ').trim();

/** @param {string} yml @param {string} key */
const ymlNumber = (yml, key) => {
  const m = yml.match(new RegExp(`^${key}:\\s*(-?[0-9.]+)\\s*$`, 'm'));
  return m ? Number(m[1]) : null;
};
/** @param {string} yml @param {string} key */
const ymlText = (yml, key) => (yml.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'))?.[1] ?? '').trim();

/** The `d` and `transform` of the first path whose style or stroke matches, from an SVG text. @param {string} svg @param {RegExp} which */
function pathOf(svg, which) {
  const tag = [...svg.matchAll(/<path\b[^>]*>/g)].map((m) => m[0]).find((t) => which.test(t));
  if (!tag) return null;
  const d = tag.match(/\sd="([^"]+)"/)?.[1];
  if (!d) return null;
  const transform = tag.match(/\stransform="([^"]+)"/)?.[1] ?? null;
  return { d: d.replace(/\s+/g, ' ').trim(), transform };
}

/**
 * A Commons SVG's track line: its `d`, with the transforms of the groups round it and its own as one list, so it draws
 * where the file draws it. `which` is the path's id, or its place among the file's <path> elements (from 0).
 * @param {string} svg @param {string | number} which
 */
export function trackOf(svg, which) {
  /** @type {(string | null)[]} */
  const open = [];
  let n = -1;
  for (const m of svg.matchAll(/<(\/?)([A-Za-z][\w:.-]*)\b([^>]*?)(\/?)>/g)) {
    const [, close, tag, attrs, self] = m;
    if (close) {
      open.pop();
      continue;
    }
    const transform = attrs.match(/\stransform="([^"]+)"/)?.[1] ?? null;
    if (tag === 'path') {
      n += 1;
      if (which === n || which === attrs.match(/\sid="([^"]+)"/)?.[1]) {
        const d = attrs.match(/\sd="([^"]+)"/)?.[1];
        if (!d) return null;
        // open[0] is the root <svg>, whose viewBox the outline keeps
        const list = [...open.slice(1), transform].filter(Boolean).join(' ');
        return { d: d.replace(/\s+/g, ' ').trim(), transform: list || null };
      }
    }
    if (!self) open.push(transform);
  }
  return null;
}

/** An SVG transform list as one matrix [a, b, c, d, e, f]. @param {string | null} list @returns {number[]} */
function matrixOf(list) {
  /** @param {number[]} m @param {number[]} n */
  const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
  let m = [1, 0, 0, 1, 0, 0];
  for (const [, name, args] of (list ?? '').matchAll(/(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g)) {
    const v = args.trim().split(/[\s,]+/).filter(Boolean).map(Number);
    const rad = ((v[0] ?? 0) * Math.PI) / 180;
    /** @type {number[]} */
    let n;
    if (name === 'matrix') n = v;
    else if (name === 'translate') n = [1, 0, 0, 1, v[0] ?? 0, v[1] ?? 0];
    else if (name === 'scale') n = [v[0] ?? 1, 0, 0, v[1] ?? v[0] ?? 1, 0, 0];
    else if (name === 'rotate') {
      const [cx, cy] = [v[1] ?? 0, v[2] ?? 0];
      n = mul(mul([1, 0, 0, 1, cx, cy], [Math.cos(rad), Math.sin(rad), -Math.sin(rad), Math.cos(rad), 0, 0]), [1, 0, 0, 1, -cx, -cy]);
    } else if (name === 'skewX') n = [1, 0, Math.tan(rad), 1, 0, 0];
    else n = [1, Math.tan(rad), 0, 1, 0, 0];
    m = mul(m, n);
  }
  return m;
}

/**
 * The box a path's line covers, with its transform: [minX, minY, maxX, maxY], the curves sampled (32 points each, well
 * inside the outline's margin). Moves, lines, cubic and quadratic curves and arcs, absolute and relative (an arc's two
 * flags written apart, as the files write them).
 * @param {string} d @param {string | null} transform
 * @returns {[number, number, number, number]}
 */
export function pathBox(d, transform) {
  const [a, b, c, e, f, g] = matrixOf(transform);
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  /** @param {number} x @param {number} y */
  const add = (x, y) => {
    const X = a * x + c * y + f;
    const Y = b * x + e * y + g;
    box[0] = Math.min(box[0], X);
    box[1] = Math.min(box[1], Y);
    box[2] = Math.max(box[2], X);
    box[3] = Math.max(box[3], Y);
  };
  /** @param {number[]} p the start, the control points and the end, as x, y pairs */
  const curve = (p) => {
    const k = p.length / 2 - 1;
    for (let i = 1; i <= 32; i += 1) {
      const t = i / 32;
      const pt = [0, 0];
      for (let j = 0; j <= k; j += 1) {
        const w = (k === 3 ? [1, 3, 3, 1] : [1, 2, 1])[j] * (1 - t) ** (k - j) * t ** j;
        pt[0] += w * p[2 * j];
        pt[1] += w * p[2 * j + 1];
      }
      add(pt[0], pt[1]);
    }
  };
  /**
   * An elliptical arc from (x0, y0), sampled through its centre form (SVG 1.1, F.6.5).
   * @param {number} x0 @param {number} y0 @param {number[]} p rx, ry, the rotation, the two flags, the end
   */
  const arc = (x0, y0, p) => {
    let [rx, ry] = [Math.abs(p[0]), Math.abs(p[1])];
    const [phi, large, sweep, ex, ey] = [(p[2] * Math.PI) / 180, p[3] !== 0, p[4] !== 0, p[5], p[6]];
    if (rx === 0 || ry === 0 || (x0 === ex && y0 === ey)) return add(ex, ey);
    const [cos, sin] = [Math.cos(phi), Math.sin(phi)];
    const dx = (x0 - ex) / 2;
    const dy = (y0 - ey) / 2;
    const x1 = cos * dx + sin * dy;
    const y1 = -sin * dx + cos * dy;
    const grow = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
    if (grow > 1) [rx, ry] = [rx * Math.sqrt(grow), ry * Math.sqrt(grow)];
    const num = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
    const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / (rx * rx * y1 * y1 + ry * ry * x1 * x1)));
    const [cx1, cy1] = [(k * rx * y1) / ry, (-k * ry * x1) / rx];
    const [mx, my] = [cos * cx1 - sin * cy1 + (x0 + ex) / 2, sin * cx1 + cos * cy1 + (y0 + ey) / 2];
    const angle = (/** @type {number} */ ux, /** @type {number} */ uy, /** @type {number} */ vx, /** @type {number} */ vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    const t0 = angle(1, 0, (x1 - cx1) / rx, (y1 - cy1) / ry);
    let dt = angle((x1 - cx1) / rx, (y1 - cy1) / ry, (-x1 - cx1) / rx, (-y1 - cy1) / ry);
    if (!sweep && dt > 0) dt -= 2 * Math.PI;
    if (sweep && dt < 0) dt += 2 * Math.PI;
    for (let i = 1; i <= 32; i += 1) {
      const t = t0 + (dt * i) / 32;
      add(mx + rx * Math.cos(t) * cos - ry * Math.sin(t) * sin, my + rx * Math.cos(t) * sin + ry * Math.sin(t) * cos);
    }
  };
  let [x, y, sx, sy, cx, cy] = [0, 0, 0, 0, 0, 0];
  let last = '';
  for (const [, cmd, args] of d.matchAll(/([MmLlHhVvCcSsQqTtZzAa])([^MmLlHhVvCcSsQqTtZzAa]*)/g)) {
    const v = (args.match(/-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? []).map(Number);
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    if (C === 'Z') {
      [x, y] = [sx, sy];
      add(x, y);
      last = 'Z';
      continue;
    }
    const size = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7 }[C] ?? 2;
    for (let i = 0; i + size <= v.length; i += size) {
      const p = v.slice(i, i + size);
      const ox = rel ? x : 0;
      const oy = rel ? y : 0;
      const step = C === 'M' && i > 0 ? 'L' : C;
      if (step === 'A') {
        const [ex, ey] = [p[5] + ox, p[6] + oy];
        arc(x, y, [...p.slice(0, 5), ex, ey]);
        [x, y] = [ex, ey];
      } else if (step === 'M') {
        [x, y] = [p[0] + ox, p[1] + oy];
        [sx, sy] = [x, y];
        add(x, y);
      } else if (step === 'L' || step === 'H' || step === 'V') {
        x = step === 'V' ? x : p[0] + ox;
        y = step === 'H' ? y : step === 'V' ? p[0] + oy : p[1] + oy;
        add(x, y);
      } else if (step === 'C' || step === 'S') {
        const [x1, y1] = step === 'C' ? [p[0] + ox, p[1] + oy] : /[CS]/.test(last) ? [2 * x - cx, 2 * y - cy] : [x, y];
        const q = step === 'C' ? p.slice(2) : p;
        [cx, cy] = [q[0] + ox, q[1] + oy];
        const [ex, ey] = [q[2] + ox, q[3] + oy];
        curve([x, y, x1, y1, cx, cy, ex, ey]);
        [x, y] = [ex, ey];
      } else {
        const [qx, qy] = step === 'Q' ? [p[0] + ox, p[1] + oy] : /[QT]/.test(last) ? [2 * x - cx, 2 * y - cy] : [x, y];
        const q = step === 'Q' ? p.slice(2) : p;
        [cx, cy] = [qx, qy];
        const [ex, ey] = [q[0] + ox, q[1] + oy];
        curve([x, y, qx, qy, ex, ey]);
        [x, y] = [ex, ey];
      }
      last = step;
    }
  }
  if (!Number.isFinite(box[0])) throw new Error('pathBox: a path with no points');
  return /** @type {[number, number, number, number]} */ (box);
}

/**
 * A viewBox fitted to a track line: its box with an even margin of 3.2 percent of its longer side, so it sits in the
 * middle of its tile with the 3 percent margin F1DB's outlines have (RW.THEME.LIGHT.MAKE: a Commons file's own canvas
 * put some lines off centre, Tempelhof's at the very edge).
 * @param {string} d @param {string | null} transform
 */
export function fitBox(d, transform) {
  const [x0, y0, x1, y1] = pathBox(d, transform);
  const pad = 0.032 * Math.max(x1 - x0, y1 - y0);
  const r = (/** @type {number} */ n) => String(Math.round(n * 100) / 100);
  return [x0 - pad, y0 - pad, x1 - x0 + 2 * pad, y1 - y0 + 2 * pad].map(r).join(' ');
}

async function main() {
  const get = politeGet({ gapMs: 600 });
  /** @param {string} url */
  const text = async (url) => {
    for (let i = 0; i < 4; i += 1) {
      try {
        const r = await get(url);
        if (r.status === 200) return r.text;
        throw new Error(`HTTP ${r.status} from ${url}`);
      } catch (err) {
        if (i === 3) throw err;
        await new Promise((done) => setTimeout(done, 2000 * (i + 1)));
      }
    }
    throw new Error(`no answer from ${url}`);
  };
  /** @param {string} url */
  const bytes = async (url) => {
    for (let i = 0; i < 4; i += 1) {
      try {
        const r = await fetch(url, { headers: { 'User-Agent': 'RaweCeek/0.1 (private racing calendar; https://github.com/zgyorkei/rawe_ceek)' }, signal: AbortSignal.timeout(60_000) });
        if (r.ok) return Buffer.from(await r.arrayBuffer());
        throw new Error(`HTTP ${r.status} from ${url}`);
      } catch (err) {
        if (i === 3) throw err;
        await new Promise((done) => setTimeout(done, 2000 * (i + 1)));
      }
    }
    throw new Error(`no answer from ${url}`);
  };

  fs.mkdirSync(path.join(ROOT, 'src/art'), { recursive: true });
  fs.mkdirSync(path.join(ROOT, 'public/corners'), { recursive: true });
  fs.mkdirSync(path.join(ROOT, 'public/flags'), { recursive: true });

  /** @type {Record<string, unknown>} */
  const circuits = {};
  for (const c of CIRCUITS) {
    const e = TABLE[c.key];
    if (!e) throw new Error(`circuit-art: no entry for ${c.key} (service/sync/circuits.mjs has a circuit this table lacks)`);
    let name = c.city;
    /** @type {[number, number] | null} */
    let coords = e.coords ?? null;
    let coordsSource = coords ? 'the venue point, by hand' : null;
    if (e.f1db) {
      const yml = await text(`${F1DB}/data/circuits/${e.f1db}.yml`);
      name = ymlText(yml, 'fullName') || ymlText(yml, 'name') || name;
      const lat = ymlNumber(yml, 'latitude');
      const long = ymlNumber(yml, 'longitude');
      if (lat !== null && long !== null && !coords) {
        coords = [lat, long];
        coordsSource = 'F1DB';
      }
    }
    if (e.name) name = e.name;

    let outline = null;
    if (e.layout) {
      const svg = await text(`${F1DB}/assets/circuits/black/${e.layout}.svg`);
      const p = pathOf(svg, /stroke/);
      if (!p) throw new Error(`circuit-art: no path in F1DB's ${e.layout}.svg`);
      outline = { viewBox: '0 0 500 500', ...p, layout: e.layout, source: 'F1DB, CC BY 4.0, outline by Jules Roy', page: 'https://github.com/f1db/f1db' };
    } else if (e.commonsOutline) {
      const o = e.commonsOutline;
      const info = JSON.parse(await text(`${COMMONS}?action=query&format=json&prop=imageinfo&iiprop=url|size|extmetadata&iiextmetadatafilter=LicenseShortName|Artist&titles=${encodeURIComponent(o.file)}`));
      const ii = Object.values(info.query.pages)[0].imageinfo?.[0];
      if (!ii) throw new Error(`circuit-art: Commons has no ${o.file}`);
      const m = ii.extmetadata ?? {};
      const licence = plain(m.LicenseShortName?.value ?? '');
      if (!FREE.test(licence)) throw new Error(`circuit-art: ${o.file} is under ${licence}, not one the research allows`);
      const svg = await text(ii.url);
      const p = trackOf(svg, o.path);
      if (!p) throw new Error(`circuit-art: no track line ${o.path} in ${o.file}`);
      const author = plain(m.Artist?.value ?? '') || 'unknown';
      outline = {
        // fitted to the track line, not the file's canvas, so the line sits in the middle of its tile
        viewBox: fitBox(p.d, p.transform),
        ...p,
        layout: o.layout,
        source: `"${o.file.replace(/^File:/, '').replace(/_/g, ' ')}" by ${author}, ${licence}, via Wikimedia Commons; the track line only`,
        page: ii.descriptionurl ?? `https://commons.wikimedia.org/wiki/${encodeURIComponent(o.file)}`,
      };
    }

    let picture = null;
    if (e.picture) {
      const info = JSON.parse(await text(`${COMMONS}?action=query&format=json&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=${PICTURE_WIDTH}&iiextmetadatafilter=LicenseShortName|LicenseUrl|Artist|AttributionRequired&titles=${encodeURIComponent(e.picture)}`));
      const page = Object.values(info.query.pages)[0];
      const ii = page.imageinfo?.[0];
      if (!ii) throw new Error(`circuit-art: Commons has no ${e.picture}`);
      const m = ii.extmetadata ?? {};
      const licence = plain(m.LicenseShortName?.value ?? '');
      if (!FREE.test(licence)) throw new Error(`circuit-art: ${e.picture} is under ${licence}, not one the research allows`);
      const file = `/corners/${c.key}.jpg`;
      fs.writeFileSync(path.join(ROOT, 'public', file), await bytes(ii.thumburl));
      picture = {
        src: file,
        title: e.picture.replace(/^File:/, ''),
        page: ii.descriptionurl,
        author: plain(m.Artist?.value ?? '') || 'unknown',
        licence,
        licenceUrl: m.LicenseUrl?.value ?? null,
        width: ii.thumbwidth,
        height: ii.thumbheight,
        change: 'resized, faded and tinted in one colour',
      };
    }

    circuits[c.key] = {
      name,
      city: c.city,
      country: c.country,
      countryCode: c.countryCode,
      timeZone: c.timeZone,
      lat: coords ? coords[0] : null,
      long: coords ? coords[1] : null,
      coordsSource,
      outline,
      corner: e.corner,
      picture,
    };
    console.log(`${c.key}: ${outline ? 'outline' : 'no outline'}, ${picture ? 'picture' : 'no picture'}, ${coords ? 'coords' : 'no coords'}`);
  }

  const codes = [...new Set(CIRCUITS.map((c) => c.countryCode.toLowerCase()))].sort();
  for (const cc of codes) fs.writeFileSync(path.join(ROOT, 'public/flags', `${cc}.svg`), await text(`${FLAGS}/flags/4x3/${cc}.svg`));
  fs.writeFileSync(path.join(ROOT, 'public/flags/LICENSE.txt'), `The flags in this folder are from flag-icons (https://github.com/lipis/flag-icons), 4x3 set.\n\n${await text(`${FLAGS}/LICENSE`)}`);

  const out = {
    note: 'Written by scripts/circuit-art.mjs; do not edit by hand. Outlines: F1DB (CC BY 4.0, by Jules Roy), the others from Wikimedia Commons, licence per file. Pictures: Wikimedia Commons, licence per file. Flags: flag-icons (MIT).',
    circuits,
  };
  fs.writeFileSync(path.join(ROOT, 'src/art/circuits.json'), `${JSON.stringify(out, null, 1)}\n`);
  console.log(`wrote ${Object.keys(circuits).length} circuits and ${codes.length} flags`);
}

if (import.meta.url === `file:///${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('circuit-art.mjs')) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  });
}
