"""RW.ART.PROPOSALS: four brick-style looks for the series cars and the floating-button head.

Run headless with the portable Blender 4.5 (from the repository root):

  blender.exe -b --factory-startup --python art/blender/proposals.py -- --out art/proposals/renders
      [--looks A,B,C,D] [--subjects head,f1,fe,...] [--samples 24] [--review <dir for PNG copies>]

Looks: A classic brick-built (studs, stepped slopes), B smooth toy (rounded, glossy, no studs),
C chunky (big studs, tall body, big wheels), D detailed set (tiles, slopes, small studs, extra parts).
Subjects: head (the driver figure for the floating button), f1 (Ferrari colours, #16), fe (Formula E GEN4,
the look's own colour), f2 / f2alt, f3 / f3alt, f1a (LEGO Racing #32 colours), wec50 / wec51 / wecpair
(the 499P #50 and #51).

Colours, shapes and numbers only: no logos, no wordmarks, no lettering on the studs.
"""
import argparse
import math
import os
import sys
import time

import bmesh
import bpy
from mathutils import Matrix, Vector


# ------------------------------------------------------------------ colours

def _lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgba(hexcol):
    h = hexcol.lstrip('#')
    return tuple(_lin(int(h[i:i + 2], 16) / 255.0) for i in (0, 2, 4)) + (1.0,)


BLACK = '#1E1F22'
TYRE = '#18181A'
WHITE = '#F4F4F4'
RED = '#D40000'          # Ferrari gloss red (RW.RESEARCH section 8)
YELLOW = '#FFD500'       # Giallo Modena
GLASS = '#1D2733'
HELMET_RED = '#CE1126'   # Monaco red, the driver's helmet
VISOR = '#14161A'

SKIN = '#F1C29A'
HAIR = '#3B2618'
BROW = '#2A1A10'
EYE = '#141518'
MOUTH = '#4A211C'
BLUSH = '#EE9A92'


# ------------------------------------------------------------------ looks

class Look:
    def __init__(self, key, name, **kw):
        self.key = key
        self.name = name
        self.bevel = kw.get('bevel', 0.04)
        self.seg = kw.get('seg', 2)
        self.studs = kw.get('studs', 'all')          # all | some | none
        self.stud_r = kw.get('stud_r', 0.3)
        self.stud_h = kw.get('stud_h', 0.2)
        self.stud_pitch = kw.get('stud_pitch', 1.0)
        self.split = kw.get('split', 0)              # seam every n units along the length
        self.stepped = kw.get('stepped', False)      # slopes built as stepped plates
        self.rough = kw.get('rough', 0.3)
        self.coat = kw.get('coat', 0.0)
        self.sx, self.sy, self.sz = kw.get('scale', (1.0, 1.0, 1.0))
        self.ws = kw.get('ws', 1.0)                  # wheel size factor
        self.rim = kw.get('rim', 'grey')
        self.detail = kw.get('detail', False)
        self.tube_r = kw.get('tube_r', 1.0)
        self.text_extrude = kw.get('text_extrude', 0.02)


LOOKS = {
    'A': Look('A', 'Classic brick-built', bevel=0.035, seg=2, studs='all', stud_r=0.3, stud_h=0.2,
              stud_pitch=1.0, split=4, stepped=True, rough=0.32, rim='grey'),
    'B': Look('B', 'Smooth toy', bevel=0.32, seg=6, studs='none', rough=0.12, coat=0.6, rim='white',
              tube_r=1.35, text_extrude=0.015),
    'C': Look('C', 'Chunky', bevel=0.16, seg=4, studs='all', stud_r=0.48, stud_h=0.34, stud_pitch=1.7,
              rough=0.42, scale=(0.86, 1.0, 1.18), ws=1.18, rim='livery', tube_r=1.6, text_extrude=0.04),
    'D': Look('D', 'Detailed set', bevel=0.022, seg=2, studs='some', stud_r=0.3, stud_h=0.2,
              stud_pitch=1.0, split=2, rough=0.22, rim='metal', detail=True),
}

RIMS = {'grey': '#9DA2A6', 'white': '#F2F2F2', 'metal': '#BFC4C9'}
HUBS = {'A': '#6C7074', 'B': '#D6D6D6', 'C': WHITE, 'D': '#2A2B2E'}


# ------------------------------------------------------------------ scene helpers

MATS = {}


def material(hexcol, L, kind='plastic'):
    key = (hexcol, L.key, kind)
    if key in MATS:
        return MATS[key]
    m = bpy.data.materials.new('%s-%s-%s' % (kind, hexcol, L.key))
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = rgba(hexcol)
    rough = L.rough
    if kind == 'rubber':
        rough = 0.45 if L.key == 'B' else 0.68
    elif kind == 'glass':
        rough = 0.04
    elif kind == 'metal':
        bsdf.inputs['Metallic'].default_value = 0.9
        rough = 0.24
    elif kind == 'light':
        bsdf.inputs['Emission Color'].default_value = rgba(hexcol)
        bsdf.inputs['Emission Strength'].default_value = 2.5
    bsdf.inputs['Roughness'].default_value = rough
    if L.coat and kind in ('plastic', 'glass'):
        bsdf.inputs['Coat Weight'].default_value = L.coat
        bsdf.inputs['Coat Roughness'].default_value = 0.05
    MATS[key] = m
    return m


def link(ob, parent=None):
    bpy.context.scene.collection.objects.link(ob)
    if parent is not None:
        ob.parent = parent
    return ob


def mesh_object(name, bm, mat, parent=None, smooth=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.materials.append(mat)
    return link(bpy.data.objects.new(name, me), parent)


def add_bevel(ob, width, seg, angle=35.0):
    if width <= 0.0005:
        return
    md = ob.modifiers.new('Bevel', 'BEVEL')
    md.width = width
    md.segments = seg
    md.limit_method = 'ANGLE'
    md.angle_limit = math.radians(angle)
    md.harden_normals = True


def bm_prism_xz(poly, y0, y1):
    """A side-view polygon (x, z) extruded across y0..y1."""
    bm = bmesh.new()
    a = [bm.verts.new((x, y0, z)) for x, z in poly]
    b = [bm.verts.new((x, y1, z)) for x, z in poly]
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    n = len(poly)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def bm_cylinder(r, depth, seg=40, matrix=None, bm=None):
    bm = bm or bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r, radius2=r,
                          depth=depth, matrix=matrix if matrix is not None else Matrix())
    return bm


