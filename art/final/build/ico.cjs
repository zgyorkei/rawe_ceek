/* RW.ART.FINAL: writes a Windows .ico from PNG layers (PNG-compressed entries, read by Windows Vista and later,
   by browsers and by electron-builder). layers: [{ size, png: Buffer }] */
'use strict';
const fs = require('fs');

function writeIco(file, layers) {
  const n = layers.length;
  const head = Buffer.alloc(6 + 16 * n);
  head.writeUInt16LE(0, 0);   // reserved
  head.writeUInt16LE(1, 2);   // type 1: icon
  head.writeUInt16LE(n, 4);
  let off = head.length;
  layers.forEach((l, i) => {
    const e = 6 + 16 * i;
    if (l.png.readUInt32BE(0) !== 0x89504e47) throw new Error('layer ' + l.size + ' is not a PNG');
    const w = l.png.readUInt32BE(16), h = l.png.readUInt32BE(20);
    if (w !== l.size || h !== l.size) throw new Error('layer ' + l.size + ' is ' + w + 'x' + h);
    head.writeUInt8(l.size >= 256 ? 0 : l.size, e);
    head.writeUInt8(l.size >= 256 ? 0 : l.size, e + 1);
    head.writeUInt8(0, e + 2);           // no palette
    head.writeUInt8(0, e + 3);
    head.writeUInt16LE(1, e + 4);        // planes
    head.writeUInt16LE(32, e + 6);       // bits per pixel
    head.writeUInt32LE(l.png.length, e + 8);
    head.writeUInt32LE(off, e + 12);
    off += l.png.length;
  });
  fs.writeFileSync(file, Buffer.concat([head, ...layers.map((l) => l.png)]));
  return file;
}

/* reads the directory back: [{ size, bytes }] (for the contact sheet and the checks) */
function readIco(file) {
  const b = fs.readFileSync(file);
  const n = b.readUInt16LE(4), out = [];
  for (let i = 0; i < n; i++) {
    const e = 6 + 16 * i;
    out.push({ size: b.readUInt8(e) || 256, bytes: b.readUInt32LE(e + 8), offset: b.readUInt32LE(e + 12) });
  }
  return out;
}

module.exports = { writeIco, readIco };
