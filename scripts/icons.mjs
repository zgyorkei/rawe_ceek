// npm run icons: the app's PNG and ICO icons, rendered from the vector sources in public/ (RW.ICON.MAKE). The drawing is
// the SVGs' alone (public/icon.svg, public/icon-maskable.svg, public/icon-series.svg: the calendar on #1f2a24); nothing
// here redraws it. Browsers, Android and iPhone want PNGs (an iPhone's home screen takes no SVG), and the address bar
// still asks for /favicon.ico, so each is rendered at its size and written next to its source in public/:
//
//   icon-192.png, icon-512.png     "any" icons of the manifest (the SVG's rounded corners, transparent outside)
//   icon-maskable-512.png          the "maskable" icon, full bleed with the motif inside the safe zone (the platform masks it)
//   apple-touch-icon.png           180 x 180, opaque (iOS rounds it itself and paints transparency black): icon.svg on its own colour
//   favicon-32.png                 the notification badge (src/sw.ts) and a plain PNG favicon
//   favicon.ico                    16, 32 and 48 px (PNG entries), the address bar's old standby
//   icon-series-96.png             the "Series" shortcut's 96 px icon (the installed app's right-click list)
//
// Run it again after a change to an SVG and commit the PNGs: Vercel serves public/ as it is, it renders nothing.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { Resvg } from '@resvg/resvg-js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');
/** The icon's own colour: what an opaque icon is laid on, so its corners are not black. */
export const GROUND = '#1f2a24';

/** @param {string} svgFile file name in public/ @param {number} size @param {string} [background] a colour to lay it on (opaque result) @returns {{ width: number, height: number, pixels: Buffer }} RGBA pixels */
function render(svgFile, size, background) {
  const svg = fs.readFileSync(path.join(PUBLIC, svgFile), 'utf8');
  const image = new Resvg(svg, { fitTo: { mode: 'width', value: size }, ...(background ? { background } : {}) }).render();
  return { width: image.width, height: image.height, pixels: image.pixels };
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
/** @param {Buffer} buf */
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = /** @type {number} */ (CRC_TABLE[(c ^ b) & 0xff]) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
/** @param {string} type @param {Buffer} data */
function chunk(type, data) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'latin1');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}

/**
 * A PNG from RGBA pixels. With `opaque` the alpha channel is left out (colour type 2, RGB): a file that cannot hold
 * transparency, which is what the iPhone's touch icon must be. A pixel that is not fully opaque then stops the run.
 * @param {{ width: number, height: number, pixels: Buffer }} img @param {boolean} [opaque]
 */
export function encodePng({ width, height, pixels }, opaque = false) {
  const channels = opaque ? 3 : 4;
  const rows = Buffer.alloc((width * channels + 1) * height);
  for (let y = 0; y < height; y++) {
    const at = y * (width * channels + 1);
    for (let x = 0; x < width; x++) {
      const from = (y * width + x) * 4;
      if (opaque && pixels[from + 3] !== 255) throw new Error(`an opaque icon has a transparent pixel at ${x},${y}`);
      pixels.copy(rows, at + 1 + x * channels, from, from + channels);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = opaque ? 2 : 6; // RGB, or RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** An ICO whose entries are PNGs (Windows Vista on, every browser). @param {{ size: number, png: Buffer }[]} entries square PNGs, each 1 to 256 px */
export function encodeIco(entries) {
  const head = Buffer.alloc(6 + 16 * entries.length);
  head.writeUInt16LE(1, 2); // type: icon
  head.writeUInt16LE(entries.length, 4);
  let offset = head.length;
  entries.forEach(({ size, png }, n) => {
    const at = 6 + 16 * n;
    head[at] = size % 256; // 0 means 256
    head[at + 1] = size % 256;
    head.writeUInt16LE(1, at + 4); // colour planes
    head.writeUInt16LE(32, at + 6); // bits per pixel
    head.writeUInt32LE(png.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  return Buffer.concat([head, ...entries.map((e) => e.png)]);
}

/** Every file this writes, by its name in public/. @returns {Record<string, Buffer>} */
export function renderIcons() {
  /** @param {string} svg @param {number} size */
  const png = (svg, size) => encodePng(render(svg, size));
  return {
    'icon-192.png': png('icon.svg', 192),
    'icon-512.png': png('icon.svg', 512),
    'icon-maskable-512.png': png('icon-maskable.svg', 512),
    'apple-touch-icon.png': encodePng(render('icon.svg', 180, GROUND), true),
    'favicon-32.png': png('icon.svg', 32),
    'favicon.ico': encodeIco([16, 32, 48].map((size) => ({ size, png: png('icon.svg', size) }))),
    'icon-series-96.png': png('icon-series.svg', 96),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const [name, bytes] of Object.entries(renderIcons())) {
    fs.writeFileSync(path.join(PUBLIC, name), bytes);
    console.log(`public/${name}  ${bytes.length} bytes`);
  }
}
