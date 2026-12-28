import fs from 'node:fs';
import path from 'node:path';
import { buildManifest, headTags } from 'pwa-kit/manifest';
import { describe, expect, it } from 'vitest';
import { encodeIco, encodePng, renderIcons } from '../scripts/icons.mjs';
import pwa from '../pwa.config';

// RW.ICON.MAKE: the picked icon ("keep the current icon", the user, 17 Dec 2026) in every place and size: PNGs
// rendered from the unchanged SVGs, listed in the manifest, linked from the page, and not swallowed by the SPA rewrite.

const ROOT = path.resolve(import.meta.dirname, '..');
const bytes = (p: string) => fs.readFileSync(path.join(ROOT, p));
const publicFile = (src: string) => bytes(`public${src}`);
/** A PNG's width, height and colour type from its header. */
function pngHeader(b: Buffer) {
  expect(b.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  expect(b.subarray(12, 16).toString('latin1')).toBe('IHDR');
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), colorType: b[25] };
}

describe('the icon files', () => {
  const manifest = buildManifest(pwa);

  it('has every manifest icon as a file of the stated type and size', () => {
    for (const icon of manifest.icons) {
      const file = publicFile(icon.src);
      const [w, h] = icon.sizes.split('x').map(Number);
      if (icon.type === 'image/png') expect(pngHeader(file), icon.src).toMatchObject({ width: w, height: h });
      else expect(file.toString('utf8'), icon.src).toContain('<svg');
    }
  });

  it('lists the PNG icons first, the 192 and 512 "any" ones, the maskable one and the SVG', () => {
    expect(manifest.icons.map((i) => [i.src, i.sizes, i.purpose, i.type])).toEqual([
      ['/icon-192.png', '192x192', 'any', 'image/png'],
      ['/icon-512.png', '512x512', 'any', 'image/png'],
      ['/icon-maskable-512.png', '512x512', 'maskable', 'image/png'],
      ['/icon.svg', '512x512', 'any', 'image/svg+xml'],
    ]);
  });

  it('gives the shortcut a 96 px PNG', () => {
    const shortcut = manifest.shortcuts?.[0]?.icons?.[0];
    expect(shortcut).toMatchObject({ src: '/icon-series-96.png', sizes: '96x96', type: 'image/png' });
    expect(pngHeader(publicFile('/icon-series-96.png'))).toMatchObject({ width: 96, height: 96 });
  });

  it('has the apple touch icon as a 180 px PNG with no alpha channel (colour type 2)', () => {
    expect(pngHeader(publicFile('/apple-touch-icon.png'))).toEqual({ width: 180, height: 180, colorType: 2 });
    expect(headTags(pwa).find((t) => t.attrs.rel === 'apple-touch-icon')?.attrs.href).toBe('/apple-touch-icon.png');
  });

  it('has favicon.ico with 16, 32 and 48 px PNG entries, and favicon-32.png', () => {
    const ico = publicFile('/favicon.ico');
    expect([ico.readUInt16LE(0), ico.readUInt16LE(2), ico.readUInt16LE(4)]).toEqual([0, 1, 3]);
    const entries = [0, 1, 2].map((n) => ({ size: ico[6 + 16 * n], length: ico.readUInt32LE(6 + 16 * n + 8), at: ico.readUInt32LE(6 + 16 * n + 12) }));
    expect(entries.map((e) => e.size)).toEqual([16, 32, 48]);
    for (const e of entries) expect(pngHeader(ico.subarray(e.at, e.at + e.length))).toMatchObject({ width: e.size, height: e.size });
    expect(pngHeader(publicFile('/favicon-32.png'))).toMatchObject({ width: 32, height: 32 });
  });

  it('keeps the drawing: the SVG sources are the calendar on #1f2a24, untouched', () => {
    for (const f of ['icon.svg', 'icon-maskable.svg', 'icon-series.svg']) expect(bytes(`public/${f}`).toString('utf8'), f).toContain('fill="#1f2a24"');
    // the maskable icon's motif (156..356 of 512) stays inside the safe zone: the centre 80% circle, radius 204.8
    const m = bytes('public/icon-maskable.svg').toString('utf8');
    expect(m).toContain('x="156" y="172" width="200" height="168"');
  });

  it('renders the committed PNGs at the sizes npm run icons writes (same names, same headers)', () => {
    const rendered = renderIcons();
    expect(Object.keys(rendered).sort()).toEqual(
      ['apple-touch-icon.png', 'favicon-32.png', 'favicon.ico', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'icon-series-96.png'],
    );
    for (const [name, b] of Object.entries(rendered)) {
      const committed = publicFile(`/${name}`);
      if (name.endsWith('.png')) expect(pngHeader(committed), name).toEqual(pngHeader(b));
      else expect(committed.length, name).toBe(b.length);
    }
    // seven renders by resvg: about 4 s alone, more beside the other spec files, so not the default 5 s
  }, 30_000);
});

