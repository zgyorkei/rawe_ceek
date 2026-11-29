"""Builds art/proposals/RW.ART.PROPOSALS.html: the choice page for the art proposals, self-contained.

python art/blender/build_page.py art/proposals      (any Python 3; Blender's bundled one will do)

Every render (renders/*.webp) and icon (icons/*.svg) is inlined once, as a data URI in a JS map, so the page opens
complete from anywhere, also after the worktree it was made in is gone.
"""
import base64
import json
import os
import sys

PAGE = r'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rawe Ceek: art proposals (RW.ART.PROPOSALS)</title>
<style>
:root { --bg:#f6f5f2; --panel:#fff; --ink:#1d1f23; --muted:#5d6068; --line:#dcd9d2; --accent:#b3261e; --pill:#efede8; }
@media (prefers-color-scheme: dark) {
  :root { --bg:#16171a; --panel:#1f2125; --ink:#e9e7e3; --muted:#a3a6ad; --line:#34363c; --accent:#ff6b5e; --pill:#2a2c31; }
}
* { box-sizing:border-box; }
body { margin:0; background:var(--bg); color:var(--ink); font:15px/1.5 "Segoe UI", system-ui, sans-serif; }
main { max-width:1180px; margin:0 auto; padding:24px 20px 80px; }
h1 { font-size:26px; margin:0 0 4px; }
h2 { font-size:20px; margin:0 0 6px; }
h3 { font-size:16px; margin:0 0 4px; }
p { margin:6px 0; }
.muted { color:var(--muted); }
.notice { border-left:4px solid var(--accent); padding:8px 12px; background:var(--panel); margin:14px 0; }
section.q { background:var(--panel); border:1px solid var(--line); border-radius:14px; padding:18px 18px 16px; margin:22px 0; }
.qnum { color:var(--accent); font-weight:700; margin-right:6px; }
.cards { display:grid; gap:14px; margin:12px 0; }
.cards.two { grid-template-columns:repeat(auto-fit, minmax(500px, 1fr)); }
.cards.four { grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); }
.card { border:1px solid var(--line); border-radius:12px; padding:12px; background:var(--bg); }
.card.sel { outline:3px solid var(--accent); outline-offset:-1px; }
.iconrow { display:flex; flex-wrap:wrap; gap:18px; align-items:flex-end; }
.iconrow figure { margin:0; text-align:center; font-size:12px; color:var(--muted); }
.iconrow img { display:block; margin:0 auto 4px; }
.big { width:512px; max-width:100%; height:auto; }
.mask-c { border-radius:50%; }
.mask-s { border-radius:28%; }
.render { width:100%; height:auto; display:block; }
.lookhead { display:flex; gap:10px; align-items:center; }
.lookhead img { width:150px; height:150px; }
.strip { display:flex; flex-wrap:wrap; gap:6px; margin-top:8px; }
.strip figure { margin:0; width:132px; text-align:center; font-size:11px; color:var(--muted); }
.strip img { width:132px; height:auto; display:block; }
.choices { display:flex; flex-wrap:wrap; gap:8px; margin:12px 0 8px; }
.choices label { display:inline-flex; align-items:center; gap:6px; padding:7px 12px; border-radius:999px; background:var(--pill); border:1px solid var(--line); cursor:pointer; }
.choices input { accent-color:var(--accent); }
textarea { width:100%; min-height:62px; padding:8px 10px; border-radius:10px; border:1px solid var(--line); background:var(--bg); color:var(--ink); font:inherit; }
.clabel { font-size:13px; color:var(--muted); margin-top:6px; display:block; }
.sw { display:inline-block; width:14px; height:14px; border-radius:4px; vertical-align:-2px; border:1px solid rgba(0,0,0,.25); margin-right:2px; }
.finish { background:var(--panel); border:1px solid var(--line); border-radius:14px; padding:18px; margin:22px 0; }
button { font:inherit; padding:9px 16px; border-radius:10px; border:1px solid var(--line); background:var(--pill); color:var(--ink); cursor:pointer; margin-right:8px; }
button.primary { background:var(--accent); border-color:var(--accent); color:#fff; }
.status { margin-left:6px; color:var(--muted); }
pre#preview { white-space:pre-wrap; background:var(--bg); border:1px solid var(--line); border-radius:10px; padding:10px; font-size:13px; }

/* the in-app menu preview */
.mock-wrap { display:flex; flex-wrap:wrap; gap:22px; justify-content:center; }
.phone { --tile:#15171b; --tink:#fff; --scrim:linear-gradient(180deg, rgba(0,0,0,0) 35%, rgba(0,0,0,.62) 100%); --pbg:#0f1013; --pink:#eceae6;
  width:340px; border-radius:30px; padding:16px 14px 22px; background:var(--pbg); color:var(--pink); position:relative; box-shadow:0 10px 30px rgba(0,0,0,.25); }
.phone.light { --tile:#ffffff; --tink:#1d1f23; --scrim:linear-gradient(180deg, rgba(255,255,255,0) 35%, rgba(255,255,255,.78) 100%); --pbg:#f4f1ec; --pink:#1d1f23; }
.ptop { display:flex; align-items:center; gap:8px; font-weight:700; margin:2px 4px 10px; }
.ptop img { width:30px; height:30px; border-radius:8px; }
.ptop small { font-weight:400; opacity:.65; margin-left:auto; }
.tiles { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
.tile { position:relative; aspect-ratio:16/11; border-radius:16px; overflow:hidden; background:var(--tile); }
.tile .duo { position:absolute; inset:0; opacity:.32;
  background:radial-gradient(110% 90% at 18% 12%, var(--d1) 0, transparent 62%),
             repeating-linear-gradient(112deg, var(--d2) 0 16px, var(--d1) 16px 19px, var(--d2) 19px 44px); }
.tile .scrim { position:absolute; inset:0; background:var(--scrim); }
.tile img { position:absolute; left:3%; width:94%; bottom:16%; height:auto; filter:drop-shadow(0 5px 5px rgba(0,0,0,.45)); }
.tile .name { position:absolute; left:10px; bottom:6px; color:var(--tink); font-weight:700; font-size:13px; }
.fab { position:absolute; right:16px; bottom:-14px; width:68px; height:68px; border-radius:50%; overflow:hidden;
  background:radial-gradient(circle at 50% 35%, #ffffff, #d9dde3); border:3px solid #CE1126; box-shadow:0 6px 16px rgba(0,0,0,.4); }
.fab img { width:118%; height:118%; margin:-2% 0 0 -9%; object-fit:cover; object-position:50% 18%; }
.mocknote { text-align:center; font-size:13px; color:var(--muted); margin-top:26px; }
</style>
</head>
<body>
<main>
<h1>Rawe Ceek: art proposals</h1>
<p class="muted">RW.ART.PROPOSALS. Pick one option in each question; every comment box is optional. Then copy or save your answers at the end and paste them back. Your picks are kept in this browser until you send them.</p>
<div class="notice">Fan-made and unofficial. Brick-style art drawn for this app: colours, shapes and numbers only, with no team, series or toy-maker logos or wordmarks. The cars and heads are Blender renders (Eevee, 24 samples); the icons are SVG.</div>
<div class="notice"><b>The brick cars are superseded.</b> You said on 26 Nov that the cars should look like the real cars, as drawings, not Lego. A separate item (RW.CARS.DESIGN) draws four styles of the real cars in SVG next. The brick cars stay on this page only to show the colours and the WEC tile choice: your answers to questions 3, 4 and 5 carry over to those drawings. Question 2 now picks the look of Charles's head for the floating button.</div>

<section class="q" id="menu">
  <h2>In the app: the series menu with your current picks</h2>
  <p class="muted">Updates as you choose below (look A until you pick a look). The tile pictures sit on faded duotone backgrounds at about 32 percent with a scrim, as the app's pictures will (D7); the floating button is the head render. Light and dark themes side by side.</p>
  <div class="mock-wrap">
    <div class="phone light" data-phone></div>
    <div class="phone" data-phone></div>
  </div>
  <p class="mocknote">The backgrounds here are abstract stand-ins for the faded pictures; the corner pictures are a separate item (RW.CORNERS.REVIEW). The brick cars in the tiles will be replaced by the drawn cars of RW.CARS.DESIGN.</p>
</section>

<section class="q" data-q="icon">
  <h2><span class="qnum">1</span>Which app icon?</h2>
  <p class="muted">A stylized helmet in Charles Leclerc's colours: red dome over white, the baby-blue line at the visor, a dark visor. Each is shown at 512, 192 and 48 px (the 48 px file is a simpler drawing, without the number), and as the maskable icon under a round and a rounded-square mask, as phones crop it.</p>
  <div class="cards" id="iconcards"></div>
  <div class="choices" data-name="icon"></div>
  <label class="clabel" for="c-icon">Comment on the icon (optional)</label>
  <textarea id="c-icon" data-comment="icon"></textarea>
</section>

<section class="q" data-q="look">
  <h2><span class="qnum">2</span>Which look for Charles's head (the floating button)?</h2>
  <p class="muted">Four ways to build the brick-style head. Pick by the head on the right of each card: it becomes the floating button. The cars beside it are the superseded brick cars, kept only as a record of each look.</p>
  <div class="cards two" id="lookcards"></div>
  <div class="choices" data-name="look"></div>
  <label class="clabel" for="c-look">Comment on the look (optional)</label>
  <textarea id="c-look" data-comment="look"></textarea>
</section>

<section class="q" data-q="f2f3">
  <h2><span class="qnum">3</span>F2 and F3 colours: keep your answer?</h2>
  <p class="muted">You answered F2 blue and F3 orange. Here they are next to the research's other options, in the look you picked (A until you pick). Shown in the menu preview above. The colours carry over to the drawn cars of RW.CARS.DESIGN.</p>
  <div class="cards four">
    <div class="card"><h3>F2 blue</h3><p class="muted"><span class="sw" style="background:#1C5FD8"></span>#1C5FD8, white and black</p><img class="render" data-img="{look}-f2" alt="F2 car in blue"></div>
    <div class="card"><h3>F2 red (Prema-style)</h3><p class="muted"><span class="sw" style="background:#D50032"></span>#D50032, white and black</p><img class="render" data-img="{look}-f2alt" alt="F2 car in red"></div>
    <div class="card"><h3>F3 orange</h3><p class="muted"><span class="sw" style="background:#FF7A00"></span>#FF7A00, black</p><img class="render" data-img="{look}-f3" alt="F3 car in orange"></div>
    <div class="card"><h3>F3 black with red (ART-style)</h3><p class="muted"><span class="sw" style="background:#1C1C1E"></span>#1C1C1E with <span class="sw" style="background:#E10600"></span>#E10600</p><img class="render" data-img="{look}-f3alt" alt="F3 car in black and red"></div>
  </div>
  <div class="choices" data-name="f2f3"></div>
  <label class="clabel" for="c-f2f3">Comment on the F2 and F3 colours (optional)</label>
  <textarea id="c-f2f3" data-comment="f2f3"></textarea>
</section>

<section class="q" data-q="fe">
  <h2><span class="qnum">4</span>Formula E: which colour for the GEN4 car?</h2>
  <p class="muted">Formula E is the sixth series. The car is the current GEN4 shape (from season 13, 2026-27): a wide nose, a full-width front wing, pods ahead of the front wheels, guards behind the rear wheels and a big rear wing. It has no team tie-in here, so its colour is a free choice: each look came with one, or pick one for every look. Shown in the look you picked (A until you pick). The colour carries over to the drawn Formula E car of RW.CARS.DESIGN.</p>
  <div class="cards four">
    <div class="card"><h3>Cyan (comes with look A)</h3><p class="muted"><span class="sw" style="background:#00B8D9"></span>#00B8D9 with black and white</p><img class="render" data-img="{look}-fe-A" alt="Formula E car in cyan"></div>
    <div class="card"><h3>Violet (comes with look B)</h3><p class="muted"><span class="sw" style="background:#7A3CF0"></span>#7A3CF0 with white and black</p><img class="render" data-img="{look}-fe-B" alt="Formula E car in violet"></div>
    <div class="card"><h3>Lime (comes with look C)</h3><p class="muted"><span class="sw" style="background:#7BD13A"></span>#7BD13A with black and white</p><img class="render" data-img="{look}-fe-C" alt="Formula E car in lime"></div>
    <div class="card"><h3>White (comes with look D)</h3><p class="muted"><span class="sw" style="background:#F4F4F4"></span>white with black and <span class="sw" style="background:#00B8D9"></span>cyan</p><img class="render" data-img="{look}-fe-D" alt="Formula E car in white"></div>
  </div>
  <div class="choices" data-name="fe"></div>
  <label class="clabel" for="c-fe">Comment on the Formula E car (optional)</label>
  <textarea id="c-fe" data-comment="fe"></textarea>
</section>

<section class="q" data-q="wec">
  <h2><span class="qnum">5</span>WEC menu tile: one car or both?</h2>
  <p class="muted">The 499P-style hypercar in gloss red with the yellow arrow to the rear wing, the double yellow stripe round the cabin and white door numbers. In the look you picked (A until you pick). The answer carries over to the drawn WEC tile of RW.CARS.DESIGN.</p>
  <div class="cards four">
    <div class="card"><h3>Both, #50 and #51</h3><img class="render" data-img="{look}-wecpair" alt="Both hypercars"></div>
    <div class="card"><h3>One car, #50</h3><img class="render" data-img="{look}-wec50" alt="Hypercar number 50"></div>
    <div class="card"><h3>One car, #51</h3><img class="render" data-img="{look}-wec51" alt="Hypercar number 51"></div>
  </div>
  <div class="choices" data-name="wec"></div>
  <label class="clabel" for="c-wec">Comment on the WEC tile (optional)</label>
  <textarea id="c-wec" data-comment="wec"></textarea>
</section>

<section class="finish">
  <h2>Additional comments</h2>
  <label class="clabel" for="c-extra">Anything else about the art (optional)</label>
  <textarea id="c-extra" data-comment="extra" style="min-height:90px"></textarea>
  <p style="margin-top:14px">
    <button class="primary" id="copy">Copy answers</button><button id="save">Save as a text file</button><span class="status" id="status"></span>
  </p>
  <details><summary>What gets copied</summary><pre id="preview"></pre></details>
</section>
</main>

<script>
(function () {
  var IMG = __IMAGES__;
  var KEY = 'rw-art-proposals-v1';
  var Q = [
    { id:'icon', title:'App icon', options:[
      ['1', 'Icon 1: classic profile', 'Side view: red dome over white, the baby-blue visor line, a rear spoiler and 16 on the side, on dark navy.'],
      ['2', 'Icon 2: glossy three-quarter', 'Turned towards you with a big gloss highlight and a red chin stripe, 16 on the side, on baby blue.'],
      ['3', 'Icon 3: white emblem', 'Flat front view in the white Monaco one-off colours with red accents and a red 16, on deep red.'],
      ['4', 'Icon 4: brick helmet', 'A brick-style helmet with a stud on top and a visor slot, 16 on the red, on charcoal.'] ] },
    { id:'look', title:'Look of the head', options:[
      ['A', 'Look A: classic brick-built', 'Studs on every top, stepped slopes, small crisp bevels, grey rims. The closest to a real brick set.'],
      ['B', 'Look B: smooth toy', 'Rounded, no studs, a glossy coat, white rims. Soft, and quiet behind text.'],
      ['C', 'Look C: chunky', 'Big studs, short and tall, oversized wheels with rims in the car colour. Playful and readable at small sizes.'],
      ['D', 'Look D: detailed set', 'Fine bevels, studs only where they count, spoked rims with coloured tyre bands, more decals (16 on the suit, a grin).'] ] },
    { id:'f2f3', title:'F2 and F3 colours', def:'keep', options:[
      ['keep', 'Keep F2 blue and F3 orange'],
      ['f2red', 'F2 red (Prema-style), F3 orange'],
      ['f3black', 'F2 blue, F3 black with red (ART-style)'],
      ['both', 'F2 red and F3 black with red'] ] },
    { id:'fe', title:'Formula E colour', def:'look', options:[
      ['look', 'The colour that comes with my look'],
      ['A', 'Cyan for every look'],
      ['B', 'Violet for every look'],
      ['C', 'Lime for every look'],
      ['D', 'White for every look'] ] },
    { id:'wec', title:'WEC menu tile', options:[
      ['both', 'Both cars, #50 and #51'],
      ['50', 'One car, #50'],
      ['51', 'One car, #51'] ] }
  ];
  var state = { pick:{}, comment:{} };
  try { var saved = JSON.parse(localStorage.getItem(KEY) || 'null'); if (saved && saved.pick) state = saved; } catch (e) {}
  Q.forEach(function (q) { if (!state.pick[q.id] && q.def) state.pick[q.id] = q.def; });
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in attrs || {}) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }
  function q(id) { return Q.filter(function (x) { return x.id === id; })[0]; }

  // icon cards
  var ic = document.getElementById('iconcards');
  q('icon').options.forEach(function (o) {
    var n = o[0], c = el('div', { 'class':'card', 'data-card':'icon:' + n });
    c.appendChild(el('h3', {}, o[1]));
    c.appendChild(el('p', { 'class':'muted' }, o[2]));
    var row = el('div', { 'class':'iconrow' });
    row.innerHTML = '<figure><img class="big" width="512" height="512" data-img="icon-' + n + '" alt=""><span>512</span></figure>' +
      '<figure><img width="192" height="192" data-img="icon-' + n + '" alt=""><span>192</span></figure>' +
      '<figure><img width="48" height="48" data-img="icon-' + n + '-48" alt=""><span>48</span></figure>' +
      '<figure><img class="mask-c" width="192" height="192" data-img="icon-' + n + '-maskable" alt=""><span>maskable, round</span></figure>' +
      '<figure><img class="mask-s" width="128" height="128" data-img="icon-' + n + '-maskable" alt=""><span>maskable, rounded square</span></figure>' +
      '<figure><img class="mask-c" width="48" height="48" data-img="icon-' + n + '-maskable" alt=""><span>maskable 48</span></figure>';
    c.appendChild(row);
    ic.appendChild(c);
  });

  // look cards
  var lc = document.getElementById('lookcards');
  q('look').options.forEach(function (o) {
    var k = o[0], c = el('div', { 'class':'card', 'data-card':'look:' + k });
    c.appendChild(el('h3', {}, o[1]));
    c.appendChild(el('p', { 'class':'muted' }, o[2]));
    var top = el('div', { 'class':'lookhead' });
    top.innerHTML = '<img class="render" style="flex:1;min-width:0" data-img="' + k + '-f1" alt="F1 car, look ' + k + '"><img data-img="' + k + '-head" alt="Head, look ' + k + '">';
    c.appendChild(top);
    var strip = el('div', { 'class':'strip' });
    [['fe-' + k, 'Formula E'], ['f2', 'F2'], ['f3', 'F3'], ['f1a', 'F1 Academy'], ['wec50', 'WEC #50'], ['wec51', 'WEC #51']].forEach(function (s) {
      strip.innerHTML += '<figure><img data-img="' + k + '-' + s[0] + '" alt=""><span>' + s[1] + '</span></figure>';
    });
    c.appendChild(strip);
    lc.appendChild(c);
  });

  // radio pills
  Q.forEach(function (qq) {
    var box = document.querySelector('.choices[data-name="' + qq.id + '"]');
    qq.options.forEach(function (o) {
      var lab = el('label');
      var inp = el('input', { type:'radio', name:qq.id, value:o[0] });
      if (state.pick[qq.id] === o[0]) inp.checked = true;
      inp.addEventListener('change', function () { state.pick[qq.id] = o[0]; save(); refresh(); });
      lab.appendChild(inp); lab.appendChild(document.createTextNode(o[1]));
      box.appendChild(lab);
    });
  });
  document.querySelectorAll('[data-comment]').forEach(function (t) {
    t.value = state.comment[t.dataset.comment] || '';
    t.addEventListener('input', function () { state.comment[t.dataset.comment] = t.value; save(); refresh(); });
  });

  // the phone mocks
  var SERIES = [
    ['F1', function (s) { return s.look + '-f1'; }, '#D40000', '#2A0606'],
    ['F2', function (s) { return s.look + '-' + (s.f2red ? 'f2alt' : 'f2'); }, function (s) { return s.f2red ? '#D50032' : '#1C5FD8'; }, '#08142E'],
    ['F3', function (s) { return s.look + '-' + (s.f3black ? 'f3alt' : 'f3'); }, function (s) { return s.f3black ? '#E10600' : '#FF7A00'; }, function (s) { return s.f3black ? '#1C1C1E' : '#2E1600'; }],
    ['F1 Academy', function (s) { return s.look + '-f1a'; }, '#FFD500', '#F0589B'],
    ['WEC', function (s) { return s.look + '-wec' + s.wec; }, '#D40000', '#FFD500'],
    ['Formula E', function (s) { return s.look + '-fe-' + s.fe; }, function (s) { return { A:'#00B8D9', B:'#7A3CF0', C:'#7BD13A', D:'#9FB4C8' }[s.fe]; }, '#0B1D2A']
  ];
  function val(v, s) { return typeof v === 'function' ? v(s) : v; }
  function cur() {
    var p = state.pick, look = p.look || 'A', f = p.f2f3 || 'keep';
    return { look:look, icon:p.icon || '1', f2red:f === 'f2red' || f === 'both', f3black:f === 'f3black' || f === 'both',
             fe:(p.fe && p.fe !== 'look') ? p.fe : look, wec:p.wec === '50' ? '50' : p.wec === '51' ? '51' : 'pair' };
  }
  function paintPhones(s) {
    document.querySelectorAll('[data-phone]').forEach(function (ph) {
      var h = '<div class="ptop"><img src="' + IMG['icon-' + s.icon + '-maskable'] + '" alt="">Rawe Ceek<small>Series</small></div><div class="tiles">';
      SERIES.forEach(function (t) {
        h += '<div class="tile" style="--d1:' + val(t[2], s) + ';--d2:' + val(t[3], s) + '"><div class="duo"></div><div class="scrim"></div>' +
             '<img src="' + (IMG[t[1](s)] || '') + '" alt=""><span class="name">' + t[0] + '</span></div>';
      });
      h += '</div><div class="fab" title="Charles"><img src="' + IMG[s.look + '-head'] + '" alt="Floating button: the head"></div>';
      ph.innerHTML = h;
    });
  }

  function label(qq, v) { var o = qq.options.filter(function (x) { return x[0] === v; })[0]; return o ? o[1] : '(not chosen)'; }
  function buildText() {
    var lines = ['RW.ART.PROPOSALS answers, ' + new Date().toLocaleDateString('sv-SE'), ''];
    Q.forEach(function (qq, i) {
      lines.push((i + 1) + '. ' + qq.title + ': ' + label(qq, state.pick[qq.id]));
      var c = (state.comment[qq.id] || '').trim();
      lines.push('   Comment: ' + (c ? c.replace(/\n/g, '\n   ') : '(none)'));
      lines.push('');
    });
    lines.push('ADDITIONAL COMMENTS');
    lines.push((state.comment.extra || '').trim() || '(none)');
    return lines.join('\n');
  }

  function refresh() {
    var s = cur();
    document.querySelectorAll('[data-img]').forEach(function (im) {
      var k = im.dataset.img.replace('{look}', s.look);
      if (IMG[k] && im.getAttribute('src') !== IMG[k]) im.src = IMG[k];
    });
    document.querySelectorAll('[data-card]').forEach(function (c) {
      var p = c.dataset.card.split(':');
      c.classList.toggle('sel', state.pick[p[0]] === p[1]);
    });
    paintPhones(s);
    document.getElementById('preview').textContent = buildText();
  }

  var status = document.getElementById('status'), timer;
  function flash(t) { status.textContent = t; clearTimeout(timer); timer = setTimeout(function () { status.textContent = ''; }, 4000); }
  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t);
    return new Promise(function (ok, no) {
      var ta = el('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? ok() : no(new Error('copy refused')); } catch (e) { no(e); } finally { ta.remove(); }
    });
  }
  document.getElementById('copy').addEventListener('click', function () {
    copyText(buildText()).then(function () { flash('Copied. Paste it back to the agent.'); }, function () { flash('Copy failed: use Save, or select the text under "What gets copied".'); });
  });
  document.getElementById('save').addEventListener('click', function () {
    var a = el('a', { download:'RW.ART.PROPOSALS-answers-' + new Date().toLocaleDateString('sv-SE') + '.txt' });
    a.href = URL.createObjectURL(new Blob([buildText()], { type:'text/plain;charset=utf-8' }));
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    flash('Saved.');
  });
  refresh();
})();
</script>
</body>
</html>
'''


def main():
    root = sys.argv[1] if len(sys.argv) > 1 else 'art/proposals'
    images = {}
    rd = os.path.join(root, 'renders')
    for name in sorted(os.listdir(rd)):
        if name.endswith('.webp'):
            with open(os.path.join(rd, name), 'rb') as f:
                images[name[:-5]] = 'data:image/webp;base64,' + base64.b64encode(f.read()).decode('ascii')
    idir = os.path.join(root, 'icons')
    for name in sorted(os.listdir(idir)):
        if name.endswith('.svg'):
            with open(os.path.join(idir, name), 'rb') as f:
                images[name[:-4]] = 'data:image/svg+xml;base64,' + base64.b64encode(f.read()).decode('ascii')
    html = PAGE.replace('__IMAGES__', json.dumps(images, separators=(',', ':')))
    bad = [ch for ch in (chr(0x2013), chr(0x2014)) if ch in html]
    if bad:
        raise SystemExit('the page holds an en or em dash')
    out = os.path.join(root, 'RW.ART.PROPOSALS.html')
    with open(out, 'w', encoding='utf-8', newline='\n') as f:
        f.write(html)
    print('PAGE %s %d images %.0f KB' % (out, len(images), len(html) / 1024.0))


if __name__ == '__main__':
    main()
