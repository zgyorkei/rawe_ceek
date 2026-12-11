"""RW.ART.FINAL.FIX2: the 3D driver head, Charles Leclerc as a LEGO-style minifigure head in glossy ABS plastic.
Run headless with the portable Blender 4.5 (from the repository root), after node art/final/build/head.cjs (which
writes the print texture art/final/render/head-print.png):

  blender.exe -b --factory-startup --python art/final/build/head-3d.py -- --out art/final/render [--res 576x576] [--samples 48]

then node art/final/build/renders.cjs --only head for the 1x, 2x and 3x PNG and WebP.

The user, 11 Dec, on FIX1's head: "overcomplicated ... trying to be too realistic, go for a more lego look". So: the
plain minifigure head (a short cylinder with rounded edges), the stud on top under the hair piece, the neck, the
torso and arms; every part the same glossy ABS. FIX3 (the user, 11 Dec: "the hair should resemble more the one from
the 77267 set minifigures"): the hair piece now has the shape of the Leclerc minifigure's hair in set 77267, tousled,
with flicks out at both sides, side locks to the eyes, the parting and a fat fringe lock (the same shape as head.cjs). The face and the suit print are not modelled: they are the vector print
of head.cjs (the chosen face) laid on as a decal by a front projection, so the 3D head carries exactly the flat
drawing's face. Same scale as the drawing: 1 unit = 52 px of the 240 frame, x 68..172 is the head's diameter.
Render look as the cars (art/blender/final.py, whose scene, light and outline set-up this reuses): EEVEE, the thin
dark Freestyle outline, a transparent background. No LEGO logo on the stud, no wordmark, no sponsor mark.
"""
import argparse
import json
import math
import os
import sys
import time

import bmesh
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'art', 'blender'))
import final as F  # noqa: E402  (the shared scene set-up; its main() does not run on import)

PX = 52.0              # px of the 240 frame per unit
Z0 = 3.56              # the head's top (2D y 70)
R = 1.0                # the head's radius


def zof(y2d):
    return Z0 - (y2d - 70.0) / PX


HEAD_BOT = zof(172)    # 1.598
TORSO_TOP = zof(184)   # 1.367
TORSO_BOT = zof(240)   # 0.291