describe('the encoders', () => {
  const px = (rgba: number[]) => ({ width: 2, height: 1, pixels: Buffer.from(rgba) });
  it('writes RGBA, or RGB for an opaque icon', () => {
    expect(pngHeader(encodePng(px([1, 2, 3, 255, 4, 5, 6, 255])))).toEqual({ width: 2, height: 1, colorType: 6 });
    expect(pngHeader(encodePng(px([1, 2, 3, 255, 4, 5, 6, 255]), true))).toEqual({ width: 2, height: 1, colorType: 2 });
  });
  it('stops an opaque icon that has a transparent pixel', () => {
    expect(() => encodePng(px([1, 2, 3, 255, 4, 5, 6, 0]), true)).toThrow(/transparent pixel at 1,0/);
  });
  it('writes an ICO whose directory points at each entry, 256 px as 0', () => {
    const a = encodePng(px([1, 2, 3, 255, 4, 5, 6, 255]));
    const ico = encodeIco([{ size: 256, png: a }]);
    expect(ico[6]).toBe(0);
    expect(ico.readUInt32LE(6 + 12)).toBe(22);
    expect(ico.subarray(22).equals(a)).toBe(true);
  });
});

describe('the site serves the icons, not index.html', () => {
  const vercel = JSON.parse(bytes('vercel.json').toString('utf8')) as {
    rewrites: { source: string; destination: string }[];
    headers: { source: string; headers: { key: string; value: string }[] }[];
  };
  const html = bytes('index.html').toString('utf8');
  const paths = [
    '/favicon.ico', '/favicon-32.png', '/apple-touch-icon.png', '/icon.svg', '/icon-192.png', '/icon-512.png',
    '/icon-maskable.svg', '/icon-maskable-512.png', '/icon-series.svg', '/icon-series-96.png',
  ];

  it('has a file in public/ for each icon path', () => {
    for (const p of paths) expect(fs.existsSync(path.join(ROOT, 'public', p)), p).toBe(true);
  });

  it('lets each icon path through ahead of the catch-all that answers index.html', () => {
    const catchAll = vercel.rewrites.findIndex((r) => r.destination === '/index.html');
    expect(catchAll).toBeGreaterThan(-1);
    for (const p of paths) {
      const at = vercel.rewrites.findIndex((r) => r.source === p && r.destination === p);
      expect(at, p).toBeGreaterThan(-1);
      expect(at, p).toBeLessThan(catchAll);
    }
  });

  it('serves the content-named copies pwa-kit 0.8.0 writes (/app-icons/) ahead of the catch-all too, and as immutable', () => {
    const catchAll = vercel.rewrites.findIndex((r) => r.destination === '/index.html');
    const at = vercel.rewrites.findIndex((r) => r.source === '/app-icons/(.*)' && r.destination === '/app-icons/$1');
    expect(at).toBeGreaterThan(-1);
    expect(at).toBeLessThan(catchAll);
    const rule = vercel.headers.find((h) => h.source === '/app-icons/:path*');
    expect(rule?.headers).toContainEqual({ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' });
  });

  it('keeps the plain copy of the notification icon in the precache, as the worker names it', () => {
    expect(bytes('vite.config.ts').toString('utf8')).toContain("keepPlainIcons: ['/icon-192.png']");
  });

  it('links the ICO, the SVG and the touch PNG from the page, never the touch icon as an SVG', () => {
    expect(html).toContain('<link rel="icon" href="/favicon.ico" sizes="32x32" />');
    expect(html).toContain('<link rel="icon" href="/icon.svg" type="image/svg+xml" />');
    expect(html).toContain('<link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180" />');
    expect(html).not.toMatch(/apple-touch-icon"[^>]*\.svg/);
  });

  it('uses PNGs for the notification icon and badge', () => {
    const sw = bytes('src/sw.ts').toString('utf8');
    expect(sw).toContain("icon: '/icon-192.png'");
    expect(sw).toContain("badge: '/favicon-32.png'");
  });
});
