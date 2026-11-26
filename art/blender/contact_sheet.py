"""Contact sheets of the proposal renders, for reviewing them at a glance (not part of the app).

blender.exe -b --factory-startup --python art/blender/contact_sheet.py -- --renders art/proposals/renders --out <dir>

One PNG per look (<look>-sheet.png): every subject at half size, on a mid grey, in a 3-column grid.
"""
import argparse
import os
import sys

import bpy
import numpy as np

SUBJECTS = ['head', 'f1', 'fe-A', 'fe-B', 'fe-C', 'fe-D', 'f2', 'f2alt', 'f3', 'f3alt', 'f1a', 'wec50', 'wec51', 'wecpair']


def load(path):
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    return px.reshape(h, w, 4)


def half(a):
    h, w = a.shape[0] // 2 * 2, a.shape[1] // 2 * 2
    a = a[:h, :w]
    return (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4.0


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument('--renders', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--looks', default='A,B,C,D')
    a = ap.parse_args(argv)
    os.makedirs(a.out, exist_ok=True)
    cw, ch, cols = 360, 203, 3
    rows = (len(SUBJECTS) + cols - 1) // cols
    for lk in a.looks.split(','):
        sheet = np.empty((rows * ch, cols * cw, 4), dtype=np.float32)
        sheet[:] = (0.42, 0.42, 0.44, 1.0)
        for i, s in enumerate(SUBJECTS):
            p = os.path.abspath(os.path.join(a.renders, '%s-%s.webp' % (lk, s)))
            if not os.path.exists(p):
                continue
            im = half(load(p))
            ih, iw = min(im.shape[0], ch), min(im.shape[1], cw)
            im = im[:ih, :iw]
            r, c = rows - 1 - i // cols, i % cols   # image rows run bottom up
            y0, x0 = r * ch + (ch - ih) // 2, c * cw + (cw - iw) // 2
            cell = sheet[y0:y0 + ih, x0:x0 + iw]
            al = im[:, :, 3:4]
            cell[:, :, :3] = im[:, :, :3] * al + cell[:, :, :3] * (1.0 - al)
        out = bpy.data.images.new('sheet', cols * cw, rows * ch, alpha=True)
        out.pixels.foreach_set(sheet.ravel())
        out.filepath_raw = os.path.abspath(os.path.join(a.out, '%s-sheet.png' % lk))
        out.file_format = 'PNG'
        out.save()
        print('SHEET', out.filepath_raw, flush=True)


main()