def smoothstep(e0, e1, x):
    t = min(1.0, max(0.0, (x - e0) / (e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def keyed(keys, x):
    for (x0, y0), (x1, y1) in zip(keys, keys[1:]):
        if x0 <= x <= x1:
            return y0 + (y1 - y0) * smoothstep(x0, x1, x)
    return keys[-1][1] if x > keys[-1][0] else keys[0][1]


def abs_material(name, hexcol, img=None):
    """glossy ABS: low roughness with a thin clear coat; with img, the print laid on from the front (planar
    projection in world x and z, the same mapping as the 240 frame), only on faces turned towards the front"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = F.rgba(hexcol)
    bsdf.inputs['Roughness'].default_value = 0.16
    bsdf.inputs['Coat Weight'].default_value = 0.35
    bsdf.inputs['Coat Roughness'].default_value = 0.04
    if img is None:
        return m

    def mnode(op, a, b, c=None):
        n = nt.nodes.new('ShaderNodeMath')
        n.operation = op
        for i, v in enumerate((a, b, c)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                nt.links.new(v, n.inputs[i])
        return n.outputs[0]
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    sp = nt.nodes.new('ShaderNodeSeparateXYZ')
    sn = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(geo.outputs['Position'], sp.inputs[0])
    nt.links.new(geo.outputs['Normal'], sn.inputs[0])
    # u = (x * 52 + 120) / 240, v = 1 - (70 + (Z0 - z) * 52) / 240
    u = mnode('MULTIPLY_ADD', sp.outputs['X'], PX / 240.0, 0.5)
    v = mnode('MULTIPLY_ADD', sp.outputs['Z'], PX / 240.0, 1.0 - (70.0 + Z0 * PX) / 240.0)
    cmb = nt.nodes.new('ShaderNodeCombineXYZ')
    nt.links.new(u, cmb.inputs['X'])
    nt.links.new(v, cmb.inputs['Y'])
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = img
    tex.extension = 'CLIP'
    tex.interpolation = 'Cubic'
    nt.links.new(cmb.outputs[0], tex.inputs['Vector'])
    front = mnode('LESS_THAN', sn.outputs['Y'], -0.15)
    fac = mnode('MULTIPLY', tex.outputs['Alpha'], front)
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    nt.links.new(fac, mix.inputs[0])
    mix.inputs[6].default_value = F.rgba(hexcol)
    nt.links.new(tex.outputs['Color'], mix.inputs[7])
    nt.links.new(mix.outputs[2], bsdf.inputs['Base Color'])
    # the print is ink on the plastic: a touch rougher where it lies
    nt.links.new(mnode('MULTIPLY_ADD', fac, 0.12, 0.16), bsdf.inputs['Roughness'])
    return m


def cylinder(name, r, z0, z1, mat, bevel=0.0, seg=96):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=z1 - z0)
    ob = F.mesh_obj(name, bm, mat, smooth=True)
    ob.location = (0, 0, (z0 + z1) / 2)
    if bevel:
        b = ob.modifiers.new('bev', 'BEVEL')
        b.width, b.segments, b.limit_method = bevel, 6, 'ANGLE'
        ob.modifiers.new('wn', 'WEIGHTED_NORMAL')
    return ob


def hair_piece(mat):
    """one moulded piece after the Leclerc minifigure of set 77267 (RW.ART.FINAL.FIX3), the same shape as HAIR in
    head.cjs: a shell around the head (a lip along the hairline, sides, a superellipse dome over the top covering the
    stud) with side locks hanging to the eyes, two flicks flaring out on his right (-x) and one on his left (+x), a
    rounder top, shallow grooves for the parting and the lock edges; the fat fringe lock is a piece of its own
    (fringe_lock). Front is -y; theta 0 is the front, +90 degrees his left (+x)."""
    NT, ZD, B, P = 720, 3.42, 0.74, 2.6

    def z_low(td):
        return keyed([(0, 2.95), (40, 2.94), (60, 2.90), (79, 2.67), (92, 2.21), (140, 2.24), (180, 2.20)], abs(td))

    def a_of(t):
        return 1.07 + 0.12 * math.sin(t) ** 2 + 0.07 * max(0.0, -math.cos(t))

    rows = []
    thetas = [2 * math.pi * i / NT - math.pi for i in range(NT)]
    zl = [z_low(math.degrees(t)) for t in thetas]
    A = [a_of(t) for t in thetas]
    rows.append([(0.985, zl[i]) for i in range(NT)])                       # inside the head (hidden)
    rows.append([(A[i] - 0.03, zl[i] - 0.004) for i in range(NT)])          # the flat underside of the lip
    rows.append([(A[i] - 0.006, zl[i] + 0.02) for i in range(NT)])          # its rounded edge
    K1 = 40
    for k in range(1, K1 + 1):
        s = k / K1
        rows.append([(A[i], zl[i] + 0.035 + (ZD - zl[i] - 0.035) * s) for i in range(NT)])
    K2 = 40
    for k in range(1, K2):
        ph = (math.pi / 2) * k / K2
        cr, sz = math.cos(ph) ** (2.0 / P), math.sin(ph) ** (2.0 / P)
        rows.append([(A[i] * cr, ZD + B * sz) for i in range(NT)])

    def dang(a, b):
        return (a - b + 180.0) % 360.0 - 180.0

    # radial bumps (theta deg, z, amount, sigma theta deg, sigma z, sharpness of the fin)
    FLICKS = ((-84, 3.43, 0.40, 20, 0.10),     # his right, the upper flick (2D tip 38,76)
              (-97, 3.00, 0.27, 15, 0.08),     # his right, the lower flick (2D tip 44,99)
              (86, 3.14, 0.25, 17, 0.10),      # his left, the flick (2D tip 194,91)
              (72, 3.85, 0.07, 22, 0.16),      # his left, the lobe above it
              (-60, 3.72, 0.07, 26, 0.18))     # the top lock over his right
    # grooves (theta deg, z) to (theta deg, z): the parting and the edges of the big locks
    GROOVES = (((38, 3.98), (29, 3.74)), ((38, 3.98), (84, 3.24)), ((-88, 3.22), (-42, 3.44)), ((-74, 3.66), (-36, 3.70)))

    def shape(x, y, z):
        r = math.hypot(x, y)
        if r < 1e-6:
            return x, y, z + 0.04
        td = math.degrees(math.atan2(x, -y))
        d = 0.0
        for t0, z0, amt, st, sz_ in FLICKS:
            d += amt * math.exp(-(dang(td, t0) / st) ** 2 - ((z - z0) / sz_) ** 2)
        for (t1, z1), (t2, z2) in GROOVES:
            ax, az = math.radians(dang(t2, t1)) * 1.1, z2 - z1
            px, pz = math.radians(dang(td, t1)) * 1.1, z - z1
            tt = max(0.0, min(1.0, (px * ax + pz * az) / (ax * ax + az * az)))
            dd = math.hypot(px - tt * ax, pz - tt * az)
            d -= 0.03 * math.exp(-(dd / 0.05) ** 2) * math.sin(math.pi * tt) ** 0.5
        k = (r + d) / r
        # the top rounder and a little higher on his right of the parting, as the drawing
        up = 0.06 * math.exp(-((x + 0.25) ** 2 / 0.35 + (y + 0.1) ** 2 / 0.5)) * smoothstep(3.6, 4.1, z)
        return x * k, y * k, z + up

    bm = bmesh.new()
    vs = []
    for row in rows:
        vr = []
        for i, (r, z) in enumerate(row):
            t = thetas[i]
            vr.append(bm.verts.new(shape(r * math.sin(t), -r * math.cos(t), z)))
        vs.append(vr)
    pole = bm.verts.new(shape(0.0, 0.0, ZD + B))
    for a, b in zip(vs, vs[1:]):
        for i in range(NT):
            j = (i + 1) % NT
            bm.faces.new((a[i], a[j], b[j], b[i]))
    top = vs[-1]
    for i in range(NT):
        bm.faces.new((top[i], top[(i + 1) % NT], pole))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = F.mesh_obj('hair', bm, mat, smooth=True)
    fringe_lock(mat)
    return ob


def fringe_lock(mat):
    """the fat fringe lock: from the parting down onto the forehead, its tip at his right brow (2D centre line
    (140,58) (136,74) (128,90) (116,102) (103,109)); a swept round section, thick at the root, thin at the tip"""
    pts = [(140, 58, 1.08, 0.95), (136, 74, 1.13, 1.0), (128, 90, 1.13, 0.9), (116, 102, 1.10, 0.68), (103, 109, 1.07, 0.32)]
    cu = bpy.data.curves.new('fringe', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = 0.135
    cu.bevel_resolution = 6
    cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER')
    sp.use_smooth = True
    sp.bezier_points.add(len(pts) - 1)
    for bp, (px, py, rr, w) in zip(sp.bezier_points, pts):
        x = (px - 120.0) / PX
        bp.co = (x, -math.sqrt(max(0.0, rr * rr - x * x)), zof(py))
        bp.radius = w
        bp.handle_left_type = bp.handle_right_type = 'AUTO'
    ob = bpy.data.objects.new('fringe', cu)
    ob.data.materials.append(mat)
    return F.link(ob)


def torso(mat):
    """the minifigure torso: a trapezoid block, the print on its front face (2D x 64..176 at the top, 54..186 at
    the bottom of the frame)"""
    t, b, d = (176 - 120) / PX, (186 - 120) / PX, 0.62
    bm = bmesh.new()
    pts = [(-b, -d, TORSO_BOT), (b, -d, TORSO_BOT), (b, d, TORSO_BOT), (-b, d, TORSO_BOT),
           (-t, -d, TORSO_TOP), (t, -d, TORSO_TOP), (t, d, TORSO_TOP), (-t, d, TORSO_TOP)]
    v = [bm.verts.new(p) for p in pts]
    for f in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        bm.faces.new([v[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = F.mesh_obj('torso', bm, mat, smooth=True)
    bev = ob.modifiers.new('bev', 'BEVEL')
    bev.width, bev.segments, bev.limit_method = 0.07, 4, 'ANGLE'
    ob.modifiers.new('wn', 'WEIGHTED_NORMAL')
    return ob


def arms(mat):
    for s in (-1, 1):
        sx, sz, r = s * 1.15, 1.04, 0.28
        F.ellipsoid('shoulder', (sx, 0.0, sz), (r, r, r), mat, seg=48)
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=r, radius2=r * 1.04, depth=1.0)
        ob = F.mesh_obj('arm', bm, mat, smooth=True)
        # from the shoulder down and a little outwards, cut at the bottom of the bust
        ex, ez = s * 1.36, TORSO_BOT
        ob.location = ((sx + ex) / 2, 0.0, (sz + ez) / 2)
        ob.scale = (1.0, 1.0, math.hypot(ex - sx, ez - sz))
        ob.rotation_euler = (0.0, math.atan2(ex - sx, sz - ez) * -1.0, 0.0)


def build(print_png):
    img = bpy.data.images.load(print_png, check_existing=False)
    img.colorspace_settings.name = 'sRGB'
    img.alpha_mode = 'STRAIGHT'
    skin_print = abs_material('skin-print', '#F2C9A2', img)
    skin = abs_material('skin', '#F2C9A2')
    hair = abs_material('hair', '#73351C')
    suit_print = abs_material('suit-print', '#CE1126', img)
    suit = abs_material('suit', '#CE1126')
    cylinder('head', R, HEAD_BOT, Z0, skin_print, bevel=0.2)
    cylinder('stud', 0.46, Z0 - 0.06, Z0 + 0.33, skin, bevel=0.035, seg=64)   # under the hair piece
    cylinder('neck', 0.423, TORSO_TOP - 0.02, HEAD_BOT + 0.06, skin, seg=64)
    torso(suit_print)
    arms(suit)
    hair_piece(hair)


HEAD_VIEW = (0.30, -1.0, 0.18)


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True)
    ap.add_argument('--res', default='576x576')
    ap.add_argument('--samples', type=int, default=48)
    ap.add_argument('--print', dest='print_png', default='')
    ap.add_argument('--view', default='')
    a = ap.parse_args(argv)
    out = os.path.abspath(a.out)
    os.makedirs(out, exist_ok=True)
    print_png = os.path.abspath(a.print_png or os.path.join(out, 'head-print.png'))
    if not os.path.exists(print_png):
        raise SystemExit('missing the print texture %s: run node art/final/build/head.cjs first' % print_png)
    t0 = time.time()
    scene = bpy.context.scene
    F.clear_scene()
    F.setup(scene, tuple(int(v) for v in a.res.split('x')), a.samples, 2.0)
    build(print_png)
    F.sun('key', (0.5, -0.8, 0.9), 3.0, 12)
    F.sun('fill', (-0.8, -0.6, 0.3), 1.0, 30)
    F.sun('rim', (-0.3, 1.0, 0.6), 2.4, 8)
    F.frame_camera(scene, tuple(float(v) for v in a.view.split(',')) if a.view else HEAD_VIEW, 85.0, 1.0)
    bpy.ops.render.render(write_still=False)
    st = scene.render.image_settings
    st.file_format, st.color_mode, st.compression = 'PNG', 'RGBA', 15
    path = os.path.join(out, 'head-3d.png')
    bpy.data.images['Render Result'].save_render(path, scene=scene)
    dt = time.time() - t0
    print('RENDERED %s %.1fs' % (path, dt), flush=True)
    tf = os.path.join(out, 'times.json')
    old = {}
    if os.path.exists(tf):
        with open(tf, 'r', encoding='utf-8') as fh:
            old = json.load(fh)
    old['head'] = round(dt, 1)
    old['blender'] = bpy.app.version_string
    with open(tf, 'w', encoding='utf-8') as fh:
        json.dump(old, fh, indent=1)


if __name__ == '__main__':
    main()
