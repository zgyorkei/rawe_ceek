/* RW.ART.FINAL contact sheet: one self-contained page (inline CSS, images inlined) showing every output.
   Run (from the repository root): node art/final/build/sheet.cjs  ->  art/RW.ART.FINAL.html */
'use strict';
const fs = require('fs');
const path = require('path');
const { readIco } = require('./ico.cjs');
const { NAMES } = require('./cars-geom.cjs');
const HEADS = require('./head.cjs');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const FIN = path.join(ROOT, 'art', 'final');
const OUT = path.join(ROOT, 'art', 'RW.ART.FINAL.html');
const CARS = ['f1', 'f2', 'f3', 'f1a', 'fe', 'wec50', 'wec51'];

const rel = (f) => path.relative(ROOT, f).replace(/\\/g, '/');
const kb = (n) => (n < 1024 ? n + ' B' : (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const uri = (f) => 'data:' + (f.endsWith('.webp') ? 'image/webp' : 'image/png') + ';base64,' + fs.readFileSync(f).toString('base64');
const svgInline = (f, w, h) => fs.readFileSync(f, 'utf8').trim().replace(/<svg\b([^>]*)>/, (m, a) => '<svg' + a.replace(/\s(width|height)="[^"]*"/g, '') + ' width="' + w + '" height="' + h + '">');
function dims(f) {
  const b = fs.readFileSync(f);
  if (f.endsWith('.png')) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (f.endsWith('.webp')) {
    const fmt = b.toString('ascii', 12, 16);
    if (fmt === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    if (fmt === 'VP8L') { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; }
    if (fmt === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  }
  if (f.endsWith('.svg')) { const m = fs.readFileSync(f, 'utf8').match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); return m ? [+m[1], +m[2]] : ['?', '?']; }
  return ['?', '?'];
}
const all = [];
function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else all.push(p); } }
walk(FIN);
const files = (dirRel, re) => all.filter((f) => rel(f).startsWith('art/final/' + dirRel + '/') && (!re || re.test(path.basename(f)))).sort();
function table(list) {
  return '<table class="ft"><tr><th>File</th><th>Pixels</th><th>Size</th></tr>' + list.map((f) => { const d = dims(f); return '<tr><td><code>' + esc(rel(f)) + '</code></td><td>' + d[0] + ' x ' + d[1] + '</td><td>' + kb(fs.statSync(f).size) + '</td></tr>'; }).join('') + '</table>';
}
function scales(dir, base, cssW, cssH) {
  return '<div class="sc">' + [1, 2, 3].map((k) => {
    const f = path.join(FIN, dir, base + '@' + k + 'x.webp');
    if (!fs.existsSync(f)) return '';
    const d = dims(f);
    return '<figure><img src="' + uri(f) + '" width="' + cssW + '" height="' + cssH + '" alt="' + esc(base) + ' ' + k + 'x"><figcaption>@' + k + 'x WebP, ' + d[0] + ' x ' + d[1] + '</figcaption></figure>';
  }).join('') + '</div>';
}

let times = {};
try { times = JSON.parse(fs.readFileSync(path.join(FIN, 'render', 'times.json'), 'utf8').replace(/^﻿/, '')); } catch (e) { /* none */ }

const h = [];
h.push('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Rawe Ceek, final art (RW.ART.FINAL)</title><style>' +
  ':root{--bg:#0A1830;--card:#12264A;--fg:#E6ECF5;--mut:#9FB0C8;--acc:#89CFF0;--line:#22406E}' +
  'body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}' +
  'main{max-width:1180px;margin:0 auto;padding:28px 20px 60px}h1{font-size:28px;margin:0 0 6px}h2{font-size:21px;margin:38px 0 10px;padding-top:14px;border-top:1px solid var(--line)}h3{font-size:16px;margin:22px 0 8px;color:var(--acc)}' +
  'p,li{color:var(--fg)}.mut{color:var(--mut)}code{font:12.5px ui-monospace,Consolas,monospace;color:#CFE3F7}' +
  '.row{display:flex;flex-wrap:wrap;gap:14px;align-items:flex-end}.card{background:var(--card);border-radius:12px;padding:12px}' +
  '.bgs .card{transition:background .2s}body.light .card{background:#EEF2F7}body.light .card figcaption,body.light .card .mut{color:#3C4A5E}body.check .card{background:repeating-conic-gradient(#C9D2DE 0 25%,#F4F6F9 0 50%) 0 0/16px 16px}body.check .card figcaption{color:#203046}' +
  'figure{margin:0;display:flex;flex-direction:column;align-items:center;gap:4px}figcaption{font-size:12px;color:var(--mut)}' +
  '.sc{display:flex;gap:14px;flex-wrap:wrap;align-items:flex-end}.ft{border-collapse:collapse;margin:8px 0 4px;font-size:12.5px}.ft td,.ft th{border-bottom:1px solid var(--line);padding:3px 10px 3px 0;text-align:left}.ft th{color:var(--mut);font-weight:600}' +
  '.btn{display:inline-flex;align-items:center;justify-content:center;border-radius:50%;background:#1A3358;box-shadow:0 6px 18px #0008;overflow:hidden}' +
  '.mask{border-radius:50%;overflow:hidden;display:inline-block}.tog{position:sticky;top:0;z-index:2;background:var(--bg);padding:8px 0;border-bottom:1px solid var(--line)}' +
  '.tog button{font:inherit;background:var(--card);color:var(--fg);border:1px solid var(--line);border-radius:8px;padding:5px 12px;margin-right:6px;cursor:pointer}.tog button:focus-visible{outline:2px solid var(--acc)}' +
  'details{margin:6px 0}summary{cursor:pointer;color:var(--mut)}.note{border-left:3px solid var(--acc);padding:6px 12px;background:#0E2142;border-radius:0 8px 8px 0}' +
  '</style></head><body class="bgs"><main>');
h.push('<h1>Rawe Ceek, final art</h1><p class="mut">RW.ART.FINAL, made ' + new Date().toISOString().slice(0, 10) + ' on branch item/RW.ART.FINAL. Every file below is under <code>art/final</code>; the scripts that make them are in <code>art/final/build</code> (vector, and the 3D head <code>head-3d.py</code>) and <code>art/blender/final.py</code> (the Blender cars).</p>');
h.push('<div class="note"><p><b>Your picks, applied.</b> App icon: Icon 1, classic profile. Cars: the mix of styles A and D (flat livery colours with the thin dark outline, soft gloss, glossy tyres, light streaks, ground shadow), redrawn with true-to-life proportions and more detail; Formula 1, 2 and 3 each with its own real shape (the Ferrari SF-26, the Dallara F2 2024 and the Dallara F3 2025: nose, sidepods, engine cover and airbox, halo, wings, wheel size and proportions, the same in the side profile and the three-quarter view), F1 Academy closer to the #32 car; F2 blue, F3 orange; Formula E white with electric blue; WEC menu tile one car, #51 (#50 is drawn too). A three-quarter view of every car for the weekend card header. The head (11 Dec: &quot;go for a more lego look&quot;, then &quot;head-b-grin.svg - I like this, but the hair should resemble more the one from the 77267 set minifigures&quot;): Charles Leclerc as a plain LEGO-style minifigure with the grin print, the hair piece now shaped after the Leclerc minifigure of set 77267, his helmet colours on the suit.</p>' +
  '<p><b>How it is made (the graphics rule).</b> Vector first: the icon set, the side profiles and the flat head are SVG, rasterised to PNG and WebP. Blender 4.5 (headless) only where a flat drawing cannot carry it: the three-quarter views (a real 3D view with gloss) and a 3D version of the head (glossy ABS plastic and light, the face print laid on as a decal from the vector drawing). Both heads are here; the app can use either.</p>' +
  '<p><b>Rights.</b> Colours, shapes and numbers only: no logo, no wordmark, no sponsor mark, a plain generic chequer on the F1 Academy car. The head is drawn in the style of a LEGO minifigure, as you asked; its face prints are drawn here in that simple style, and the hair piece follows the shape of the Leclerc minifigure\'s hair in set 77267, as you asked, redrawn flat, not traced from the set\'s pictures. No LEGO logo on the stud, no wordmark, no sponsor mark on the suit.</p></div>');
h.push('<div class="tog" role="group" aria-label="Background behind the art">Background: <button type="button" data-bg="">Dark</button><button type="button" data-bg="light">Light</button><button type="button" data-bg="check">Transparency check</button></div>');

/* ---------- 1. icons ---------- */
h.push('<h2>1. The helmet icon and the PWA icon set (vector only)</h2>');
const ic = (f) => path.join(FIN, 'icon', f);
h.push('<div class="row">' + [['helmet-icon.svg', 220, 'helmet-icon.svg (purpose any, 512 viewBox)'], ['helmet-icon-small.svg', 96, 'helmet-icon-small.svg (48 px and below: no number, thicker line)'], ['helmet-icon-maskable.svg', 160, 'helmet-icon-maskable.svg (full bleed, safe zone)'], ['apple-touch-icon.svg', 120, 'apple-touch-icon.svg'], ['favicon.svg', 64, 'favicon.svg']]
  .map(([f, s, cap]) => '<figure class="card">' + svgInline(ic(f), s, s) + '<figcaption>' + esc(cap) + '</figcaption></figure>').join('') +
  '<figure class="card">' + svgInline(ic('helmet-mark.svg'), 174, 146) + '<figcaption>helmet-mark.svg (no background, for the app bar)</figcaption></figure></div>');
h.push('<h3>Maskable icon under the round and squircle masks</h3><div class="row">' +
  '<figure class="card"><span class="mask"><img src="' + uri(ic('png/icon-maskable-192.png')) + '" width="120" height="120" alt="maskable icon in a circle"></span><figcaption>circle</figcaption></figure>' +
  '<figure class="card"><span class="mask" style="border-radius:28%"><img src="' + uri(ic('png/icon-maskable-192.png')) + '" width="120" height="120" alt="maskable icon in a squircle"></span><figcaption>squircle</figcaption></figure></div>');
h.push('<h3>PNG files at their real pixel size</h3><div class="row">' + files('icon/png').map((f) => { const d = dims(f); return '<figure class="card"><img src="' + uri(f) + '" width="' + d[0] + '" height="' + d[1] + '" alt="' + esc(path.basename(f)) + '"><figcaption>' + esc(path.basename(f)) + '<br>' + d[0] + ' x ' + d[1] + ', ' + kb(fs.statSync(f).size) + '</figcaption></figure>'; }).join('') + '</div>');
for (const f of ['rawe-ceek.ico', 'favicon.ico']) {
  const L = readIco(ic(f));
  h.push('<p><code>' + rel(ic(f)) + '</code>, ' + kb(fs.statSync(ic(f)).size) + ': ' + L.length + ' layers (' + L.map((l) => l.size).join(', ') + ' px, 32-bit PNG layers)' + (f === 'rawe-ceek.ico' ? ', for the Windows desktop app.' : ', for the browser tab.') + '</p>');
}
h.push('<details><summary>manifest-icons.json (paste into the PWA manifest; paths assume the files are copied to <code>icons/</code>)</summary><pre><code>' + esc(fs.readFileSync(ic('manifest-icons.json'), 'utf8')) + '</code></pre></details>');

/* ---------- 2. side profiles ---------- */
h.push('<h2>2. The cars, side profiles for the menu (vector)</h2><p class="mut">Full drawing for the open menu and the weekend card tile (1x = 320 px wide); the small drawing drops the fine detail and the numbers for the folded rail, the day cells and the session rows (1x = 96 px wide). Each car as SVG, then PNG and WebP at 1x, 2x and 3x.</p>');
for (const id of CARS) {
  const sv = path.join(FIN, 'cars', 'svg', id + '.svg'), ss = path.join(FIN, 'cars', 'svg', id + '-small.svg');
  const d = dims(sv), w = 560, hgt = Math.round((w * d[1]) / d[0]);
  const d2 = dims(ss), w2 = 94, h2 = Math.round((w2 * d2[1]) / d2[0]);
  h.push('<h3>' + esc(NAMES[id]) + (id === 'wec51' ? ' (the WEC menu tile)' : '') + '</h3>');
  h.push('<div class="row"><figure class="card">' + svgInline(sv, w, hgt) + '<figcaption><code>' + rel(sv) + '</code></figcaption></figure><figure class="card">' + svgInline(ss, w2, h2) + '<figcaption>' + 'small, at 94 px<br><code>' + path.basename(ss) + '</code></figcaption></figure></div>');
  h.push('<div class="card">' + scales('cars/side', id, 320, Math.round((320 * d[1]) / d[0])) + '<div style="height:10px"></div>' + scales('cars/side-small', id + '-small', 96, Math.round((96 * d2[1]) / d2[0])) + '</div>');
  h.push('<details><summary>Files for ' + id + '</summary>' + table(files('cars/side', new RegExp('^' + id + '@')).concat(files('cars/side-small', new RegExp('^' + id + '-small@')), [sv, ss])) + '</details>');
}

/* ---------- 3. three-quarter views ---------- */
h.push('<h2>3. The cars, three-quarter views for the weekend card header (Blender)</h2><p class="mut">Rendered with the portable Blender ' + esc(times.blender || '4.5') + ', EEVEE, Freestyle outline, from <code>art/blender/final.py</code>; the masters are in <code>art/final/render</code>. 1x = 400 x 200 px. Shown here at 1x size from the 2x file.</p>');
for (const id of CARS) {
  h.push('<h3>' + esc(NAMES[id]) + '</h3><div class="row"><figure class="card"><img src="' + uri(path.join(FIN, 'cars', '3q', id + '-3q@2x.webp')) + '" width="400" height="200" alt="' + esc(NAMES[id]) + ', three-quarter view"><figcaption>render ' + (times[id] !== undefined ? times[id] + ' s' : '') + '</figcaption></figure></div>');
  h.push('<details><summary>All scales and files for ' + id + '</summary><div class="card">' + scales('cars/3q', id + '-3q', 400, 200) + '</div>' + table(files('cars/3q', new RegExp('^' + id + '-3q@')).concat([path.join(FIN, 'render', id + '-3q.png')])) + '</details>');
}

/* ---------- 4. head ---------- */
h.push('<h2>4. The driver head for the floating button</h2><p class="mut">Third fix, the hair only (11 Dec: &quot;art/final/head/variants/head-b-grin.svg - I like this, but the hair should resemble more the one from the 77267 set minifigures&quot;): the grin print is now the head, and the hair piece has the shape of the Leclerc minifigure\'s hair in LEGO set 77267 (Speed Champions Ferrari SF-26 F1 Race Car, the 2027 wave): tousled and wider than the head, two locks flicking out on his right and one on his left, side locks hanging down to the eyes, the parting right of the centre and one fat fringe lock curving down onto the forehead to his right brow, in reddish brown. Drawn flat in the logo\'s language (its silhouette, one darker tone for the recesses, a few form lines, glossy highlights), not the moulding traced. From the second fix (&quot;go for a more lego look&quot;): Charles Leclerc as a plain LEGO-style minifigure: the classic head (a short cylinder with rounded edges, the neck below) in one flat skin colour with one soft plastic highlight; a toy face print (solid black eyes with a small white dot, simple brow strokes, one smile line), no shading, stubble or cheek lines. Leclerc is in a few cues only: that hair piece and his helmet colours on the minifigure torso (Monaco red, a white collar, baby-blue piping, the 16). Flat colours and the logo\'s thin dark outline. 1x = 64 px; the small drawing is for a 40 px button.</p>');
const hv = path.join(FIN, 'head', 'head.svg'), hs = path.join(FIN, 'head', 'head-small.svg');
const chosen = HEADS.VARIANTS[HEADS.CHOSEN];
h.push('<div class="row"><figure class="card">' + svgInline(hv, 220, 220) + '<figcaption>head.svg (vector, print ' + esc(chosen.title) + ')</figcaption></figure><figure class="card">' + svgInline(hs, 96, 96) + '<figcaption>head-small.svg</figcaption></figure>' +
  '<figure class="card"><img src="' + uri(path.join(FIN, 'head', '3d', 'head-3d@3x.webp')) + '" width="220" height="220" alt="3D head"><figcaption>head-3d (Blender, glossy ABS, ' + (times.head !== undefined ? times.head + ' s' : '') + ')</figcaption></figure></div>');
h.push('<h3>The new hair beside the second fix</h3><div class="row"><figure class="card" style="outline:3px solid var(--acc)">' + svgInline(hv, 200, 200) + '<figcaption><b>Now</b>: the hair after set 77267</figcaption></figure><figure class="card">' + svgInline(path.join(FIN, 'head', 'variants', 'head-b-grin-fix2.svg'), 200, 200) + '<figcaption>Second fix: head-b-grin.svg as you picked it<br><code>art/final/head/variants/head-b-grin-fix2.svg</code></figcaption></figure></div>');
h.push('<h3>The face prints</h3><p class="mut">Three prints on the same head, all with the new hair. The marked one (your pick) is in <code>head.svg</code>, <code>head-small.svg</code> and the 3D head; the others are kept in <code>art/final/head/variants</code>. To use another, set <code>CHOSEN</code> in <code>art/final/build/head.cjs</code> to its letter and run the rebuild below.</p><div class="row">' +
  Object.entries(HEADS.VARIANTS).map(([v, d]) => {
    const f = path.join(FIN, 'head', 'variants', 'head-' + v + '-' + d.name + '.svg'), fs2 = path.join(FIN, 'head', 'variants', 'head-' + v + '-' + d.name + '-small.svg');
    const used = v === HEADS.CHOSEN;
    const btn = (file, px) => '<span class="btn" style="width:' + px + 'px;height:' + px + 'px">' + svgInline(file, px, px) + '</span>';
    return '<figure class="card"' + (used ? ' style="outline:3px solid var(--acc)"' : '') + '>' + svgInline(f, 200, 200) +
      '<div class="row" style="justify-content:center">' + btn(f, 64) + btn(fs2, 40) + '</div>' +
      '<figcaption style="max-width:220px;text-align:center"><b>' + esc(d.title) + '</b>' + (used ? ' <span style="color:var(--acc)">(used for head.svg)</span>' : '') + '<br>' + esc(d.text) + '<br><code>' + esc(rel(f)) + '</code></figcaption></figure>';
  }).join('') + '</div>');
h.push('<h3>In the button, at app size</h3><div class="row">' +
  '<figure class="card"><span class="btn" style="width:64px;height:64px"><img src="' + uri(path.join(FIN, 'head', 'svg-raster', 'head@2x.webp')) + '" width="64" height="64" alt="vector head in the button"></span><figcaption>vector, 64 px</figcaption></figure>' +
  '<figure class="card"><span class="btn" style="width:40px;height:40px"><img src="' + uri(path.join(FIN, 'head', 'svg-raster', 'head-small@2x.webp')) + '" width="40" height="40" alt="small vector head in the button"></span><figcaption>vector small, 40 px</figcaption></figure>' +
  '<figure class="card"><span class="btn" style="width:64px;height:64px"><img src="' + uri(path.join(FIN, 'head', '3d', 'head-3d@2x.webp')) + '" width="64" height="64" alt="3D head in the button"></span><figcaption>3D, 64 px</figcaption></figure></div>');
h.push('<div class="card">' + scales('head/svg-raster', 'head', 64, 64) + '<div style="height:8px"></div>' + scales('head/svg-raster', 'head-small', 40, 40) + '<div style="height:8px"></div>' + scales('head/3d', 'head-3d', 64, 64) + '</div>');
h.push('<h3>How the 3D head is made</h3><p class="mut">Blender ' + esc(times.blender || '4.5') + ', from <code>art/final/build/head-3d.py</code>: the head a cylinder with rounded edges at the same scale as the drawing, the stud on top (plain, no logo) under the hair piece, the neck, the torso and arms; the hair one smooth moulded shell with the quiff and the fringe lock; every part glossy ABS (low roughness, a thin clear coat). The face and the suit print are not modelled: <code>head.cjs</code> writes the chosen print alone as <code>art/final/render/head-print.png</code>, and Blender lays it on from the front as a decal, so the 3D face is the vector face.</p>' +
  '<div class="row"><figure class="card" style="background:#C9D2DE"><img src="' + uri(path.join(FIN, 'render', 'head-print.png')) + '" width="200" height="200" alt="the print texture"><figcaption style="color:#203046">head-print.png, the decal (1920 x 1920)</figcaption></figure></div>');
h.push('<details><summary>Head files</summary>' + table(files('head').concat([path.join(FIN, 'render', 'head-3d.png'), path.join(FIN, 'render', 'head-print.png')])) + '</details>');

/* ---------- 5. rebuild and times ---------- */
h.push('<h2>5. Rebuild and render times</h2><p>From the repository root; each render runs through the work-slot heavy lane (<code>aao run --heavy</code>), then <code>aao heavy done</code>.</p>' +
  '<pre><code>node art/final/build/icons.cjs\nnode art/final/build/cars.cjs\nnode art/final/build/head.cjs\nblender.exe -b --factory-startup --python art/blender/final.py -- --out art/final/render --samples 48\nblender.exe -b --factory-startup --python art/final/build/head-3d.py -- --out art/final/render --samples 48\nnode art/final/build/renders.cjs\nnode art/final/build/sheet.cjs</code></pre>' +
  '<table class="ft"><tr><th>Blender subject</th><th>Seconds (48 samples)</th></tr>' + Object.entries(times).filter(([k, v]) => typeof v === 'number').map(([k, v]) => '<tr><td>' + esc(k) + '</td><td>' + v + '</td></tr>').join('') + '</table><p class="mut">' + esc(times.note || '') + '</p>');
h.push('<p class="mut">Total: ' + all.length + ' files under art/final.</p>');
h.push('</main><script>document.querySelectorAll(".tog button").forEach(function(b){b.addEventListener("click",function(){document.body.className="bgs "+b.getAttribute("data-bg");});});</script></body></html>');

const html = h.join('\n');
if (/[\u2013\u2014]/.test(html)) throw new Error('em or en dash in the page');
fs.writeFileSync(OUT, html, 'utf8');
console.log('sheet', rel(OUT), Math.round(html.length / 1024) + ' KB');