def bm_torus(R, r, M, segs=48, rings=10):
    bm = bmesh.new()
    grid = []
    for i in range(segs):
        u = 2 * math.pi * i / segs
        row = []
        for j in range(rings):
            v = 2 * math.pi * j / rings
            p = Vector(((R + r * math.cos(v)) * math.cos(u), (R + r * math.cos(v)) * math.sin(u), r * math.sin(v)))
            row.append(bm.verts.new(M @ p))
        grid.append(row)
    for i in range(segs):
        for j in range(rings):
            i2, j2 = (i + 1) % segs, (j + 1) % rings
            bm.faces.new((grid[i][j], grid[i2][j], grid[i2][j2], grid[i][j2]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return bm


def ellipsoid(loc, scale, rot_deg, hexcol, L, kind='plastic', parent=None, seg=32):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=1.0)
    ob = mesh_object('ell', bm, material(hexcol, L, kind), parent)
    ob.location = loc
    ob.scale = scale
    ob.rotation_euler = [math.radians(a) for a in rot_deg]
    return ob


def cylinder(loc, r, depth, hexcol, L, rot_deg=(0, 0, 0), seg=48, bevel=0.0, bseg=3, kind='plastic', parent=None):
    ob = mesh_object('cyl', bm_cylinder(r, depth, seg), material(hexcol, L, kind), parent)
    ob.location = loc
    ob.rotation_euler = [math.radians(a) for a in rot_deg]
    add_bevel(ob, bevel, bseg, 30)
    return ob


def rbox(center, size, hexcol, L, bevel=0.0, bseg=4, rot_deg=(0, 0, 0), kind='plastic', parent=None):
    hx, hy, hz = size[0] / 2, size[1] / 2, size[2] / 2
    bm = bm_prism_xz([(-hx, -hz), (hx, -hz), (hx, hz), (-hx, hz)], -hy, hy)
    ob = mesh_object('box', bm, material(hexcol, L, kind), parent)
    ob.location = center
    ob.rotation_euler = [math.radians(a) for a in rot_deg]
    add_bevel(ob, min(bevel, 0.48 * min(size)), bseg, 35)
    return ob


def frustum(bx, by, tx, ty, z0, z1, hexcol, L, bevel=0.1, bseg=4):
    bm = bmesh.new()
    v = [bm.verts.new(p) for p in [(-bx, -by, z0), (bx, -by, z0), (bx, by, z0), (-bx, by, z0),
                                   (-tx, -ty, z1), (tx, -ty, z1), (tx, ty, z1), (-tx, ty, z1)]]
    for f in [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]:
        bm.faces.new([v[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    ob = mesh_object('frustum', bm, material(hexcol, L))
    add_bevel(ob, bevel, bseg, 35)
    return ob


def tube(pts, radius, hexcol, L, parent=None):
    cu = bpy.data.curves.new('tube', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = radius
    cu.bevel_resolution = 4
    cu.use_fill_caps = True
    cu.resolution_u = 16
    sp = cu.splines.new('NURBS')
    sp.points.add(len(pts) - 1)
    for pt, co in zip(sp.points, pts):
        pt.co = (co[0], co[1], co[2], 1.0)
    sp.use_endpoint_u = True
    sp.order_u = min(4, len(pts))
    sp.use_smooth = True
    cu.materials.append(material(hexcol, L))
    return link(bpy.data.objects.new('tube', cu), parent)


FONT = []


def font():
    if not FONT:
        for f in (r'C:\Windows\Fonts\arialbd.ttf', r'C:\Windows\Fonts\segoeuib.ttf'):
            if os.path.exists(f):
                FONT.append(bpy.data.fonts.load(f, check_existing=True))
                break
        else:
            FONT.append(None)
    return FONT[0]


def text(body, loc, rot, size, hexcol, L, parent=None):
    cu = bpy.data.curves.new('num', 'FONT')
    cu.body = body
    f = font()
    if f is not None:
        cu.font = f
    cu.size = size
    cu.extrude = L.text_extrude
    cu.align_x = 'CENTER'
    cu.align_y = 'CENTER'
    cu.materials.append(material(hexcol, L))
    ob = link(bpy.data.objects.new('num', cu), parent)
    ob.location = loc
    ob.rotation_euler = rot
    return ob


def clear_scene():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.curves, bpy.data.lights, bpy.data.cameras):
        for d in list(coll):
            if d.users == 0:
                coll.remove(d)


# ------------------------------------------------------------------ the car builder

def top_at(s, x):
    if s['t'] == 'poly' or s['x1'] - s['x0'] < 1e-6:
        return s['zt0']
    t = min(1.0, max(0.0, (x - s['x0']) / (s['x1'] - s['x0'])))
    return s['zt0'] + (s['zt1'] - s['zt0']) * t


class Car:
    """Parts in base units (1 = one stud pitch), x forward, y to the car's left, z up; the look scales them."""

    def __init__(self, L, offset=(0.0, 0.0, 0.0), max_ws=9.0, band=None, rim_livery=WHITE, hub=None):
        self.L = L
        self.offset = Vector(offset)
        self.max_ws = max_ws
        self.band_color = band
        self.rim_livery = rim_livery
        self.hub = hub
        self.parts, self.wheels, self.tubes, self.spheres, self.texts, self.bands = [], [], [], [], [], []

    def _add(self, p, mirror):
        self.parts.append(p)
        idx = len(self.parts) - 1
        if mirror:
            q = dict(p)
            if p['t'] == 'poly':
                q['y0'], q['y1'] = -p['y1'], -p['y0']
            else:
                q['y0'], q['y1'] = -p['y1'], -p['y0']
            self.parts.append(q)
        return idx

    def box(self, x0, x1, y0, y1, z0, z1, color, studs=True, mirror=False, grp=None, kind='plastic',
            decal=False, split=True):
        return self._add(dict(t='box', x0=x0, x1=x1, y0=y0, y1=y1, z0=z0, zt0=z1, zt1=z1, color=color,
                              studs=studs and not decal, grp=grp, kind=kind, decal=decal,
                              split=split and not decal), mirror)

    def wedge(self, x0, x1, y0, y1, z0, zt0, zt1, color, studs=True, mirror=False, grp=None, kind='plastic',
              decal=False):
        return self._add(dict(t='wedge', x0=x0, x1=x1, y0=y0, y1=y1, z0=z0, zt0=zt0, zt1=zt1, color=color,
                              studs=studs and not decal, grp=grp, kind=kind, decal=decal, split=False), mirror)

    def poly(self, pts, y0, y1, color, mirror=False, grp=None, kind='plastic'):
        return self._add(dict(t='poly', pts=pts, y0=y0, y1=y1, color=color, studs=False, grp=grp, kind=kind,
                              decal=True, split=False,
                              x0=min(p[0] for p in pts), x1=max(p[0] for p in pts),
                              z0=min(p[1] for p in pts), zt0=max(p[1] for p in pts),
                              zt1=max(p[1] for p in pts)), mirror)

    def wheel(self, x, y, r, w, front, rim_ratio=0.62):
        for yy in (y, -y):
            self.wheels.append(dict(x=x, y=yy, r=r, w=w, front=front, rim_ratio=rim_ratio))

    def tube(self, pts, r, color):
        self.tubes.append((pts, r, color))

    def sphere(self, loc, scale, color, kind='plastic'):
        self.spheres.append((loc, scale, color, kind))

    def number_on(self, pid, x, body, color, size):
        """A number lying on top of part pid at x (follows its slope)."""
        self.texts.append(dict(on=pid, x=x, body=body, color=color, size=size))

    def number_side(self, x, z, y, body, color, size):
        """A number on a side face at y (negative y: the camera side), facing outwards."""
        self.texts.append(dict(on=None, x=x, z=z, y=y, body=body, color=color, size=size))

    def band(self, pid, x0, x1, color, e=0.03):
        self.bands.append(dict(pid=pid, x0=x0, x1=x1, color=color, e=e))

    # -------------------------------------------------------------- build

    def build(self):
        L = self.L
        sx, sy, sz = L.sx, L.sy, L.sz
        ws = min(L.ws, self.max_ws)
        root = link(bpy.data.objects.new('car', None))
        root.location = self.offset

        wheels = []
        for w in self.wheels:
            r, wd = w['r'] * ws, w['w'] * ws
            sign = 1.0 if w['y'] > 0 else -1.0
            wheels.append(dict(x=w['x'] * sx, y=w['y'] * sy + sign * (wd - w['w']) / 2, r=r, w=wd,
                               front=w['front'], rim_ratio=w['rim_ratio']))

        shift = {}
        fronts = [w for w in wheels if w['front']]
        rears = [w for w in wheels if not w['front']]
        fw = [p for p in self.parts if p['grp'] == 'fw']
        rw = [p for p in self.parts if p['grp'] == 'rw']
        if fronts and fw:
            shift['fw'] = max(0.0, max(w['x'] + w['r'] for w in fronts) + 0.12 - min(p['x0'] for p in fw) * sx)
        if rears and rw:
            shift['rw'] = min(0.0, min(w['x'] - w['r'] for w in rears) - 0.12 - max(p['x1'] for p in rw) * sx)

        def final(p):
            dx = shift.get(p['grp'], 0.0)
            f = dict(p)
            f['x0'], f['x1'] = p['x0'] * sx + dx, p['x1'] * sx + dx
            f['y0'], f['y1'] = p['y0'] * sy, p['y1'] * sy
            f['z0'], f['zt0'], f['zt1'] = p['z0'] * sz, p['zt0'] * sz, p['zt1'] * sz
            if p['t'] == 'poly':
                f['pts'] = [(x * sx + dx, z * sz) for x, z in p['pts']]
            return f

        solids, derived = [], {}
        plate = 0.4 * sz
        for i, p in enumerate(self.parts):
            f = final(p)
            pieces = [f]
            if L.stepped and f['t'] == 'wedge' and not f['decal'] and f['kind'] != 'glass':
                pieces = []
                n = max(1, int(round((f['x1'] - f['x0']) / (1.0 * sx))))
                for k in range(n):
                    xa = f['x0'] + (f['x1'] - f['x0']) * k / n
                    xb = f['x0'] + (f['x1'] - f['x0']) * (k + 1) / n
                    mid = (top_at(f, xa) + top_at(f, xb)) / 2
                    zt = f['z0'] + max(1, int(round((mid - f['z0']) / plate))) * plate
                    if pieces and abs(pieces[-1]['zt0'] - zt) < 1e-6:
                        pieces[-1]['x1'] = xb
                    else:
                        q = dict(f)
                        q.update(t='box', x0=xa, x1=xb, zt0=zt, zt1=zt, split=False)
                        pieces.append(q)
            derived[i] = []
            for q in pieces:
                derived[i].append(len(solids))
                solids.append(q)

        for b in self.bands:
            p = self.parts[b['pid']]
            dx = shift.get(p['grp'], 0.0)
            bx0, bx1 = b['x0'] * sx + dx, b['x1'] * sx + dx
            for si in derived[b['pid']]:
                s = solids[si]
                a, c = max(s['x0'], bx0), min(s['x1'], bx1)
                if c - a < 0.02:
                    continue
                q = dict(s)
                q.update(x0=a, x1=c, y0=s['y0'] - b['e'], y1=s['y1'] + b['e'], zt0=top_at(s, a) + b['e'],
                         zt1=top_at(s, c) + b['e'], z0=s['z0'] + 0.02, color=b['color'], decal=True,
                         studs=False, split=False)
                solids.append(q)

        covers = []
        for t in self.texts:
            size = t['size'] * min(sx, sz) * (1.12 if L.key == 'C' else 1.0)
            if t['on'] is not None:
                p = self.parts[t['on']]
                dx = shift.get(p['grp'], 0.0)
                x = t['x'] * sx + dx
                cands = [solids[si] for si in derived[t['on']]]
                s = min(cands, key=lambda s: 0 if s['x0'] <= x <= s['x1'] else min(abs(s['x0'] - x), abs(s['x1'] - x)))
                if s['t'] == 'wedge':
                    ang = math.atan2(s['zt0'] - s['zt1'], s['x1'] - s['x0'])
                else:
                    ang = 0.0
                z = top_at(s, x) + L.text_extrude + 0.01
                size = min(size, (s['y1'] - s['y0']) * (0.62 if L.bevel > 0.1 else 0.8))   # stay off the rounded edges
                text(t['body'], (x, (s['y0'] + s['y1']) / 2, z), (0.0, ang, 0.0), size, t['color'], L, root)
                half = size * 0.36 * len(t['body'])
                covers.append((x - half, x + half, s['y0'], s['y1'], z))
            else:
                y = t['y'] * sy
                y = y - (L.text_extrude + 0.01) if y < 0 else y + L.text_extrude + 0.01
                text(t['body'], (t['x'] * sx, y, t['z'] * sz), (math.radians(90 if y < 0 else -90), 0.0,
                                                                  0.0 if y < 0 else math.pi), size, t['color'], L, root)

        for s in solids:
            self._make_solid(s, root, plate)

        if L.studs != 'none':
            self._make_studs(solids, covers, root)

        for w in wheels:
            self._make_wheel(w, root)

        for pts, r, color in self.tubes:
            tube([(x * sx, y * sy, z * sz) for x, y, z in pts], r * L.tube_r, color, L, root)

        for loc, scale, color, kind in self.spheres:
            ellipsoid((loc[0] * sx, loc[1] * sy, loc[2] * sz), scale, (0, 0, 0), color, L, kind, root)
        return root

    def _make_solid(self, s, root, plate):
        L = self.L
        mat = material(s['color'], L, s['kind'])
        if s['t'] == 'poly':
            ob = mesh_object('decal', bm_prism_xz(s['pts'], s['y0'], s['y1']), mat, root)
            return
        chunks = [(s['x0'], s['x1'])]
        if L.split and s['split'] and s['t'] == 'box' and (s['x1'] - s['x0']) > L.split * 1.4:
            layer = int(round(s['z0'] / plate))
            phase = (L.split / 2.0) * (layer % 2)
            cuts = []
            c = s['x0'] + phase + L.split
            while c < s['x1'] - 0.6:
                if c > s['x0'] + 0.6:
                    cuts.append(c)
                c += L.split
            edges = [s['x0']] + cuts + [s['x1']]
            chunks = list(zip(edges[:-1], edges[1:]))
        for a, b in chunks:
            za, zb = top_at(s, a), top_at(s, b)
            poly = [(a, s['z0']), (b, s['z0']), (b, zb), (a, za)]
            ob = mesh_object('part', bm_prism_xz(poly, s['y0'], s['y1']), mat, root)
            if s['decal']:
                continue
            thick = min(b - a, s['y1'] - s['y0'], min(za, zb) - s['z0'])
            add_bevel(ob, min(L.bevel, 0.42 * thick), L.seg)

    def _make_studs(self, solids, covers, root):
        L = self.L
        r, h, pitch = L.stud_r, L.stud_h, L.stud_pitch
        by_color = {}
        for s in solids:
            if s['t'] != 'box' or s['decal'] or not s['studs']:
                continue
            if L.studs == 'some' and s['studs'] != 'always':
                continue
            z = s['zt0']
            xs = self._grid(s['x0'], s['x1'], pitch, r)
            ys = self._grid(s['y0'], s['y1'], pitch, r)
            for px in xs:
                for py in ys:
                    if self._covered(px, py, z, r, h, s, solids, covers):
                        continue
                    by_color.setdefault(s['color'], []).append(Vector((px, py, z + h / 2)))
        for color, locs in by_color.items():
            bm = bmesh.new()
            for p in locs:
                bm_cylinder(r, h, 20, Matrix.Translation(p), bm)
            ob = mesh_object('studs', bm, material(color, L), root)
            add_bevel(ob, h * 0.28, 2, 40)

    @staticmethod
    def _grid(a, b, pitch, r):
        length = b - a
        if length < 2 * r + 0.12:
            return []
        n = max(1, int(length / pitch + 0.15))
        start = (a + b) / 2 - (n - 1) * pitch / 2
        return [start + i * pitch for i in range(n)]

    @staticmethod
    def _covered(px, py, z, r, h, me, solids, covers):
        q = r * 0.8
        for s in solids:
            if s is me:
                continue
            if s['x0'] < px + q and s['x1'] > px - q and s['y0'] < py + q and s['y1'] > py - q:
                if s['z0'] < z + h - 0.01 and top_at(s, px) > z + 0.01:
                    return True
        for x0, x1, y0, y1, zc in covers:
            if x0 < px + q and x1 > px - q and y0 < py + q and y1 > py - q and abs(zc - z) < 0.5:
                return True
        return False

    def _make_wheel(self, w, root):
        L = self.L
        sign = 1.0 if w['y'] > 0 else -1.0
        r, wd = w['r'], w['w']
        M = Matrix.Translation((w['x'], w['y'], r)) @ Matrix.Rotation(math.radians(90), 4, 'X')
        tyre = mesh_object('tyre', bm_cylinder(r, wd, 48, M), material(TYRE, L, 'rubber'), root)
        add_bevel(tyre, r * (0.3 if L.key in 'BC' else 0.17), 4 if L.key in 'BC' else 3, 30)
        rim_hex = self.rim_livery if L.rim == 'livery' else RIMS[L.rim]
        rim_kind = 'metal' if L.rim == 'metal' else 'plastic'
        rr = r * w['rim_ratio']
        rim = mesh_object('rim', bm_cylinder(rr, wd + 0.06, 40, M), material(rim_hex, L, rim_kind), root)
        add_bevel(rim, 0.04, 2, 30)
        hub_hex = self.hub or HUBS[L.key]
        hub_r = r * (0.34 if L.key == 'C' else 0.2)
        hub = mesh_object('hub', bm_cylinder(hub_r, wd + 0.16, 24, M), material(hub_hex, L), root)
        add_bevel(hub, 0.03, 2, 30)
        y_out = w['y'] + sign * (wd / 2 + 0.03)
        if L.detail:
            for k in range(5):
                ang = math.radians(90 + k * 72)
                cx = math.cos(ang) * rr * 0.55
                cz = math.sin(ang) * rr * 0.55
                Ms = (Matrix.Translation((w['x'] + cx, y_out + sign * 0.012, r + cz))
                      @ Matrix.Rotation(-ang, 4, 'Y'))
                bm = bm_prism_xz([(-rr * 0.42, -0.07), (rr * 0.42, -0.07), (rr * 0.42, 0.07), (-rr * 0.42, 0.07)],
                                 -0.025, 0.025)
                bmesh.ops.transform(bm, matrix=Ms, verts=bm.verts[:])
                mesh_object('spoke', bm, material(HUBS['D'], L), root)
            if self.band_color:
                Mb = Matrix.Translation((w['x'], y_out - sign * 0.02, r)) @ Matrix.Rotation(math.radians(90), 4, 'X')
                mesh_object('band', bm_torus(r * 0.8, r * 0.035, Mb), material(self.band_color, L), root)


# ------------------------------------------------------------------ the cars

LIV = {
    'f1': dict(body=RED, cover=WHITE, fin=WHITE, wing=BLACK, wing_accent=BLACK, halo=BLACK, helmet=HELMET_RED,
               number='16', number_color=WHITE, band='#E8262B'),
    'f2': dict(body='#1C5FD8', cover='#1C5FD8', fin=WHITE, wing=BLACK, wing_accent=WHITE, halo=BLACK,
               helmet=WHITE, band='#F2C318'),
    'f2alt': dict(body='#D50032', cover='#D50032', fin=WHITE, wing=BLACK, wing_accent=WHITE, halo=BLACK,
                  helmet=WHITE, band='#F2C318'),
    'f3': dict(body='#FF7A00', cover='#FF7A00', fin=None, wing=BLACK, wing_accent=BLACK, halo=BLACK,
               helmet=WHITE, band=WHITE),
    'f3alt': dict(body='#1C1C1E', cover='#1C1C1E', fin=None, wing='#E10600', wing_accent='#E10600',
                  halo='#E10600', helmet=WHITE, band=WHITE, stripes=[('#E10600', 1.2, 1.45)],
                  nose_bands=[(5.2, 5.9, '#E10600')]),
    'f1a': dict(body=YELLOW, cover=BLACK, fin=None, wing=BLACK, wing_accent='#F0589B', halo=BLACK,
                helmet='#F0589B', number='32', number_color=BLACK, band='#F0589B',
                stripes=[('#F0589B', 1.0, 1.1), ('#8CCBEF', 1.15, 1.25)], chequer=True,
                nose_bands=[(4.3, 4.9, BLACK)]),
}

SERIES_SHAPE = {   # length factor, width factor, wheel factor, simple wings
    'f1': (1.0, 1.0, 1.0, False),
    'f2': (1.0, 1.05, 1.0, False),
    'f2alt': (1.0, 1.05, 1.0, False),
    'f3': (0.93, 0.97, 0.95, True),
    'f3alt': (0.93, 0.97, 0.95, True),
    'f1a': (0.88, 0.95, 0.92, True),
}

FE_LIV = {   # Formula E GEN4: each look brings its own colour (part of the look choice)
    'A': dict(body='#00B8D9', second=BLACK, accent=WHITE),
    'B': dict(body='#7A3CF0', second=WHITE, accent=BLACK),
    'C': dict(body='#7BD13A', second=BLACK, accent=WHITE),
    'D': dict(body=WHITE, second=BLACK, accent='#00B8D9'),
}


def single_seater(L, key):
    liv = LIV[key]
    k, w, wr, simple = SERIES_SHAPE[key]
    B, CV, WG, WA = liv['body'], liv['cover'], liv['wing'], liv['wing_accent']
    c = Car(L, band=liv.get('band'), rim_livery=B if B not in (BLACK, '#1C1C1E') else WG)

    def X(v):
        return v * k

    c.box(X(-7.0), X(7.5), -2.9 * w, 2.9 * w, 0.35, 0.75, BLACK)                       # floor
    c.box(X(-8.6), X(-7.0), -2.5 * w, 2.5 * w, 0.35, 0.95, BLACK, studs=False)          # diffuser
    c.box(X(-3.6), X(3.6), -1.2, 1.2, 0.75, 2.15, B)                                    # tub
    c.box(X(-3.6), X(2.4), 1.2, 2.8 * w, 0.75, 1.95, B, mirror=True, studs='always')     # sidepods
    c.wedge(X(-6.6), X(-3.6), 1.2, 2.5 * w, 0.75, 1.15, 1.95, B, mirror=True)
    c.box(X(2.4), X(3.1), 1.35, 2.6 * w, 0.95, 1.85, BLACK, mirror=True, studs=False)    # inlets
    c.box(X(-0.6), X(3.3), -1.25, 1.25, 2.15, 2.55, B)                                  # cockpit rim
    c.box(X(0.0), X(2.7), -0.72, 0.72, 2.15, 2.6, BLACK, studs=False, split=False)       # cockpit opening
    c.sphere((X(1.15), 0.0, 2.62), (0.5, 0.5, 0.5), liv['helmet'])                      # driver's helmet
    c.box(X(1.5), X(1.72), -0.34, 0.34, 2.5, 2.74, VISOR, studs=False, split=False)
    nose = c.wedge(X(3.6), X(10.0), -0.78, 0.78, 0.75, 2.1, 1.15, B)
    c.box(X(9.0), X(10.9), -0.5, 0.5, 0.75, 1.15, B, studs=False, grp='fw')             # nose tip
    c.box(X(8.8), X(11.6), -4.3 * w, 4.3 * w, 0.35, 0.6, WG, grp='fw')                 # front wing
    if not simple:
        c.wedge(X(8.8), X(10.6), 1.4, 4.0 * w, 0.6, 1.15, 0.75, WA, mirror=True, grp='fw', studs=False)
    c.box(X(8.6), X(11.6), 4.0 * w, 4.3 * w, 0.35, 1.3, WG, mirror=True, studs=False, grp='fw')
    c.box(X(6.6), X(7.0), 0.7, 3.2 * w, 1.25, 1.4, BLACK, mirror=True, studs=False)      # front arms
    c.box(X(-5.9), X(-5.3), 1.2, 3.2 * w, 1.2, 1.35, BLACK, mirror=True, studs=False)    # rear arms
    c.wedge(X(-7.0), X(-0.6), -1.0, 1.0, 2.15, 2.45, 3.0, CV)                           # engine cover
    c.box(X(-1.5), X(-0.4), -0.55, 0.55, 2.55, 3.45, CV)                                # airbox
    c.box(X(-0.48), X(-0.36), -0.35, 0.35, 2.85, 3.3, BLACK, studs=False, split=False)  # intake
    if liv.get('fin'):
        c.wedge(X(-6.6), X(-1.5), -0.08, 0.08, 2.3, 3.35, 3.4, liv['fin'], studs=False)
    c.box(X(-9.6), X(-8.0), -3.2 * w, 3.2 * w, 3.0, 3.3, WG, grp='rw')                 # rear wing
    if not simple:
        c.box(X(-9.4), X(-8.4), -3.2 * w, 3.2 * w, 3.42, 3.7, WA, studs=False, grp='rw')
    c.box(X(-9.8), X(-7.8), 3.2 * w, 3.45 * w, 1.0, 3.9, WG, mirror=True, studs=False, grp='rw')
    c.box(X(-8.8), X(-8.0), -0.3, 0.3, 0.95, 3.0, WG, studs=False, grp='rw')
    c.box(X(2.6), X(3.0), 1.3, 1.9, 2.45, 2.75, B, mirror=True, studs=False)            # mirrors
    if L.detail:
        if not simple:
            c.wedge(X(9.2), X(10.2), 1.7, 3.9 * w, 0.95, 1.42, 1.1, WA, mirror=True, grp='fw', studs=False)
        c.box(X(-1.2), X(-0.7), -0.2, 0.2, 3.45, 3.62, BLACK, studs=False, split=False)  # roll-hoop camera
        c.box(X(-8.9), X(-8.8), -0.18, 0.18, 1.15, 1.4, '#FF2A2A', studs=False, grp='rw', kind='light',
              split=False)
        c.box(X(3.4), X(4.4), 1.25, 1.32, 0.8, 1.7, BLACK, mirror=True, studs=False, split=False)  # bargeboards
        c.box(X(2.65), X(2.85), 1.2, 1.35, 2.15, 2.5, BLACK, mirror=True, studs=False, split=False)  # mirror stalks
    for col, z0, z1 in liv.get('stripes', []):
        c.box(X(-3.4), X(2.3), 2.8 * w, 2.8 * w + 0.03, z0, z1, col, mirror=True, decal=True)
    if liv.get('chequer'):
        n = int((X(2.2) - X(-3.4)) / 0.35)
        for i in range(n):
            for row, (z0, z1) in enumerate(((1.5, 1.7), (1.7, 1.9))):
                col = BLACK if (i + row) % 2 == 0 else WHITE
                x0 = X(-3.4) + i * 0.35
                c.box(x0, x0 + 0.35, 2.8 * w, 2.8 * w + 0.03, z0, z1, col, mirror=True, decal=True)
    for x0, x1, col in liv.get('nose_bands', []):
        c.band(nose, X(x0), X(x1), col)
    if liv.get('number'):
        c.number_on(nose, X(7.0), liv['number'], liv['number_color'], 0.85)
    halo = liv['halo']
    c.tube([(-0.5, -1.0, 2.6), (0.7, -1.02, 3.0), (2.2, -0.72, 3.1), (2.95, 0.0, 3.06), (2.2, 0.72, 3.1),
            (0.7, 1.02, 3.0), (-0.5, 1.0, 2.6)], 0.12, halo)
    c.tube([(3.25, 0.0, 2.45), (3.1, 0.0, 2.8), (2.95, 0.0, 3.06)], 0.12, halo)
    c.wheel(X(7.3), 3.95 * w, 1.45 * wr, 1.3, front=True)
    c.wheel(X(-5.6), 4.15 * w, 1.55 * wr, 1.7, front=False)
    return c


def formula_e(L, liv=None):
    liv = liv or FE_LIV[L.key]
    B, S, A = liv['body'], liv['second'], liv['accent']
    c = Car(L, rim_livery=B if B != WHITE else A, hub=None)
    c.box(-7.2, 8.0, -3.0, 3.0, 0.3, 0.65, BLACK)                                      # floor
    c.box(-4.5, 3.8, 1.15, 2.7, 0.65, 1.45, B, mirror=True, studs='always')             # side bodywork
    c.wedge(-7.0, -4.5, 1.15, 2.4, 0.65, 1.0, 1.45, B, mirror=True)
    c.box(-4.5, 3.8, -1.15, 1.15, 0.65, 1.95, S)                                        # tub
    c.box(-0.3, 3.4, -1.2, 1.2, 1.95, 2.25, S)                                          # cockpit rim
    c.box(0.1, 2.7, -0.68, 0.68, 1.95, 2.3, BLACK, studs=False, split=False)
    c.sphere((1.2, 0.0, 2.3), (0.47, 0.47, 0.47), WHITE)
    c.box(1.52, 1.72, -0.32, 0.32, 2.2, 2.42, VISOR, studs=False, split=False)
    nose = c.wedge(3.8, 10.3, -1.05, 1.05, 0.65, 1.95, 1.0, B)                           # wide, flat nose
    c.box(9.4, 10.9, -0.6, 0.6, 0.65, 1.05, B, studs=False, grp='fw')
    c.box(9.2, 11.9, -4.4, 4.4, 0.3, 0.55, S, grp='fw')                                # full-width front wing
    c.wedge(9.2, 10.9, 1.1, 4.3, 0.55, 0.95, 0.7, A, mirror=True, grp='fw', studs=False)
    c.box(9.0, 11.9, 4.2, 4.5, 0.3, 1.2, S, mirror=True, studs=False, grp='fw')
    c.box(8.35, 9.2, 3.2, 4.9, 0.3, 1.5, B, mirror=True, studs=False, grp='fw')          # pods ahead of the front wheels
    c.box(-8.9, -7.15, 3.3, 4.9, 0.3, 1.35, S, mirror=True, studs=False, grp='rw')       # guards behind the rear wheels
    c.box(6.3, 6.7, 0.7, 3.2, 1.15, 1.3, BLACK, mirror=True, studs=False)
    c.box(-5.8, -5.2, 1.15, 3.3, 1.1, 1.25, BLACK, mirror=True, studs=False)
    c.wedge(-7.2, -0.3, -0.9, 0.9, 1.95, 2.25, 2.8, S)                                  # low engine cover
    c.box(-1.1, -0.3, -0.45, 0.45, 2.3, 3.0, S)                                         # roll hoop
    c.wedge(-6.8, -1.1, -0.07, 0.07, 2.1, 2.9, 2.95, A, studs=False)                    # fin
    c.box(-9.5, -7.9, -3.5, 3.5, 2.7, 3.0, S, grp='rw')                                 # big rear wing
    c.box(-9.3, -8.3, -3.5, 3.5, 3.12, 3.42, A, studs=False, grp='rw')
    c.box(-9.7, -7.7, 3.5, 3.75, 0.9, 3.65, B, mirror=True, studs=False, grp='rw')
    c.box(-8.9, -8.1, 0.45, 0.8, 1.1, 2.7, S, mirror=True, studs=False, grp='rw')
    c.box(-4.4, 3.7, 2.7, 2.73, 0.95, 1.1, A, mirror=True, decal=True)                  # side stripe
    if L.detail:
        c.wedge(9.4, 10.4, 1.3, 4.1, 0.8, 1.25, 0.95, S, mirror=True, grp='fw', studs=False)
        c.box(-0.95, -0.45, -0.18, 0.18, 3.0, 3.15, BLACK, studs=False, split=False)
        c.box(-9.0, -8.9, -0.2, 0.2, 1.3, 1.6, '#FF2A2A', studs=False, grp='rw', kind='light', split=False)
        c.box(4.2, 9.0, -0.16, 0.16, 0.65, 1.0, A, decal=True)
    c.tube([(-0.2, -0.98, 2.1), (0.8, -1.0, 2.48), (2.2, -0.7, 2.58), (2.95, 0.0, 2.54), (2.2, 0.7, 2.58),
            (0.8, 1.0, 2.48), (-0.2, 0.98, 2.1)], 0.12, S if S != WHITE else BLACK)
    c.tube([(3.3, 0.0, 1.95), (3.12, 0.0, 2.3), (2.95, 0.0, 2.54)], 0.12, S if S != WHITE else BLACK)
    c.wheel(6.9, 3.95, 1.35, 1.4, front=True, rim_ratio=0.7)
    c.wheel(-5.5, 4.05, 1.45, 1.6, front=False, rim_ratio=0.7)
    return c


def hypercar(L, number, offset=(0.0, 0.0, 0.0)):
    R, Y, K = RED, YELLOW, BLACK
    c = Car(L, offset=offset, max_ws=1.0, rim_livery=R, hub=K if L.key in 'AD' else None)
    c.box(-10.8, 11.6, -1.75, 1.75, 0.35, 0.7, K)                                     # floor centre
    for x0, x1 in ((-4.6, 5.6), (8.8, 11.6), (-10.8, -7.8)):
        c.box(x0, x1, 1.75, 3.3, 0.35, 0.7, K, mirror=True, studs=False)
    c.box(-10.0, 9.0, -1.75, 1.75, 0.7, 1.9, R)                                       # centre body
    c.wedge(9.0, 11.6, -1.75, 1.75, 0.7, 1.9, 1.05, R)                                # nose centre
    c.box(-4.6, 5.6, 1.75, 3.3, 0.7, 2.3, R, mirror=True)                             # doors
    c.box(5.6, 8.8, 1.75, 3.3, 3.0, 3.35, R, mirror=True)                             # front fenders
    c.wedge(8.8, 11.4, 1.75, 3.3, 0.7, 3.35, 1.2, R, mirror=True)
    c.box(-7.8, -4.6, 1.75, 3.3, 3.0, 3.35, R, mirror=True)                           # rear fenders
    c.box(-10.8, -7.8, 1.75, 3.3, 0.7, 3.35, R, mirror=True)                          # haunches
    c.box(-10.0, -4.6, -1.75, 1.75, 1.9, 3.0, R)                                      # rear deck
    c.box(-3.0, 3.2, -1.4, 1.4, 1.9, 3.6, R, studs=False)                             # cabin
    c.box(-1.7, 2.9, -1.43, 1.43, 2.5, 3.42, GLASS, kind='glass', decal=True)        # side windows
    c.wedge(3.2, 5.8, -1.4, 1.4, 1.9, 3.6, 2.1, GLASS, studs=False, kind='glass')     # windscreen
    c.wedge(-4.6, -3.0, -1.4, 1.4, 1.9, 3.0, 3.6, R, studs=False)
    c.box(-2.8, 3.0, -1.25, 1.25, 3.6, 3.9, R)                                        # roof
    c.box(-3.03, 3.23, -1.44, 1.44, 2.0, 2.12, Y, decal=True)                         # double yellow stripe
    c.box(-3.03, 3.23, -1.44, 1.44, 2.24, 2.36, Y, decal=True)
    c.wedge(-9.6, -2.8, -0.08, 0.08, 3.0, 3.95, 3.9, R, studs=False)                  # fin
    c.box(-11.0, -9.4, -3.3, 3.3, 3.9, 4.2, K, grp='rw')                              # rear wing
    c.box(-11.1, -9.2, 3.3, 3.55, 2.6, 4.45, R, mirror=True, studs=False, grp='rw')
    c.box(-10.5, -9.9, 0.6, 1.0, 3.0, 3.9, K, mirror=True, studs=False, grp='rw')
    # the Giallo Modena arrow along the door, pointing back to the rear wing, and on into the haunch
    c.box(-3.9, 3.8, 3.3, 3.33, 1.95, 2.15, Y, mirror=True, decal=True)
    c.poly([(-3.9, 1.72), (-3.9, 2.38), (-4.55, 2.05)], 3.3, 3.33, Y, mirror=True)
    c.poly([(-7.9, 2.2), (-7.9, 2.45), (-10.7, 3.25), (-10.7, 3.0)], 3.3, 3.33, Y, mirror=True)
    c.box(11.38, 11.46, 1.9, 3.1, 0.82, 1.08, '#FFF4D6', mirror=True, kind='light', decal=True)
    c.box(-10.86, -10.8, 1.9, 3.1, 2.85, 3.05, '#FF2A2A', mirror=True, kind='light', decal=True)
    if L.detail:
        c.box(4.1, 4.6, 1.4, 2.05, 2.9, 3.2, R, mirror=True, studs=False, split=False)  # mirrors
        c.box(6.0, 8.2, 2.1, 2.9, 3.35, 3.38, K, mirror=True, decal=True)                # fender vents
        c.box(-1.0, -0.85, -0.04, 0.04, 3.9, 4.6, K, studs=False, split=False)           # antenna
    c.number_side(0.9, 1.35, -3.3, number, WHITE, 1.05)
    c.wheel(7.2, 2.55, 1.45, 1.5, front=True, rim_ratio=0.66)
    c.wheel(-6.2, 2.55, 1.5, 1.6, front=False, rim_ratio=0.66)
    return c


# ------------------------------------------------------------------ the driver figure (brick-style, generic)

def on_cyl(R, a, z):
    return Vector((R * math.sin(a), -R * math.cos(a), z))


def cyl_curve(R, pts_az, radius, hexcol, L):
    return tube([on_cyl(R, a, z) for a, z in pts_az], radius, hexcol, L)


def suit(L, rounded=0.12, number=False):
    frustum(1.353, 0.695, 1.15, 0.65, 0.85, 1.55, RED, L, rounded)   # shoulders only: the button shows the head
    frustum(1.237, 0.681, 1.165, 0.665, 1.3, 1.56, WHITE, L, min(rounded, 0.08))   # collar band
    if number:
        text('16', (0.62, -0.715, 1.12), (math.radians(86.3), 0.0, 0.0), 0.3, WHITE, L)
        rbox((-0.0, -0.69, 1.12), (0.06, 0.04, 0.5), BLACK, L, 0.0, rot_deg=(-3.7, 0, 0))   # zip


def classic_face(L, R, detailed):
    for s in (-1, 1):
        a = s * 0.34
        e = ellipsoid(on_cyl(R, a, 2.8), (0.095, 0.05, 0.14), (0, 0, math.degrees(a)), EYE, L)
        ellipsoid(on_cyl(R + 0.045, a - 0.03, 2.86), (0.03, 0.03, 0.03), (0, 0, 0), WHITE, L)
        cyl_curve(R + 0.005, [(s * (0.13 + 0.42 * t), 3.06 + 0.05 * math.sin(math.pi * t) - 0.03 * t)
                              for t in (0.0, 0.33, 0.66, 1.0)], 0.05, BROW, L)
    if detailed:
        ellipsoid((0.0, -R + 0.015, 2.37), (0.27, 0.04, 0.11), (0, 0, 0), MOUTH, L)
        ellipsoid((0.0, -R + 0.005, 2.42), (0.21, 0.04, 0.045), (0, 0, 0), WHITE, L)
        for s in (-1, 1):
            cyl_curve(R + 0.004, [(s * 0.4, 2.52), (s * 0.43, 2.44), (s * 0.41, 2.36)], 0.018, MOUTH, L)
        cyl_curve(R + 0.004, [(0.02, 2.66), (0.05, 2.6), (0.0, 2.57)], 0.016, '#C98F6B', L)   # nose hint
    else:
        cyl_curve(R + 0.004, [(a, 2.33 + 0.14 * (a / 0.36) ** 2) for a in (-0.36, -0.18, 0.0, 0.18, 0.36)],
                  0.032, MOUTH, L)


def head_classic(L, detailed=False):
    R = 1.0
    h = cylinder((0, 0, 2.65), R, 1.7, SKIN, L, seg=64, bevel=0.17 if detailed else 0.2, bseg=4)
    cylinder((0, 0, 1.68), 0.5, 0.36, SKIN, L)
    suit(L, 0.12, number=detailed)
    classic_face(L, R, detailed)
    ellipsoid((0, 0.1, 3.28), (1.13, 1.13, 0.6), (-14, 0, 0), HAIR, L)
    ellipsoid((0, 0.42, 2.85), (1.08, 0.78, 0.92), (0, 0, 0), HAIR, L)
    ellipsoid((0.22, -0.52, 3.55), (0.82, 0.5, 0.34), (-22, 8, 18), HAIR, L)
    for s in (-1, 1):
        ellipsoid((s * 0.97, -0.2, 2.78), (0.1, 0.24, 0.32), (0, 0, s * 15), HAIR, L)
    if detailed:
        for i in range(5):
            ellipsoid((-0.55 + 0.27 * i, -0.62 + 0.06 * i, 3.56 + 0.04 * i), (0.72, 0.2, 0.16),
                      (-28, 8, 28 + 5 * i), HAIR, L)
        ellipsoid((0.45, -0.2, 3.85), (0.55, 0.3, 0.16), (-10, 0, 35), HAIR, L)


def head_smooth(L):
    R = 1.05
    cylinder((0, 0, 2.75), R, 1.95, SKIN, L, seg=64, bevel=0.55, bseg=8)
    cylinder((0, 0, 1.7), 0.52, 0.4, SKIN, L, bevel=0.1)
    frustum(1.385, 0.737, 1.2, 0.7, 0.85, 1.58, RED, L, 0.3, 6)
    frustum(1.24, 0.72, 1.12, 0.66, 1.32, 1.62, WHITE, L, 0.12, 4)
    for s in (-1, 1):
        a = s * 0.36
        ellipsoid(on_cyl(R, a, 2.82), (0.13, 0.05, 0.19), (0, 0, math.degrees(a)), EYE, L)
        ellipsoid(on_cyl(R + 0.045, a - 0.045, 2.9), (0.05, 0.04, 0.05), (0, 0, 0), WHITE, L)
        cyl_curve(R + 0.006, [(s * (0.14 + 0.42 * t), 3.15 + 0.05 * math.sin(math.pi * t) - 0.02 * t)
                              for t in (0.0, 0.33, 0.66, 1.0)], 0.055, BROW, L)
        ellipsoid(on_cyl(R + 0.0, s * 0.6, 2.48), (0.15, 0.02, 0.08), (0, 0, math.degrees(s * 0.6)), BLUSH, L)
    cyl_curve(R + 0.005, [(a, 2.37 + 0.13 * (a / 0.34) ** 2) for a in (-0.34, -0.17, 0.0, 0.17, 0.34)],
              0.036, MOUTH, L)
    ellipsoid((0, 0.12, 3.4), (1.16, 1.16, 0.62), (-16, 0, 0), HAIR, L)
    ellipsoid((0, 0.45, 2.95), (1.12, 0.82, 0.95), (0, 0, 0), HAIR, L)
    ellipsoid((0.25, -0.5, 3.72), (0.95, 0.58, 0.42), (-25, 10, 20), HAIR, L)
    ellipsoid((-0.35, -0.45, 3.62), (0.7, 0.45, 0.3), (-20, -5, -25), HAIR, L)


def head_chunky(L):
    rbox((0, 0, 2.75), (2.1, 1.95, 1.95), SKIN, L, 0.42, 5)
    rbox((0, 0, 1.7), (0.9, 0.9, 0.4), SKIN, L, 0.1)
    rbox((0, 0, 1.2), (3.0, 1.6, 0.75), RED, L, 0.25, 5)
    rbox((0, 0, 1.58), (1.7, 1.25, 0.2), WHITE, L, 0.08)
    fy = -0.975
    for s in (-1, 1):
        cylinder((s * 0.4, fy - 0.01, 2.85), 0.15, 0.08, EYE, L, rot_deg=(90, 0, 0), seg=32, bevel=0.02)
        cylinder((s * 0.4 + 0.05, fy - 0.055, 2.9), 0.05, 0.02, WHITE, L, rot_deg=(90, 0, 0), seg=24)
        rbox((s * 0.4, fy - 0.01, 3.17), (0.42, 0.1, 0.13), BROW, L, 0.04, 3, rot_deg=(0, s * 6, 0))
    tube([(x, fy - 0.02, 2.3 + 0.17 * (x / 0.42) ** 2) for x in (-0.42, -0.21, 0.0, 0.21, 0.42)], 0.05, MOUTH, L)
    rbox((0, 0.03, 3.85), (2.25, 2.1, 0.55), HAIR, L, 0.22)
    rbox((0.2, -0.78, 3.95), (1.6, 0.7, 0.5), HAIR, L, 0.2, rot_deg=(-24, 0, 8))
    rbox((0, 0.6, 3.1), (2.25, 1.0, 1.5), HAIR, L, 0.3)
    for s in (-1, 1):
        rbox((s * 1.06, 0.05, 3.05), (0.2, 0.8, 0.8), HAIR, L, 0.08)
    cylinder((0, 0.05, 4.25), 0.45, 0.3, HAIR, L, bevel=0.07)


def build_head(L):
    if L.key == 'A':
        head_classic(L, False)
    elif L.key == 'B':
        head_smooth(L)
    elif L.key == 'C':
        head_chunky(L)
    else:
        head_classic(L, True)


# ------------------------------------------------------------------ stage and render

def setup(scene, res, samples):
    engines = {e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items}
    for e in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
        if e in engines:
            scene.render.engine = e
            break
    ee = scene.eevee
    ee.taa_render_samples = samples
    if hasattr(ee, 'use_raytracing'):
        ee.use_raytracing = True
    if hasattr(ee, 'use_gtao'):
        ee.use_gtao = True
    r = scene.render
    r.resolution_x, r.resolution_y = res
    r.resolution_percentage = 100
    r.film_transparent = True
    vs = scene.view_settings
    vs.view_transform = 'Standard'
    try:
        vs.look = 'None'
    except TypeError:
        pass
    vs.exposure = 0.0
    w = bpy.data.worlds.get('rw') or bpy.data.worlds.new('rw')
    scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputWorld')
    bg = nt.nodes.new('ShaderNodeBackground')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    nt.links.new(sep.outputs['Z'], ramp.inputs['Fac'])
    ramp.color_ramp.elements[0].position = 0.05
    ramp.color_ramp.elements[0].color = (0.10, 0.10, 0.11, 1.0)
    ramp.color_ramp.elements[1].position = 0.7
    ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    nt.links.new(ramp.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 0.6
    nt.links.new(bg.outputs[0], out.inputs['Surface'])


def sun(name, towards_light, strength, angle_deg):
    ld = bpy.data.lights.new(name, 'SUN')
    ld.energy = strength
    ld.angle = math.radians(angle_deg)
    ob = link(bpy.data.objects.new(name, ld))
    ob.rotation_euler = Vector(towards_light).normalized().to_track_quat('Z', 'Y').to_euler()
    return ob


def stage(scene, view_dir, lens=60.0, margin=0.9):
    sun('key', (0.55, -0.75, 1.0), 3.2, 12)
    sun('fill', (-0.8, -0.55, 0.45), 0.9, 30)
    sun('rim', (-0.25, 1.0, 0.7), 2.2, 8)
    cd = bpy.data.cameras.new('cam')
    cd.lens = lens
    cd.clip_start = 0.1
    cd.clip_end = 1000.0
    cam = link(bpy.data.objects.new('cam', cd))
    scene.camera = cam
    d = Vector(view_dir).normalized()
    cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    coords = []
    for ob in scene.objects:
        if ob.type in {'MESH', 'CURVE', 'FONT', 'SURFACE'}:
            ev = ob.evaluated_get(deps)
            for corner in ev.bound_box:
                coords.extend(ob.matrix_world @ Vector(corner))
    loc, _scale = cam.camera_fit_coords(deps, coords)
    cam.location = loc
    cd.lens = lens * margin


CAR_VIEW = (0.56, -0.8, 0.38)
HEAD_VIEW = (0.34, -1.0, 0.2)


def subject_builders():
    return {
        'head': lambda L: build_head(L),
        'f1': lambda L: single_seater(L, 'f1').build(),
        'fe-A': lambda L: formula_e(L, FE_LIV['A']).build(),   # each FE colour in every look
        'fe-B': lambda L: formula_e(L, FE_LIV['B']).build(),
        'fe-C': lambda L: formula_e(L, FE_LIV['C']).build(),
        'fe-D': lambda L: formula_e(L, FE_LIV['D']).build(),
        'f2': lambda L: single_seater(L, 'f2').build(),
        'f2alt': lambda L: single_seater(L, 'f2alt').build(),
        'f3': lambda L: single_seater(L, 'f3').build(),
        'f3alt': lambda L: single_seater(L, 'f3alt').build(),
        'f1a': lambda L: single_seater(L, 'f1a').build(),
        'wec50': lambda L: hypercar(L, '50').build(),
        'wec51': lambda L: hypercar(L, '51').build(),
        'wecpair': lambda L: (hypercar(L, '50').build(), hypercar(L, '51', offset=(-7.0, 8.0, 0.0)).build()),
    }


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True)
    ap.add_argument('--looks', default='A,B,C,D')
    ap.add_argument('--subjects', default='head,f1,fe-A,fe-B,fe-C,fe-D,f2,f2alt,f3,f3alt,f1a,wec50,wec51,wecpair')
    ap.add_argument('--samples', type=int, default=24)
    ap.add_argument('--car-res', default='720x405')
    ap.add_argument('--head-res', default='480x480')
    ap.add_argument('--review', default='')
    a = ap.parse_args(argv)
    os.makedirs(a.out, exist_ok=True)
    if a.review:
        os.makedirs(a.review, exist_ok=True)
    scene = bpy.context.scene
    builders = subject_builders()
    car_res = tuple(int(v) for v in a.car_res.split('x'))
    head_res = tuple(int(v) for v in a.head_res.split('x'))
    failed = []
    for lk in a.looks.split(','):
        L = LOOKS[lk]
        for subj in a.subjects.split(','):
            t0 = time.time()
            try:
                clear_scene()
                is_head = subj == 'head'
                setup(scene, head_res if is_head else car_res, a.samples)
                builders[subj](L)
                stage(scene, HEAD_VIEW if is_head else CAR_VIEW, lens=70.0 if is_head else 60.0,
                      margin=0.86 if is_head else 0.92)
                bpy.ops.render.render(write_still=False)
                img = bpy.data.images['Render Result']
                st = scene.render.image_settings
                st.file_format = 'WEBP'
                st.color_mode = 'RGBA'
                st.quality = 88
                path = os.path.join(a.out, '%s-%s.webp' % (lk, subj))
                img.save_render(os.path.abspath(path), scene=scene)
                if a.review:
                    st.file_format = 'PNG'
                    st.color_mode = 'RGBA'
                    img.save_render(os.path.abspath(os.path.join(a.review, '%s-%s.png' % (lk, subj))), scene=scene)
                print('RENDERED %s %.1fs %s' % (path, time.time() - t0, scene.render.engine), flush=True)
            except Exception as e:  # keep going: one failed subject should not stop the rest
                import traceback
                traceback.print_exc()
                failed.append('%s-%s: %s' % (lk, subj, e))
                print('FAILED %s-%s %s' % (lk, subj, e), flush=True)
    print('DONE failed=%d %s' % (len(failed), '; '.join(failed)), flush=True)


if __name__ == '__main__':
    main()
