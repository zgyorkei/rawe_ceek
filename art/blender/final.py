"""RW.ART.FINAL: the Blender renders, run headless with the portable Blender 4.5 (from the repository root):

  blender.exe -b --factory-startup --python art/blender/final.py -- --out art/final/render
      [--subjects f1,f2,f3,f1a,fe,wec50,wec51,head] [--car-res 1200x600] [--head-res 576x576] [--samples 48]

What Blender is used for (the graphics rule: vector first, Blender only where vector cannot do it):
  * the three-quarter view of each series' car for the weekend card header (the user's RW.CARS.DESIGN Q5:
    "Yes, also a three-quarter view"), a true 3D view with gloss that a flat drawing cannot carry;
  * the 3D version of the driver head for the floating button (real plastic material and light).
The side profiles, the icons and the flat head are SVG (art/final/build).

Look: the user's mix of styles A and D: livery colours, a thin dark outline (Freestyle), soft gloss, a soft
ground shadow. The cars follow the side profiles of art/final/build/cars-geom.cjs: the same anchor points and
warp per car. Colours, shapes and numbers only: no logo, no wordmark, no sponsor mark. The head is Charles Leclerc
after the minifigure of LEGO set 77267, as the user asked (RW.ART.FINAL.FIX1), with no LEGO logo or wordmark.
Output: one transparent PNG per subject at 3x; art/final/build/renders.cjs makes the 1x, 2x and 3x PNG and WebP.
"""
import argparse
import math
import os
import sys
import time

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector


# ------------------------------------------------------------------ colours and materials

def _lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgba(hexcol):
    h = hexcol.lstrip('#')
    return tuple(_lin(int(h[i:i + 2], 16) / 255.0) for i in (0, 2, 4)) + (1.0,)


INK = '#050B16'
MATS = {}
WARP = {'x': lambda x: x, 'h': 1.0}


def warp_pt(x, z):
    return WARP['x'](x), z * WARP['h']


def material(name, hexcol, kind='paint', rules=None, rough=None):
    """kind: paint (gloss with coat), plastic, carbon, rubber, metal, glass, light, flat.
    rules: livery splits in object (= world) space, given in base coordinates and warped here:
      {'kind': 'above'|'below'|'band', 'p': ((x1, z1), (x2, z2)), 'w': band width, 'xmin', 'xmax', 'col'}"""
    key = (name, hexcol, kind)
    if key in MATS and not rules:
        return MATS[key]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = rgba(hexcol)
    r = {'paint': 0.22, 'plastic': 0.3, 'carbon': 0.42, 'rubber': 0.62, 'metal': 0.25, 'glass': 0.04, 'light': 0.3, 'flat': 0.5}[kind]
    if rough is not None:
        r = rough
    bsdf.inputs['Roughness'].default_value = r
    if kind == 'metal':
        bsdf.inputs['Metallic'].default_value = 0.9
    if kind in ('paint', 'glass', 'plastic'):
        bsdf.inputs['Coat Weight'].default_value = 0.7 if kind == 'paint' else 0.35
        bsdf.inputs['Coat Roughness'].default_value = 0.06
    if kind == 'light':
        bsdf.inputs['Emission Color'].default_value = rgba(hexcol)
        bsdf.inputs['Emission Strength'].default_value = 3.0
    if rules:
        tc = nt.nodes.new('ShaderNodeTexCoord')
        sep = nt.nodes.new('ShaderNodeSeparateXYZ')
        nt.links.new(tc.outputs['Object'], sep.inputs[0])
        X, Z = sep.outputs['X'], sep.outputs['Z']
        prev = None

        def math_node(op, a, b=None, c=None):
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

        for rl in rules:
            (x1, z1), (x2, z2) = [warp_pt(*p) for p in rl['p']]
            b = (z2 - z1) / (x2 - x1)
            a = z1 - b * x1
            d = math_node('SUBTRACT', math_node('MULTIPLY_ADD', X, -b, Z), a)        # z - (a + b x)
            if rl['kind'] == 'above':
                mask = math_node('GREATER_THAN', d, 0.0)
            elif rl['kind'] == 'below':
                mask = math_node('LESS_THAN', d, 0.0)
            else:
                w = rl['w'] * WARP['h']
                mask = math_node('MULTIPLY', math_node('GREATER_THAN', d, 0.0), math_node('LESS_THAN', d, w))
            if 'xmin' in rl:
                mask = math_node('MULTIPLY', mask, math_node('GREATER_THAN', X, WARP['x'](rl['xmin'])))
            if 'xmax' in rl:
                mask = math_node('MULTIPLY', mask, math_node('LESS_THAN', X, WARP['x'](rl['xmax'])))
            mix = nt.nodes.new('ShaderNodeMix')
            mix.data_type = 'RGBA'
            nt.links.new(mask, mix.inputs[0])
            if prev is None:
                mix.inputs[6].default_value = rgba(hexcol)
            else:
                nt.links.new(prev, mix.inputs[6])
            mix.inputs[7].default_value = rgba(rl['col'])
            prev = mix.outputs[2]
        nt.links.new(prev, bsdf.inputs['Base Color'])
    MATS[key] = m
    return m


# ------------------------------------------------------------------ geometry helpers

def car_coll():
    c = bpy.data.collections.get('rwsubject')
    if c is None:
        c = bpy.data.collections.new('rwsubject')
    if c.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(c)
    return c


def noline_coll():
    c = bpy.data.collections.get('rwnoline')
    if c is None:
        c = bpy.data.collections.new('rwnoline')
    if c.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(c)
    return c


def link(ob, outline=True):
    (car_coll() if outline else noline_coll()).objects.link(ob)
    return ob


def local_matrix(ob):
    return Matrix.LocRotScale(ob.location, ob.rotation_euler.to_quaternion(), ob.scale)


def bake(ob):
    mw = local_matrix(ob)
    for v in ob.data.vertices:
        v.co = mw @ v.co
    ob.matrix_world = Matrix.Identity(4)
    ob.data.update()
    return ob


def mesh_obj(name, bm, mat, smooth=True, mats=None, outline=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    ob.data.materials.append(mat)
    for extra in (mats or []):
        ob.data.materials.append(extra)
    for p in me.polygons:
        p.use_smooth = bool(smooth) and not (smooth == 'loft' and p.select)
        p.select = False
    return link(ob, outline)


def catmull(pts, closed, per=10):
    """the same curve as smooth() in cars-geom.cjs (a 'c' point is a corner), sampled into a polyline"""
    P = [(p[0], p[1], len(p) > 2 and p[2] == 'c') for p in pts]
    n = len(P)
    get = (lambda i: P[i % n]) if closed else (lambda i: P[max(0, min(n - 1, i))])
    out = []
    segs = n if closed else n - 1
    for i in range(segs):
        p0, p1, p2, p3 = get(i - 1), get(i), get(i + 1), get(i + 2)
        c1 = (p1[0] + (p2[0] - p1[0]) / 3, p1[1] + (p2[1] - p1[1]) / 3) if p1[2] else (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p2[0] - p1[0]) / 3, p2[1] - (p2[1] - p1[1]) / 3) if p2[2] else (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        for k in range(per):
            t = k / per
            mt = 1 - t
            x = mt ** 3 * p1[0] + 3 * mt * mt * t * c1[0] + 3 * mt * t * t * c2[0] + t ** 3 * p2[0]
            z = mt ** 3 * p1[1] + 3 * mt * mt * t * c1[1] + 3 * mt * t * t * c2[1] + t ** 3 * p2[1]
            out.append((x, z))
    if not closed:
        out.append((P[-1][0], P[-1][1]))
    # drop near duplicates
    clean = []
    for p in out:
        if not clean or abs(p[0] - clean[-1][0]) + abs(p[1] - clean[-1][1]) > 1e-5:
            clean.append(p)
    if closed and len(clean) > 2 and abs(clean[0][0] - clean[-1][0]) + abs(clean[0][1] - clean[-1][1]) < 1e-5:
        clean.pop()
    return clean


def plate(name, outline_xz, y0, y1, mat, closed_pts=True, per=8):
    """a flat part: a side-view outline (points as in cars-geom.cjs) extruded across y0..y1"""
    poly2 = catmull(outline_xz, True, per) if closed_pts else outline_xz
    bm = bmesh.new()
    vs = [bm.verts.new((x, y0, z)) for x, z in poly2]
    f = bm.faces.new(vs)
    res = bmesh.ops.extrude_face_region(bm, geom=[f])
    moved = [e for e in res['geom'] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=moved, vec=(0, y1 - y0, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    return mesh_obj(name, bm, mat, smooth=False)


class Loft:
    """a body of superellipse sections along x. fn(x) -> (zb, zt, yc, hw, n, taper); taper narrows the top."""

    def __init__(self, x0, x1, fn, N=90, K=40):
        self.x0, self.x1, self.fn, self.N, self.K = x0, x1, fn, N, K

    def section(self, x, t):
        zb, zt, yc, hw, n, taper = self.fn(x)
        c, s = math.cos(t), math.sin(t)
        e = 2.0 / n
        sy = math.copysign(abs(c) ** e, c)
        sz = math.copysign(abs(s) ** e, s)
        zc, hh = (zb + zt) / 2, (zt - zb) / 2
        w = hw * (1 - taper * (sz + 1) / 2)
        return yc + w * sy, zc + hh * sz

    def surf(self, x, z, side=1):
        """outer y (magnitude) of the surface at (x, z) on one side"""
        x = min(max(x, self.x0), self.x1)
        zb, zt, yc, hw, n, taper = self.fn(x)
        zc, hh = (zb + zt) / 2, max(1e-4, (zt - zb) / 2)
        s = max(-1.0, min(1.0, (z - zc) / hh))
        w = hw * (1 - taper * (s + 1) / 2) * max(0.0, 1 - abs(s) ** n) ** (1 / n)
        return yc + w if side > 0 else -yc + w

    def surf_in(self, x, z):
        return self.surf(x, z) if self.x0 <= x <= self.x1 else -1.0

    def build(self, name, mat, mirror=False, cap_mat=None):
        out = []
        for sgn in ((1, -1) if mirror else (1,)):
            bm = bmesh.new()
            rings = []
            for i in range(self.N + 1):
                x = self.x0 + (self.x1 - self.x0) * i / self.N
                ring = []
                for k in range(self.K):
                    t = 2 * math.pi * k / self.K
                    y, z = self.section(x, t)
                    ring.append(bm.verts.new((x, sgn * y, z)))
                rings.append(ring)
            for i in range(self.N):
                a, b = rings[i], rings[i + 1]
                for k in range(self.K):
                    k2 = (k + 1) % self.K
                    f = bm.faces.new((a[k], b[k], b[k2], a[k2]) if sgn > 0 else (a[k], a[k2], b[k2], b[k]))
            caps = []
            for ring, rev in ((rings[0], True), (rings[-1], False)):
                vs = list(reversed(ring)) if (rev == (sgn > 0)) else ring
                caps.append(bm.faces.new(vs))
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
            if cap_mat is not None:
                caps[-1].material_index = 1
            for f in caps:
                f.select = True
            ob = mesh_obj(name, bm, mat, smooth='loft', mats=[cap_mat] if cap_mat is not None else None)
            out.append(ob)
        return out


def keyed(stations, n=2.4, taper=0.0, yc=0.0):
    """fn(x) from key stations (x, zb, zt, hw[, yc]) with Catmull-Rom between them"""
    S = [tuple(s) + ((yc,) if len(s) == 4 else ()) for s in stations]

    def fn(x):
        if x <= S[0][0]:
            s = S[0]
            return s[1], s[2], s[4], s[3], n, taper
        if x >= S[-1][0]:
            s = S[-1]
            return s[1], s[2], s[4], s[3], n, taper
        i = 0
        while S[i + 1][0] < x:
            i += 1
        p0, p1, p2, p3 = S[max(0, i - 1)], S[i], S[i + 1], S[min(len(S) - 1, i + 2)]
        t = (x - p1[0]) / (p2[0] - p1[0])

        def cr(j):
            a, b, c, d = p0[j], p1[j], p2[j], p3[j]
            return 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3)
        return cr(1), cr(2), cr(4), max(0.002, cr(3)), n, taper
    return fn


def rod(name, p, q, r, mat):
    p, q = Vector(p), Vector(q)
    d = q - p
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=r, radius2=r, depth=d.length)
    ob = mesh_obj(name, bm, mat, smooth=True)
    ob.location = (p + q) / 2
    ob.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    return ob


def tube(name, pts, r, mat):
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = r
    cu.bevel_resolution = 4
    cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER')
    sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = p
        bp.handle_left_type = bp.handle_right_type = 'AUTO'
    ob = bpy.data.objects.new(name, cu)
    ob.data.materials.append(mat)
    return link(ob)


def ellipsoid(name, loc, scale, mat, rot=(0, 0, 0), seg=40):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=1.0)
    ob = mesh_obj(name, bm, mat, smooth=True)
    ob.location = loc
    ob.scale = scale
    ob.rotation_euler = [math.radians(a) for a in rot]
    return ob


def decal(name, poly_xz, surf, side, mat, off=0.004, cuts=3, closed_pts=False):
    """a flat shape in the side view (x, z) laid on a surface: surf(x, z) -> outer y magnitude"""
    pts = catmull(poly_xz, True, 8) if closed_pts else poly_xz
    bm = bmesh.new()
    vs = [bm.verts.new((x, 0, z)) for x, z in pts]
    bm.faces.new(vs)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    if cuts:
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True)
    for v in bm.verts:
        v.co.y = side * (surf(v.co.x, v.co.z) + off)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    ob = mesh_obj(name, bm, mat, smooth=True)
    for p in ob.data.polygons:
        if (p.normal.y > 0) != (side > 0):
            p.flip()
    return ob


def text_decal(name, body, x0, z0, size, surf, side, mat, off=0.005, skew=0.0):
    cu = bpy.data.curves.new(name, 'FONT')
    cu.body = body
    cu.size = size
    cu.shear = skew
    tob = link(bpy.data.objects.new(name + '-t', cu))
    deps = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tob.evaluated_get(deps))
    bpy.data.objects.remove(tob)
    bm = bmesh.new()
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    xs = [v.co.x for v in bm.verts]
    width = max(xs) - min(xs)
    umin = min(xs)
    for v in bm.verts:
        u, w = v.co.x - umin, v.co.y
        x = x0 + (u if side < 0 else width - u)
        z = z0 + w
        v.co.x, v.co.z = x, z
        v.co.y = side * (surf(x, z) + off)
    ob = mesh_obj(name, bm, mat, smooth=False)
    for p in ob.data.polygons:
        if (p.normal.y > 0) != (side > 0):
            p.flip()
    return ob


def wheel(name, x, yc, z, R, width, rim, outer, cover=False, spokes=5, band=None, disc_hex='#202329', spoke_hex='#C9D0D8'):
    """outer: +1 if the outer face is towards +y"""
    rubber = material('tyre', '#16171A', 'rubber')
    prof = []
    rr = R * rim
    cr = 0.045
    for (rho, a) in [(rr * 1.02, -width / 2), (R - cr, -width / 2)]:
        prof.append((rho, a))
    for k in range(1, 6):
        t = k / 6 * math.pi / 2
        prof.append((R - cr + cr * math.sin(t), -width / 2 + cr - cr * math.cos(t)))
    prof.append((R, width / 2 - cr))
    for k in range(1, 6):
        t = k / 6 * math.pi / 2
        prof.append((R - cr + cr * math.cos(t), width / 2 - cr + cr * math.sin(t)))
    prof.append((R - cr, width / 2))
    prof.append((rr * 1.02, width / 2))
    bm = bmesh.new()
    segs = 72
    rings = []
    for i in range(segs):
        ang = 2 * math.pi * i / segs
        ring = []
        for rho, a in prof:
            ring.append(bm.verts.new((x + rho * math.cos(ang), yc + outer * a, z + rho * math.sin(ang))))
        rings.append(ring)
    for i in range(segs):
        A, B = rings[i], rings[(i + 1) % segs]
        for j in range(len(prof) - 1):
            bm.faces.new((A[j], B[j], B[j + 1], A[j + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    objs = [mesh_obj(name + '-tyre', bm, rubber, smooth=True)]
    face_y = yc + outer * (width / 2 - 0.012)
    if band:
        bm = bmesh.new()
        r0, r1_ = 0.79 * R, 0.83 * R
        ring_a, ring_b = [], []
        for i in range(segs):
            ang = 2 * math.pi * i / segs
            ring_a.append(bm.verts.new((x + r0 * math.cos(ang), yc + outer * (width / 2 + 0.002), z + r0 * math.sin(ang))))
            ring_b.append(bm.verts.new((x + r1_ * math.cos(ang), yc + outer * (width / 2 + 0.002), z + r1_ * math.sin(ang))))
        for i in range(segs):
            bm.faces.new((ring_a[i], ring_a[(i + 1) % segs], ring_b[(i + 1) % segs], ring_b[i]))
        objs.append(mesh_obj(name + '-band', bm, material('band' + band, band, 'plastic'), smooth=False))
    # rim barrel (dark) and the face: a cover disc or spokes
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=rr * 1.02, radius2=rr * 1.02, depth=width * 0.9)
    barrel = mesh_obj(name + '-barrel', bm, material('barrel', '#121418', 'carbon'), smooth=True)
    barrel.location = (x, yc, z)
    barrel.rotation_euler = (math.radians(90), 0, 0)
    objs.append(barrel)
    if cover:
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=rr, radius2=rr * 0.9, depth=0.02)
        d = mesh_obj(name + '-cover', bm, material('disc' + disc_hex, disc_hex, 'paint'), smooth=True)
        d.location = (x, face_y, z)
        d.rotation_euler = (math.radians(-90 * outer), 0, 0)
        objs.append(d)
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=rr * 1.03, radius2=rr * 1.03, depth=0.012)
        lip = mesh_obj(name + '-lip', bm, material('lip', '#8E98A6', 'metal'), smooth=True)
        lip.location = (x, face_y - outer * 0.004, z)
        lip.rotation_euler = (math.radians(90), 0, 0)
        objs.append(lip)
    else:
        sm = material('spoke' + spoke_hex, spoke_hex, 'metal')
        for k in range(spokes):
            ang = 2 * math.pi * k / spokes + math.pi / 2
            p = (x + math.cos(ang) * rr * 0.2, face_y, z + math.sin(ang) * rr * 0.2)
            q = (x + math.cos(ang) * rr * 0.95, face_y - outer * 0.03, z + math.sin(ang) * rr * 0.95)
            objs.append(rod(name + '-sp%d' % k, p, q, rr * (0.07 if spokes <= 6 else 0.045), sm))
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=rr * 1.03, radius2=rr * 1.03, depth=0.03)
        lip = mesh_obj(name + '-lip', bm, sm, smooth=True)
        lip.location = (x, face_y - outer * 0.01, z)
        lip.rotation_euler = (math.radians(90), 0, 0)
        objs.append(lip)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=rr * 0.22, radius2=rr * 0.16, depth=0.04)
    hub = mesh_obj(name + '-hub', bm, material('hub', '#2B3038', 'metal'), smooth=True)
    hub.location = (x, face_y + outer * 0.012, z)
    hub.rotation_euler = (math.radians(-90 * outer), 0, 0)
    objs.append(hub)
    return objs


def warp_all(skip=()):
    """apply the car's warp (anchors and height scale) to every mesh built so far, in place"""
    for ob in list(bpy.context.scene.objects):
        if ob.name in skip or ob.get('nowarp'):
            continue
        if ob.type == 'CURVE':
            for sp in ob.data.splines:
                for bp in sp.bezier_points:
                    for attr in ('co', 'handle_left', 'handle_right'):
                        v = getattr(bp, attr)
                        setattr(bp, attr, (WARP['x'](v[0]), v[1], v[2] * WARP['h']))
            continue
        if ob.type != 'MESH':
            continue
        mw = local_matrix(ob)
        me = ob.data
        for v in me.vertices:
            w = mw @ v.co
            v.co = (WARP['x'](w.x), w.y, w.z * WARP['h'])
        ob.matrix_world = Matrix.Identity(4)
        me.update()
        ob['nowarp'] = True


# ------------------------------------------------------------------ the open-wheel cars

CARS = {
    # F1 Academy and Formula E: anchors as in cars-geom.cjs (base rear tip 0, rear axle 0.85, front axle 4.25, wing tip 5.43).
    # Formula 1, 2 and 3 have their own shapes in art/final/build/single-seaters.json (single_seater below).
    'f1a': dict(XA=0.70, XB=3.45, L=4.30, hs=0.95, rr=0.295, fr=0.280, rim=0.50, cover=False, num='32', fin='none', wing='f4', yw=0.88, spokes=5),
    'fe':  dict(XA=0.98, XB=4.08, L=5.12, hs=0.90, rr=0.350, fr=0.345, rim=0.66, cover=True, num='23', fin='none', wing='fe', yw=1.0),
}
PAL = {
    'f1':  dict(body='#D40000', cover='#F2F2F2', wing='#16181C', dark='#16181C', num='#F2F2F2', plate='#F2F2F2', acc='#F2F2F2', disc='#202329', band='#FFD200', helmet=('#CE1126', '#F5F5F5', '#89CFF0')),
    'f2':  dict(body='#1C5FD8', cover='#F2F5FA', wing='#0B1F4A', dark='#0B1428', num='#F2F5FA', plate='#F2F5FA', acc='#8CB4FF', disc='#1B1E24', band='#F2F2F2', helmet=('#F5F5F5', '#1C5FD8', '#0B1F4A')),
    'f3':  dict(body='#FF7A00', cover='#F7F3EC', wing='#16181C', dark='#16181C', num='#16181C', plate='#F7F3EC', acc='#16181C', disc='#1B1E24', band='#E8E8E8', helmet=('#FF7A00', '#F5F5F5', '#16181C')),
    'f1a': dict(body='#FFD500', cover='#FFD500', wing='#16181C', dark='#16181C', num='#16181C', plate='#F5F5F5', acc='#16181C', pink='#F0589B', blue='#8CCBEF', disc='#1B1E24', band='#FFD200', helmet=('#F0589B', '#16181C', '#8CCBEF')),
    'fe':  dict(body='#F4F7FB', cover='#F4F7FB', wing='#14161A', dark='#14171D', num='#0B1F4A', plate='#00B4FF', acc='#00B4FF', acc2='#0B1F4A', disc='#2A2F38', band='#00B4FF', helmet=('#F5F5F5', '#00B4FF', '#0B1F4A')),
}


def open_wheeler(cid):
    cfg, P = CARS[cid], PAL[cid]
    A, B = [0, 0.85, 4.25, 5.43], [0, cfg['XA'], cfg['XB'], cfg['L']]

    def wx(x):
        for i in range(3):
            if x <= A[i + 1] or i == 2:
                return B[i] + (x - A[i]) * (B[i + 1] - B[i]) / (A[i + 1] - A[i])
        return x
    WARP['x'], WARP['h'] = wx, cfg['hs']
    yw = cfg['yw']
    f1, f2, f3, f1a, fe = (cid == k for k in ('f1', 'f2', 'f3', 'f1a', 'fe'))
    dark = material('dark', P['dark'], 'carbon')
    wingm = material('wing-' + cid, P['wing'], 'carbon')

    # ---- chassis and nose, with the livery split
    rules = []
    if f1:
        rules = [dict(kind='below', p=((3.6, 0.30), (5.4, 0.205)), col=P['dark'])]
    if f1a:
        rules = [dict(kind='below', p=((3.6, 0.40), (5.4, 0.23)), col=P['dark'])]
    if fe:
        rules = [dict(kind='below', p=((3.4, 0.30), (5.4, 0.215)), col=P['acc'], xmin=3.4)]
    if f2:
        rules = [dict(kind='band', p=((3.5, 0.585), (4.9, 0.285)), w=0.03, col=P['acc'])]
    body_m = material('chassis-' + cid, P['body'], 'paint', rules=rules)
    nose_st = [(2.50, 0.10, 0.66, 0.38), (2.62, 0.10, 0.705, 0.40), (3.00, 0.10, 0.705, 0.38), (3.32, 0.11, 0.705, 0.34), (3.48, 0.12, 0.68, 0.30),
               (3.85, 0.18, 0.62, 0.22), (4.30, 0.22, 0.50, 0.15), (4.75, 0.20, 0.37, 0.10), (5.05, 0.18, 0.285, 0.075), (5.20, 0.19, 0.245, 0.05), (5.235, 0.205, 0.23, 0.02)]
    chassis = Loft(2.50, 5.235, keyed([(x, zb, zt, hw * yw) for x, zb, zt, hw in nose_st], n=3.0), N=110)
    chassis.build('chassis', body_m)
    ellipsoid('cockpit', (2.98, 0, 0.705), (0.36, 0.24 * yw, 0.035), dark)

    # ---- engine cover with the airbox, and its livery
    crules = []
    if f1:
        crules = [dict(kind='above', p=((1.0, 0.47), (2.4, 0.77)), col=P['cover'])]
    if f2:
        crules = [dict(kind='above', p=((1.0, 0.49), (2.4, 0.80)), col=P['cover'])]
    if f3:
        crules = [dict(kind='above', p=((1.0, 0.455), (2.4, 0.72)), col=P['cover']), dict(kind='band', p=((1.0, 0.43), (2.4, 0.695)), w=0.025, col=P['acc'])]
    if f1a:
        crules = [dict(kind='below', p=((1.0, 0.38), (2.6, 0.50)), col=P['dark'])]
    if fe:
        crules = [dict(kind='band', p=((1.0, 0.475), (2.4, 0.68)), w=0.04, col=P['acc'])]
    cover_m = material('cover-' + cid, P['body'], 'paint', rules=crules)
    if fe:
        cov_st = [(0.70, 0.30, 0.42, 0.13), (1.2, 0.28, 0.46, 0.18), (1.8, 0.30, 0.54, 0.22), (2.25, 0.36, 0.64, 0.24), (2.45, 0.45, 0.74, 0.22), (2.56, 0.55, 0.80, 0.16), (2.66, 0.62, 0.74, 0.12)]
        taper = 0.45
    else:
        cov_st = [(0.70, 0.30, 0.43, 0.13), (1.10, 0.28, 0.50, 0.17), (1.50, 0.29, 0.565, 0.20), (1.85, 0.31, 0.645, 0.23), (2.12, 0.34, 0.74, 0.25),
                  (2.32, 0.40, 0.86, 0.26), (2.44, 0.45, 0.935, 0.26), (2.55, 0.50, 0.955, 0.25), (2.64, 0.56, 0.90, 0.22), (2.69, 0.62, 0.78, 0.17)]
        taper = 0.62
    Loft(0.70, 2.69 if not fe else 2.66, keyed([(x, zb, zt, hw * yw) for x, zb, zt, hw in cov_st], n=2.3, taper=taper), N=90).build('cover', cover_m)
    if not fe:
        ellipsoid('airbox', (2.645, 0, 0.885), (0.03, 0.085 * yw, 0.055), dark)
    # shark fin
    if cfg['fin'] == 'serrated':
        fin = [(0.98, 0.47), (1.00, 0.585), (1.06, 0.60), (1.10, 0.585), (1.16, 0.615), (1.20, 0.60), (1.26, 0.63), (1.30, 0.615), (1.36, 0.645), (1.7, 0.705), (2.06, 0.80), (2.30, 0.895), (2.34, 0.85), (1.9, 0.62), (1.4, 0.52), (1.05, 0.46)]
        plate('fin', [(x, z) for x, z in fin], -0.006, 0.006, material('fin-' + cid, P['cover'], 'paint'), closed_pts=False)
    elif cfg['fin'] in ('plain', 'small'):
        up = 0.06 if cfg['fin'] == 'plain' else 0.035
        plate('fin', [(1.08, 0.49, 'c'), (1.10, 0.56 + up * 0.5, 'c'), (1.7, 0.67 + up * 0.4), (2.30, 0.89, 'c'), (2.32, 0.84, 'c'), (1.8, 0.60), (1.15, 0.48, 'c')], -0.006, 0.006, material('fin-' + cid, P['cover'], 'paint'))

    # ---- sidepods (both sides) and their livery
    prules = []
    if f1:
        prules = [dict(kind='below', p=((1.3, 0.21), (3.4, 0.31)), col=P['dark'])]
    if f2:
        prules = [dict(kind='below', p=((1.3, 0.19), (3.4, 0.26)), col=P['cover']), dict(kind='band', p=((1.5, 0.29), (3.3, 0.44)), w=0.022, col=P['acc'])]
    if f3:
        prules = [dict(kind='below', p=((1.3, 0.19), (3.4, 0.27)), col=P['acc']), dict(kind='band', p=((1.5, 0.315), (3.3, 0.455)), w=0.03, col=P['cover'])]
    if f1a:
        prules = [dict(kind='below', p=((1.3, 0.20), (3.4, 0.25)), col=P['dark']), dict(kind='band', p=((1.4, 0.417), (3.3, 0.532)), w=0.026, col=P['pink']),
                  dict(kind='band', p=((1.4, 0.382), (3.3, 0.497)), w=0.026, col=P['blue'])]
    if fe:
        prules = [dict(kind='below', p=((1.3, 0.17), (3.4, 0.25)), col=P['acc']), dict(kind='band', p=((1.5, 0.29), (3.3, 0.42)), w=0.02, col=P['acc2'])]
    pod_m = material('pod-' + cid, P['body'], 'paint', rules=prules)
    pod_st = [(1.45, 0.11, 0.33, 0.12, 0.22), (1.90, 0.11, 0.42, 0.30, 0.34), (2.50, 0.11, 0.52, 0.38, 0.38), (2.95, 0.17, 0.565, 0.38, 0.40), (3.15, 0.32, 0.57, 0.34, 0.42), (3.24, 0.45, 0.53, 0.28, 0.44)]
    pod = Loft(1.45, 3.24, keyed([(x, zb, zt, hw * yw, yc * yw) for x, zb, zt, hw, yc in pod_st], n=3.6), N=80)
    pod.build('pod', pod_m, mirror=True, cap_mat=dark)
    if f1a:
        # a plain, generic chequer band (two rows of squares) on both pods
        x0, x1, nsq, sq = 1.72, 2.86, 10, 0.05
        white = material('chq-w', '#F5F5F5', 'paint')
        blk = material('chq-b', '#16181C', 'paint')
        base = lambda x: 0.255 + (x - x0) * 0.035
        for side in (-1, 1):
            decal('chq-bg', [(x0, base(x0)), (x1, base(x1)), (x1, base(x1) + 2 * sq), (x0, base(x0) + 2 * sq)], lambda x, z: pod.surf(x, z), side, white, off=0.003, cuts=4)
            for i in range(nsq):
                xa, xb = x0 + (x1 - x0) * i / nsq, x0 + (x1 - x0) * (i + 1) / nsq
                for row in range(2):
                    if (i + row) % 2:
                        continue
                    bl, br = base(xa) + row * sq, base(xb) + row * sq
                    decal('chq', [(xa, bl), (xb, br), (xb, br + sq), (xa, bl + sq)], lambda x, z: pod.surf(x, z), side, blk, off=0.005, cuts=2)

    # ---- floor, diffuser, crash structure and rain light
    bm = bmesh.new()
    pts = [(1.0, -0.80), (3.55, -0.80), (4.0, -0.42), (4.0, 0.42), (3.55, 0.80), (1.0, 0.80)]
    vs = [bm.verts.new((x, y * yw, 0.035)) for x, y in pts]
    f = bm.faces.new(vs)
    ex = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, verts=[e for e in ex['geom'] if isinstance(e, bmesh.types.BMVert)], vec=(0, 0, 0.04))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    mesh_obj('floor', bm, dark, smooth=False)
    Loft(0.42, 1.05, keyed([(0.42, 0.20, 0.32, 0.42 * yw), (0.80, 0.07, 0.25, 0.46 * yw), (1.05, 0.04, 0.12, 0.48 * yw)], n=6), N=20).build('diffuser', dark)
    Loft(0.30, 0.80, keyed([(0.30, 0.30, 0.41, 0.06), (0.80, 0.30, 0.45, 0.12)], n=3), N=12).build('crash', dark)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    light = mesh_obj('rainlight', bm, material('rain', '#FF2B2B', 'light'), smooth=False)
    light.location, light.scale = (0.296, 0, 0.36), (0.01, 0.05, 0.05)

    # ---- rear wing: endplates, the two elements, the swan neck
    if fe:
        ep = [(0.06, 0.40, 'c'), (0.02, 0.62, 'c'), (0.10, 0.70), (0.62, 0.70, 'c'), (0.70, 0.64, 'c'), (0.66, 0.46), (0.45, 0.40, 'c')]
        el = [[(0.12, 0.59, 'c'), (0.36, 0.605), (0.58, 0.59, 'c'), (0.58, 0.57, 'c'), (0.36, 0.572), (0.14, 0.574, 'c')]]
        yep = 0.46
    elif f1a:
        ep = [(0.04, 0.55, 'c'), (0.02, 0.96, 'c'), (0.66, 0.985, 'c'), (0.70, 0.93, 'c'), (0.66, 0.56, 'c'), (0.50, 0.53, 'c')]
        el = [[(0.08, 0.84, 'c'), (0.34, 0.86), (0.62, 0.845, 'c'), (0.62, 0.815, 'c'), (0.34, 0.82), (0.09, 0.825, 'c')], [(0.06, 0.92, 'c'), (0.3, 0.935), (0.5, 0.925, 'c'), (0.5, 0.90, 'c'), (0.3, 0.905), (0.07, 0.905, 'c')]]
        yep = 0.40
    else:
        ep = [(0.05, 0.58, 'c'), (0.00, 0.80), (0.02, 0.95, 'c'), (0.08, 0.99), (0.64, 0.99, 'c'), (0.73, 0.95, 'c'), (0.72, 0.86, 'c'), (0.50, 0.80), (0.32, 0.70), (0.22, 0.58, 'c')]
        el = [[(0.07, 0.84, 'c'), (0.32, 0.862), (0.66, 0.85, 'c'), (0.66, 0.822, 'c'), (0.32, 0.826), (0.09, 0.826, 'c')], [(0.06, 0.945, 'c'), (0.26, 0.962), (0.48, 0.95, 'c'), (0.48, 0.926, 'c'), (0.26, 0.93), (0.07, 0.932, 'c')]]
        yep = 0.50
    yep *= yw
    epm = material('endplate-' + cid, P['acc'] if fe else P['wing'], 'carbon' if not fe else 'paint')
    for s in (-1, 1):
        plate('endplate', ep, s * yep, s * (yep - 0.02), epm)
    for i, e in enumerate(el):
        plate('rw%d' % i, e, -yep + 0.01, yep - 0.01, wingm)
    if not fe:
        tube('swan', [(0.74, 0, 0.44), (0.62, 0, 0.56), (0.46, 0, 0.70), (0.38, 0, 0.82)], 0.02, dark)
    if not fe:
        for s in (-1, 1):
            text_decal('epnum', cfg['num'], 0.045 if not f1a else 0.16, 0.655 if not f1a else 0.64, 0.12, lambda x, z: yep, s, material('plate-' + cid, P['plate'], 'flat'), off=0.002)
    if f1a:
        for s in (-1, 1):
            decal('ep-pink', [(0.05, 0.925), (0.64, 0.94), (0.64, 0.955), (0.05, 0.94)], lambda x, z: yep, s, material('pink', P['pink'], 'paint'), off=0.002, cuts=1)
            decal('ep-blue', [(0.05, 0.895), (0.64, 0.91), (0.64, 0.925), (0.05, 0.91)], lambda x, z: yep, s, material('blue', P['blue'], 'paint'), off=0.002, cuts=1)

    # ---- front wing
    fw = 0.88 * yw
    if cfg['wing'] == 'f1':
        fep = [(4.66, 0.05, 'c'), (5.40, 0.05, 'c'), (5.43, 0.095), (5.32, 0.14), (5.04, 0.20), (4.80, 0.27, 'c'), (4.66, 0.25, 'c')]
        fel = [[(4.72, 0.075, 'c'), (5.05, 0.068), (5.36, 0.07, 'c'), (5.36, 0.092, 'c'), (5.05, 0.094), (4.74, 0.10, 'c')],
               [(4.72, 0.125, 'c'), (4.95, 0.12), (5.18, 0.115, 'c'), (5.16, 0.137, 'c'), (4.95, 0.15), (4.73, 0.16, 'c')],
               [(4.72, 0.185, 'c'), (4.86, 0.18), (4.98, 0.18, 'c'), (4.96, 0.20, 'c'), (4.85, 0.215), (4.73, 0.225, 'c')]]
        fepm = wingm
    elif cfg['wing'] == 'big':
        fep = [(4.66, 0.05, 'c'), (5.43, 0.05, 'c'), (5.43, 0.20, 'c'), (5.30, 0.235), (4.90, 0.27), (4.70, 0.285, 'c')]
        fel = [[(4.72, 0.075, 'c'), (5.05, 0.066), (5.37, 0.07, 'c'), (5.37, 0.095, 'c'), (5.05, 0.097), (4.74, 0.103, 'c')],
               [(4.72, 0.13, 'c'), (4.98, 0.125), (5.24, 0.12, 'c'), (5.22, 0.145, 'c'), (4.98, 0.158), (4.73, 0.17, 'c')],
               [(4.72, 0.195, 'c'), (4.90, 0.19), (5.06, 0.188, 'c'), (5.04, 0.212, 'c'), (4.88, 0.226), (4.73, 0.236, 'c')]]
        fepm = material('fep-' + cid, P['acc'] if f2 else P['body'], 'paint', rules=[dict(kind='below', p=((4.6, 0.25), (5.5, 0.18)), col=P['wing'])])
    elif cfg['wing'] == 'f4':
        fep = [(4.70, 0.06, 'c'), (5.43, 0.06, 'c'), (5.43, 0.26, 'c'), (5.20, 0.29, 'c'), (4.74, 0.25, 'c')]
        fel = [[(4.62, 0.08, 'c'), (5.0, 0.07), (5.40, 0.075, 'c'), (5.42, 0.11, 'c'), (5.0, 0.11), (4.64, 0.12, 'c')],
               [(4.62, 0.14, 'c'), (4.92, 0.14), (5.10, 0.13, 'c'), (5.10, 0.165, 'c'), (4.90, 0.185), (4.63, 0.20, 'c')]]
        fepm = material('fep-' + cid, P['wing'], 'carbon', rules=[dict(kind='band', p=((4.8, 0.205), (5.4, 0.225)), w=0.016, col=P['pink']), dict(kind='band', p=((4.8, 0.18), (5.4, 0.195)), w=0.016, col=P['blue'])])
    else:
        fep = [(4.98, 0.06, 'c'), (5.43, 0.06, 'c'), (5.43, 0.16, 'c'), (5.06, 0.17, 'c')]
        fel = [[(4.98, 0.06, 'c'), (5.43, 0.06, 'c'), (5.43, 0.10, 'c'), (5.0, 0.105, 'c')]]
        fepm = material('fep-' + cid, P['acc'], 'paint')
    for s in (-1, 1):
        plate('fep', fep, s * fw, s * (fw - 0.02), fepm)
    for i, e in enumerate(fel):
        plate('fw%d' % i, e, -fw + 0.01, fw - 0.01, wingm)
    for s in (-1, 1):
        rod('pylon', (5.02, s * 0.05, 0.19), (5.0, s * 0.05, 0.09), 0.012, dark)

    # ---- suspension (both sides)
    sus = material('sus', '#15171B', 'carbon', rough=0.7)
    for s in (-1, 1):
        S_ = lambda y: s * y * yw
        for a, b in (((4.02, 0.16, 0.50), (4.25, 0.66, 0.45)),
                     ((4.06, 0.14, 0.26), (4.25, 0.68, 0.27)),
                     ((4.10, 0.12, 0.37), (4.30, 0.66, 0.36)),
                     ((1.45, 0.14, 0.46), (0.85, 0.64, 0.47)), ((1.05, 0.14, 0.46), (0.85, 0.64, 0.47)),
                     ((1.50, 0.14, 0.20), (0.85, 0.66, 0.22)), ((1.10, 0.14, 0.20), (0.85, 0.66, 0.22))):
            rod('arm', (a[0], S_(a[1]), a[2]), (b[0], S_(b[1]), b[2]), 0.011, sus)

    # ---- halo and mirrors
    halo_m = material('halo-' + cid, '#1D2026', 'paint')
    for s in (-1, 1):
        tube('halo', [(2.70, s * 0.23 * yw, 0.70), (2.78, s * 0.225 * yw, 0.84), (2.96, s * 0.19 * yw, 0.915), (3.15, s * 0.11 * yw, 0.925), (3.30, 0, 0.89)], 0.022, halo_m)
    tube('halo-pillar', [(3.30, 0, 0.89), (3.40, 0, 0.80), (3.47, 0, 0.69)], 0.022, halo_m)
    for s in (-1, 1):
        rod('mirror-stalk', (3.32, s * 0.34 * yw, 0.70), (3.33, s * 0.42 * yw, 0.76), 0.008, dark)
        ellipsoid('mirror', (3.33, s * 0.44 * yw, 0.765), (0.06, 0.035, 0.025), material('mirror-' + cid, P['acc'] if fe else P['body'], 'paint'))

    # ---- Formula E: pods ahead of the front wheels
    if fe:
        fpod = Loft(4.52, 5.10, keyed([(4.52, 0.12, 0.34, 0.12, 0.80), (4.72, 0.10, 0.42, 0.16, 0.80), (5.0, 0.10, 0.33, 0.15, 0.80), (5.10, 0.12, 0.16, 0.10, 0.80)], n=2.4), N=30)
        fpod.build('fepod', material('fepod', P['body'], 'paint', rules=[dict(kind='band', p=((4.6, 0.30), (5.02, 0.27)), w=0.03, col=P['acc'])]), mirror=True)

    # ---- numbers on the nose (both sides)
    numm = material('num-' + cid, P['num'], 'flat')
    for s in (-1, 1):
        text_decal('nosenum', cfg['num'], 4.64, 0.232, 0.12, lambda x, z: chassis.surf(x, z), s, numm, off=0.004, skew=0.12)

    warp_all()

    # ---- built in the final coordinates: wheels and the helmet (kept round)
    for s in (-1, 1):
        for xa, r, w, tw in ((cfg['XA'], cfg['rr'], 0.38, 0.76), (cfg['XB'], cfg['fr'], 0.30, 0.80)):
            wheel('wheel', xa, s * tw * yw, r, r, w * (0.9 if f1a else 1.0), cfg['rim'], s, cover=cfg['cover'], spokes=cfg.get('spokes', 5),
                  band=P.get('band'), disc_hex=P['disc'])
    hx, hz, hr = wx(2.885), 0.80 * cfg['hs'], (0.125 if f1a else 0.13)
    top, low, line = P['helmet']
    hm = material('helmet-' + cid, low, 'paint', rules=[
        dict(kind='above', p=((hx - 2 * hr, hz - 0.05 * hr), (hx + 2 * hr, hz + 0.3 * hr)), col=top),
        dict(kind='band', p=((hx - 2 * hr, hz - 0.18 * hr), (hx + 2 * hr, hz + 0.17 * hr)), w=0.12 * hr, col=line),
        dict(kind='band', p=((hx - 2 * hr, hz - 0.5 * hr), (hx + 2 * hr, hz - 0.3 * hr)), w=0.5 * hr, col='#14161A', xmin=hx + 0.25 * hr)])
    WARP['x'], WARP['h'] = (lambda x: x), 1.0   # helmet rules are already final
    bake(ellipsoid('helmet', (hx, 0, hz), (hr * 1.05, hr * 0.92, hr), hm))
    return cfg['L'], 1.9 * yw


# ------------------------------------------------------------------ Formula 1, 2 and 3: each car's own shape

SS = {}
RIM_TONE = {'dark': '#3C424B', 'silver': '#B9C1CC', 'black': '#1E2126'}


def load_ss():
    """the shapes the side profiles use too (art/final/build/single-seaters.json), so the menu and the header match"""
    if not SS:
        import json
        here = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.path.join(os.getcwd(), 'art', 'blender')
        with open(os.path.join(here, '..', 'final', 'build', 'single-seaters.json'), 'r', encoding='utf-8') as fh:
            SS.update(json.load(fh))
    return SS


def bend(ob, fn):
    """move each vertex up by fn(y): the crescent rear wing of the F2, the front wing elements rising to the nose"""
    for v in ob.data.vertices:
        v.co.z += fn(v.co.y)
    ob.data.update()
    return ob


def single_seater(cid):
    """RW.ART.FINAL.FIX1 (the user, 11 Dec: "the weekend car header cars for F1, F2 and F3 all look the same, only the
    colours differ"): the Ferrari SF-26, the Dallara F2 2024 and the Dallara F3 2025, each from its own shape"""
    D, P = load_ss()[cid], PAL[cid]
    WARP['x'], WARP['h'] = (lambda x: x), 1.0
    extra = {'under': '#121418', 'halo': '#1D2026', 'numPlate': P['plate']}
    col = lambda role: extra.get(role) or P[role]

    def rules(lst):
        out = []
        for r in lst:
            d = dict(kind=r['kind'], p=tuple(tuple(q) for q in r['p']), w=r.get('w', 0.0), col=col(r['col']))
            for k in ('xmin', 'xmax'):
                if k in r:
                    d[k] = r[k]
            out.append(d)
        return out

    def loft(part, name, mat, mirror=False, cap=None, N=100):
        st = part['st']
        lo = Loft(st[0][0], st[-1][0], keyed([tuple(s) for s in st], n=part['n'], taper=part.get('taper', 0.0)), N=N)
        lo.build(name, mat, mirror=mirror, cap_mat=cap)
        return lo

    def outline(pts):
        return [tuple(p) for p in pts]
    XA, XB, rr, fr = D['XA'], D['XB'], D['rr'], D['fr']
    dark = material('dark', P['dark'], 'carbon')
    wingm = material('wing-' + cid, P['wing'], 'carbon')
    paint_or_carbon = lambda role: 'carbon' if role in ('wing', 'dark', 'under') else 'paint'

    # ---- chassis and nose, the cockpit opening
    chassis = loft(D['chassis'], 'chassis', material('chassis-' + cid, P['body'], 'paint', rules=rules(D['chassis']['rules'])), N=110)
    cx, cz, sx, sy = D['cockpit']
    ellipsoid('cockpit', (cx, 0, cz), (sx, sy, 0.035), dark)
    chz = D['chassis']['st'][3][2]

    # ---- engine cover with the airbox, the intake, the roll-hoop camera, the fin
    loft(D['cover'], 'cover', material('cover-' + cid, P['body'], 'paint', rules=rules(D['cover']['rules'])), N=90)
    ix, iz, isx, isy, isz = D['intake']['ball']
    ellipsoid('intake', (ix, 0, iz), (isx, isy, isz), material('intake', '#07080B', 'carbon', rough=0.8))
    t0, tz0, t1, tz1 = D['tcam']
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    tc = mesh_obj('tcam', bm, dark, smooth=False)
    tc.location, tc.scale = ((t0 + t1) / 2, 0, (tz0 + tz1) / 2), (t1 - t0, 0.15, tz1 - tz0)
    if D.get('fin'):
        fin = D['fin']
        frules = [dict(kind='band', p=((0.62, 0.815), (2.46, 1.025)), w=0.022, col=col(fin['stripe']))] if fin.get('stripe') else None
        plate('fin', outline(fin['pts']), -0.007, 0.007, material('fin-' + cid, col(fin['col']), 'paint', rules=frules), closed_pts=bool(fin['smooth']))

    # ---- sidepods (both sides) with their livery and the dark inlet
    pod = loft(D['pod'], 'pod', material('pod-' + cid, P['body'], 'paint', rules=rules(D['pod']['rules'])), mirror=True, cap=material('inlet', '#07080B', 'carbon', rough=0.8), N=80)

    # ---- floor (the plank and its outer edges), diffuser, crash structure, rain light
    tr = D['trackR'] + 0.02
    bm = bmesh.new()
    pts = [(XA + 0.22, -tr), (XB - 0.40, -tr), (XB - 0.05, -0.42), (XB - 0.05, 0.42), (XB - 0.40, tr), (XA + 0.22, tr)]
    f = bm.faces.new([bm.verts.new((x, y, 0.035)) for x, y in pts])
    ex = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, verts=[e for e in ex['geom'] if isinstance(e, bmesh.types.BMVert)], vec=(0, 0, 0.03))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    mesh_obj('floor', bm, dark, smooth=False)
    for s in (-1, 1):
        plate('flooredge', outline(D['floor']), s * tr, s * (tr - 0.02), dark)
    Loft(0.42, 1.05, keyed([(0.42, 0.20, 0.32, 0.42), (0.80, 0.07, 0.25, 0.46), (1.05, 0.04, 0.12, 0.48)], n=6), N=20).build('diffuser', dark)
    Loft(0.30, 0.80, keyed([(0.30, 0.30, 0.41, 0.06), (0.80, 0.30, 0.45, 0.12)], n=3), N=12).build('crash', dark)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    light = mesh_obj('rainlight', bm, material('rain', '#FF2B2B', 'light'), smooth=False)
    light.location, light.scale = (0.296, 0, 0.36), (0.01, 0.05, 0.05)

    # ---- rear wing: endplates, the elements (the F2's crescent), the beam wing, the pylon, the endplate numbers
    rw = D['rw']
    yep = rw['yep']
    epm = material('endplate-' + cid, col(rw['epCol']), paint_or_carbon(rw['epCol']))
    for s in (-1, 1):
        plate('endplate', outline(rw['ep']), s * yep, s * (yep - 0.02), epm)
    for i, e in enumerate(rw['el']):
        ob = plate('rw%d' % i, outline(e), -yep + 0.01, yep - 0.01, wingm)
        if rw['bend']:
            bend(ob, lambda y, b=rw['bend']: b * (abs(y) / yep) ** 2 - b)
    if rw.get('beam'):
        plate('beam', outline(rw['beam']), -0.36, 0.36, wingm)
    tube('swan', [(x, 0, z) for x, z in rw['pylon']] + [(rw['pylon'][-1][0] - 0.06, 0, rw['el'][0][1][1] - 0.01)], 0.022, dark)
    numc = P['num'] if rw['epCol'] == 'body' else P['plate']
    for s in (-1, 1):
        text_decal('epnum', D['num'], rw['numX'], rw['numH'], rw['numHm'] * 1.27, lambda x, z: yep, s, material('epnum-' + cid, numc, 'flat'), off=0.002)

    # ---- front wing: endplates, the elements (rising to the nose on the F2), the pylons
    fwd = D['fw']
    fw = fwd['w']
    fepm = material('fep-' + cid, col(fwd['epCol']), paint_or_carbon(fwd['epCol']))
    for s in (-1, 1):
        plate('fep', outline(fwd['ep']), s * fw, s * (fw - 0.02), fepm)
    for i, e in enumerate(fwd['el']):
        ob = plate('fw%d' % i, outline(e), -fw + 0.01, fw - 0.01, wingm)
        if fwd['bend']:
            bend(ob, lambda y, b=fwd['bend']: b * max(0.0, 1 - abs(y) / (fw * 0.85)) ** 1.5)
    (px_, pz0), (_, pz1) = fwd['pylons']
    for s in (-1, 1):
        rod('pylon', (px_, s * 0.07, pz0), (px_, s * 0.07, pz1), 0.014, dark)

    # ---- suspension, both sides: front wishbones, track rod and push-rod; rear wishbones
    sus = material('sus', '#15171B', 'carbon', rough=0.7)
    oF = D['trackF'] - D['tyreF'] / 2 + 0.03
    oR = D['trackR'] - D['tyreR'] / 2 + 0.03
    for s in (-1, 1):
        for a, b in (((XB - 0.40, 0.14, min(chz - 0.06, fr + 0.17)), (XB, oF, fr + 0.10)), ((XB - 0.10, 0.14, min(chz - 0.08, fr + 0.15)), (XB, oF, fr + 0.10)),
                     ((XB - 0.46, 0.12, 0.22), (XB, oF, fr - 0.09)), ((XB - 0.12, 0.12, 0.21), (XB, oF, fr - 0.09)),
                     ((XB - 0.42, 0.12, fr + 0.02), (XB + 0.06, oF, fr + 0.01)),
                     ((XB - 0.30, 0.16, min(chz - 0.04, fr + 0.22)), (XB - 0.03, oF - 0.04, fr - 0.08)),
                     ((XA + 0.63, 0.14, rr + 0.11), (XA, oR, rr + 0.11)), ((XA + 0.25, 0.14, rr + 0.11), (XA, oR, rr + 0.11)),
                     ((XA + 0.67, 0.14, rr - 0.14), (XA, oR, rr - 0.13)), ((XA + 0.28, 0.14, rr - 0.14), (XA, oR, rr - 0.13))):
            rod('arm', (a[0], s * a[1], a[2]), (b[0], s * b[1], b[2]), 0.011, sus)

    # ---- halo and mirrors
    H = D['halo']
    halo_m = material('halo-' + cid, col(D['haloCol']), 'paint')
    for s in (-1, 1):
        tube('halo', [(H[0][0], s * 0.23, H[0][1]), (H[1][0], s * 0.225, H[1][1]), (H[2][0], s * 0.19, H[2][1]), (H[3][0], s * 0.11, H[3][1]), (H[4][0], 0, H[4][1])], 0.022, halo_m)
    tube('halo-pillar', [(H[4][0], 0, H[4][1]), ((H[4][0] + H[5][0]) / 2, 0, (H[4][1] + H[5][1]) / 2 + 0.015), (H[5][0], 0, H[5][1])], 0.022, halo_m)
    mx, mz, my = D['mirror']
    for s in (-1, 1):
        if D.get('mirrorStalk'):
            rod('mirror-stalk', (mx - 0.07, s * 0.30, mz - 0.11), (mx - 0.01, s * (my - 0.03), mz - 0.01), 0.009, dark)
        else:
            rod('mirror-stalk', (mx - 0.04, s * (my - 0.10), mz - 0.07), (mx - 0.01, s * (my - 0.02), mz - 0.01), 0.008, dark)
        ellipsoid('mirror', (mx, s * my, mz), (0.065, 0.038, 0.027), material('mirror-' + cid, col(D['mirrorCol']), 'paint'))

    # ---- numbers on the nose (both sides)
    nx, nz, nh = D['noseNum']
    numm = material('num-' + cid, P['num'], 'flat')
    for s in (-1, 1):
        text_decal('nosenum', D['num'], nx, nz, nh * 1.4, lambda x, z: chassis.surf(x, z), s, numm, off=0.004, skew=0.12)

    # ---- wheels and the helmet
    for s in (-1, 1):
        for xa, r, w, tw in ((XA, rr, D['tyreR'], D['trackR']), (XB, fr, D['tyreF'], D['trackF'])):
            wheel('wheel', xa, s * tw, r, r, w, D['rim'], s, cover=False, spokes=D['spokes'], band=P.get('band'), disc_hex=P['disc'], spoke_hex=RIM_TONE[D['rimTone']])
    hx, hz, hr = D['helmet']
    top, low, line = P['helmet']
    hm = material('helmet-' + cid, low, 'paint', rules=[
        dict(kind='above', p=((hx - 2 * hr, hz - 0.05 * hr), (hx + 2 * hr, hz + 0.3 * hr)), col=top),
        dict(kind='band', p=((hx - 2 * hr, hz - 0.18 * hr), (hx + 2 * hr, hz + 0.17 * hr)), w=0.12 * hr, col=line),
        dict(kind='band', p=((hx - 2 * hr, hz - 0.5 * hr), (hx + 2 * hr, hz - 0.3 * hr)), w=0.5 * hr, col='#14161A', xmin=hx + 0.25 * hr)])
    bake(ellipsoid('helmet', (hx, 0, hz), (hr * 1.05, hr * 0.92, hr), hm))
    return D['L'], 2 * D['trackR'] + D['tyreR']


# ------------------------------------------------------------------ the Ferrari 499P

WEC = dict(body='#D40000', wing='#16181C', dark='#16181C', acc='#FFD500', white='#F2F2F2', glass='#0E1A2E', num='#16181C')


def hypercar(num):
    WARP['x'], WARP['h'] = (lambda x: x), 1.0
    P = WEC
    XA, XB, L = 1.00, 4.15, 5.08
    dark = material('dark', P['dark'], 'carbon')
    stripes = [dict(kind='band', p=((2.2, 0.755), (3.7, 0.745)), w=0.02, col=P['acc']),
               dict(kind='band', p=((2.2, 0.795), (3.7, 0.785)), w=0.02, col=P['acc'])]
    lower = dict(kind='below', p=((0.0, 0.17), (5.2, 0.14)), col=P['dark'])
    bm_ = material('wec-body', P['body'], 'paint', rules=[lower])

    def arch(x, xc, R, zc, base):
        d = abs(x - xc)
        return zc + math.sqrt(R * R - d * d) if d < R else base

    tub = Loft(0.06, 5.07, keyed([(0.06, 0.22, 0.78, 0.60), (0.30, 0.12, 0.84, 0.64), (0.9, 0.08, 0.80, 0.60), (1.5, 0.08, 0.80, 0.62), (2.1, 0.08, 0.84, 0.64),
                                   (2.6, 0.08, 0.86, 0.64), (3.2, 0.08, 0.82, 0.60), (3.6, 0.08, 0.74, 0.55), (4.1, 0.09, 0.62, 0.50), (4.6, 0.09, 0.54, 0.46),
                                   (4.95, 0.10, 0.42, 0.40), (5.07, 0.12, 0.26, 0.32)], n=3.4), N=120)
    tub.build('tub', bm_)

    def side_fn(x):
        zt = keyed([(1.40, 0, 0.70, 0), (1.9, 0, 0.78, 0), (2.6, 0, 0.80, 0), (3.3, 0, 0.76, 0), (3.72, 0, 0.66, 0)])(x)[1]
        hw = keyed([(1.40, 0, 0, 0.16), (1.9, 0, 0, 0.26), (2.6, 0, 0, 0.27), (3.3, 0, 0, 0.26), (3.72, 0, 0, 0.18)])(x)[3]
        return 0.08, zt, 0.72, hw, 3.4, 0.0
    side = Loft(1.40, 3.72, side_fn, N=80)
    side.build('side', bm_, mirror=True)

    def ffender(x):
        zt = keyed([(3.55, 0, 0.78, 0), (3.85, 0, 0.875, 0), (4.15, 0, 0.90, 0), (4.45, 0, 0.86, 0), (4.70, 0, 0.72, 0), (4.95, 0, 0.48, 0), (5.04, 0, 0.30, 0)])(x)[1]
        zb = arch(x, XB, 0.43, 0.35, 0.10)
        zb = min(zb, zt - 0.06)
        return zb, zt, 0.74, 0.27, 3.0, 0.0
    ff = Loft(3.55, 5.04, ffender, N=120)
    ff.build('ffender', bm_, mirror=True)

    def rfender(x):
        zt = keyed([(0.12, 0, 0.80, 0), (0.5, 0, 0.90, 0), (1.0, 0, 0.95, 0), (1.45, 0, 0.92, 0), (1.85, 0, 0.84, 0)])(x)[1]
        zb = arch(x, XA, 0.43, 0.355, 0.12)
        zb = min(zb, zt - 0.06)
        return zb, zt, 0.72, 0.28, 3.0, 0.0
    rf = Loft(0.12, 1.85, rfender, N=110)
    rf.build('rfender', bm_, mirror=True)

    glass = material('wec-canopy', P['body'], 'paint', rules=[dict(kind='above', p=((2.2, 0.90), (3.7, 0.87)), col=P['glass'], xmin=2.42),
                                                              dict(kind='above', p=((2.2, 1.05), (3.7, 1.05)), col=P['body'], xmax=3.28)] + stripes)
    Loft(2.25, 3.66, keyed([(2.25, 0.70, 0.93, 0.36), (2.6, 0.70, 1.04, 0.40), (2.95, 0.70, 1.08, 0.42), (3.25, 0.70, 1.03, 0.42), (3.5, 0.70, 0.93, 0.40), (3.66, 0.70, 0.86, 0.36)], n=2.2, taper=0.35), N=60).build('canopy', glass)
    # dorsal fin and rear wing
    plate('dfin', [(0.55, 0.88, 'c'), (0.60, 1.00, 'c'), (1.6, 1.035), (2.30, 1.06, 'c'), (2.42, 1.0, 'c'), (1.4, 0.92), (0.80, 0.86, 'c')], -0.008, 0.008, material('wec-fin', P['body'], 'paint'))
    ep = [(0.04, 0.78, 'c'), (0.00, 1.02, 'c'), (0.06, 1.075), (0.62, 1.075, 'c'), (0.68, 1.04, 'c'), (0.62, 0.86, 'c'), (0.36, 0.78, 'c')]
    for s in (-1, 1):
        plate('wec-ep', ep, s * 0.90, s * 0.88, material('wec-wing', P['wing'], 'carbon'))
        tube('swan', [(0.80, s * 0.28, 0.86), (0.66, s * 0.28, 0.98), (0.50, s * 0.28, 1.0)], 0.02, dark)
    plate('wec-rw', [(0.07, 1.005, 'c'), (0.32, 1.025), (0.60, 1.015, 'c'), (0.60, 0.99, 'c'), (0.32, 0.995), (0.08, 0.99, 'c')], -0.88, 0.88, material('wec-wing', P['wing'], 'carbon'))
    # diffuser, splitter, light bars
    Loft(0.02, 0.62, keyed([(0.02, 0.12, 0.34, 0.70), (0.62, 0.08, 0.12, 0.80)], n=6), N=10).build('diffuser', dark)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    sp = mesh_obj('splitter', bm, dark, smooth=False)
    sp.location, sp.scale = (4.92, 0, 0.09), (0.44, 1.9, 0.035)
    for nm, loc, sc in (('tail', (0.045, 0, 0.765), (0.02, 1.2, 0.025)), ('nose', (4.98, 0, 0.47), (0.02, 0.62, 0.02))):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        o = mesh_obj(nm + '-light', bm, material(nm + '-light', '#FF2B2B' if nm == 'tail' else '#F2F6FF', 'light'), smooth=False)
        o.location, o.scale = loc, sc
    # decals on both sides: the yellow arrow to the rear wing, the side intake, the outlet behind the front wheel, the roundel and number
    surf_side = lambda x, z: max(side.surf_in(x, z), rf.surf_in(x, z), ff.surf_in(x, z), tub.surf_in(x, z))
    yel = material('wec-yellow', P['acc'], 'paint')
    for s in (-1, 1):
        decal('arrow', [(2.68, 0.62), (1.90, 0.645), (1.92, 0.69), (1.52, 0.60), (1.92, 0.51), (1.90, 0.555), (2.68, 0.58)], surf_side, s, yel, off=0.004, cuts=3)
        decal('intake', [(1.86, 0.70, 'c'), (2.20, 0.74, 'c'), (2.26, 0.52), (2.18, 0.34, 'c'), (1.98, 0.36, 'c'), (1.92, 0.52)], surf_side, s, dark, off=0.003, cuts=3, closed_pts=True)
        decal('outlet', [(3.42, 0.62, 'c'), (3.60, 0.66, 'c'), (3.70, 0.40), (3.66, 0.17, 'c'), (3.48, 0.17, 'c'), (3.52, 0.40)], surf_side, s, dark, off=0.003, cuts=3, closed_pts=True)
        circ = [(2.92 + 0.16 * math.cos(2 * math.pi * k / 40), 0.50 + 0.16 * math.sin(2 * math.pi * k / 40)) for k in range(40)]
        decal('roundel', circ, surf_side, s, material('wec-white', P['white'], 'paint'), off=0.005, cuts=3)
        text_decal('num', num, 2.92 - 0.105, 0.435, 0.16, surf_side, s, material('wec-num', P['num'], 'flat'), off=0.007)
        if num == '51':
            decal('crown', [(2.81, 0.695), (3.03, 0.695), (3.03, 0.745), (2.975, 0.72), (2.92, 0.76), (2.865, 0.72), (2.81, 0.745)], surf_side, s, yel, off=0.005, cuts=1)
        rod('mstalk', (3.66, s * 0.62, 0.84), (3.70, s * 0.88, 0.90), 0.01, dark)
        ellipsoid('mirror', (3.70, s * 0.92, 0.91), (0.07, 0.05, 0.035), material('wec-mirror', P['body'], 'paint'))
    for s in (-1, 1):
        for xa, r in ((XA, 0.355), (XB, 0.35)):
            wheel('wheel', xa, s * 0.80, r, r, 0.33, 0.66, s, cover=False, spokes=5, spoke_hex='#2C3038')
            # the dark inside of the arch
            ellipsoid('archshade', (xa, s * 0.62, r), (0.42, 0.06, 0.42), dark)
    return L, 2.0


# ------------------------------------------------------------------ the driver head (Charles Leclerc, after the 77267 minifigure)

def to_noline(ob):
    """move an object out of the outlined collection (soft tints such as the stubble get no ink line)"""
    for c in list(ob.users_collection):
        c.objects.unlink(ob)
    noline_coll().objects.link(ob)
    return ob


def head():
    """Charles Leclerc's head as on the minifigure of LEGO set 77267 (the user, 30 Nov: "copy the head from there"):
    reddish-brown tousled hair with a flick out on each side and a fringe lock on the forehead, dark brows (the right
    one rising outwards), black eyes with a glint, a small closed smile with cheek lines, stubble on the upper lip and
    the chin; the race suit in Ferrari red with his helmet colours (white collar, baby-blue piping). The face matches
    art/final/build/head.cjs: 2D x 64..176 maps to the cylinder's x -1..1, 2D y 68..188 to z 3.5..1.8."""
    WARP['x'], WARP['h'] = (lambda x: x), 1.0
    skin = material('skin', '#F2C9A2', 'plastic', rough=0.28)
    hair = material('hair', '#7E3B24', 'plastic', rough=0.3)
    red = material('suit', '#CE1126', 'plastic', rough=0.3)
    white = material('collar', '#F5F5F5', 'plastic')
    black = material('collar-edge', '#16181C', 'plastic')
    blue = material('piping', '#89CFF0', 'plastic')
    eye = material('eye', '#121316', 'plastic', rough=0.15)
    mouth = material('mouth', '#4A211C', 'plastic')
    brow = material('brow', '#3A1D11', 'plastic')
    cheek = material('cheek', '#B9805A', 'plastic')
    stub = material('stubble', '#E2B48F', 'plastic', rough=0.45)
    R = 1.0

    def X(px):
        return (px - 120.0) / 56.0

    def Z(py):
        return 3.5 - (py - 68.0) * 1.7 / 120.0

    def on_face(px, py, off=0.0):
        x = X(px)
        return (x, -math.sqrt(max(0.0, R * R - x * x)) - off, Z(py))
    face_surf = lambda x, z: math.sqrt(max(0.0, R * R - x * x))
    # head: a short cylinder with soft edges
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=72, radius1=R, radius2=R, depth=1.7)
    h = mesh_obj('head', bm, skin, smooth=True)
    h.location = (0, 0, 2.65)
    bev = h.modifiers.new('bev', 'BEVEL')
    bev.width, bev.segments, bev.limit_method = 0.2, 5, 'ANGLE'
    h.modifiers.new('wn', 'WEIGHTED_NORMAL')
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=48, radius1=0.5, radius2=0.5, depth=0.4)
    n = mesh_obj('neck', bm, skin, smooth=True)
    n.location = (0, 0, 1.66)
    # shoulders in the suit, the white collar with its black edge, baby-blue piping, zip and the 16
    sh = Loft(-1.42, 1.42, lambda x: (0.70, 1.52 - 0.16 * (abs(x) / 1.42) ** 2.2, 0.0, 0.70 - 0.05 * (abs(x) / 1.42) ** 2, 4.0, 0.0), N=60, K=40)
    sh.build('shoulders', red)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=64, radius1=0.66, radius2=0.56, depth=0.16)
    c = mesh_obj('collar', bm, white, smooth=True)
    c.location = (0, 0, 1.50)
    c.scale = (1.0, 1.08, 1.0)
    tube('collar-edge', [(-0.58, -0.40, 1.47), (-0.30, -0.60, 1.475), (0.0, -0.645, 1.48), (0.30, -0.60, 1.475), (0.58, -0.40, 1.47)], 0.016, black)
    tube('piping', [(-1.30, -0.66, 1.18), (-0.6, -0.71, 1.30), (0.0, -0.72, 1.32), (0.6, -0.71, 1.30), (1.30, -0.66, 1.18)], 0.025, blue)
    tube('zip', [(0, -0.72, 1.40), (0, -0.74, 1.0), (0, -0.72, 0.72)], 0.018, material('zip', '#1E2026', 'plastic'))
    cu = bpy.data.curves.new('n16', 'FONT')
    cu.body = '16'
    cu.size = 0.26
    cu.extrude = 0.01
    t = link(bpy.data.objects.new('n16', cu))
    t.data.materials.append(white)
    t.location = (0.35, -0.725, 0.98)
    t.rotation_euler = (math.radians(84), 0, 0)

    # stubble: the upper lip and the chin (soft tints, no outline)
    lip = [(X(103), Z(158)), (X(108), Z(152.5)), (X(114), Z(151.5)), (X(120), Z(152.2)), (X(126), Z(151.5)), (X(132), Z(152.5)), (X(137), Z(158)),
           (X(131), Z(157.2)), (X(120), Z(158)), (X(109), Z(157.2))]
    to_noline(decal('stubble-lip', lip, face_surf, -1, stub, off=0.003, cuts=3))
    chin = [(X(104), Z(171)), (X(112), Z(168.6)), (X(120), Z(168)), (X(128), Z(168.6)), (X(136), Z(171))] + \
           [(X(120 + 16 * math.cos(math.pi * k / 10)), Z(171 + 15 * math.sin(math.pi * k / 10))) for k in range(1, 10)]
    to_noline(decal('stubble-chin', chin, face_surf, -1, stub, off=0.003, cuts=3))
    # eyes with a glint
    for px in (98, 142):
        x, y, z = on_face(px, 136, -0.004)
        a = math.asin(X(px))
        ellipsoid('eye', (x, y, z), (0.10, 0.04, 0.116), eye, rot=(0, 0, math.degrees(a)))
        gx, gy, gz = on_face(px + 2.6, 132.2, 0.026)
        ellipsoid('glint', (gx, gy, gz), (0.03, 0.02, 0.03), white)
    # brows: the left one level, the right one rising outwards
    tube('brow-l', [on_face(86, 121, 0.012), on_face(93, 118.4, 0.012), on_face(101, 118.4, 0.012), on_face(109, 121, 0.012)], 0.045, brow)
    tube('brow-r', [on_face(131, 122, 0.012), on_face(139, 119.2, 0.012), on_face(147, 116.8, 0.012), on_face(155, 116, 0.012)], 0.045, brow)
    # the small closed smile, the right corner a little higher, and the cheek lines
    tube('smile', [on_face(108, 163, 0.006), on_face(114, 166.2, 0.006), on_face(126, 166.2, 0.006), on_face(133, 161, 0.006)], 0.026, mouth)
    for s in (-1, 1):
        tube('cheek', [on_face(120 + s * 22, 153, 0.004), on_face(120 + s * 23.6, 159, 0.004), on_face(120 + s * 22, 165, 0.004)], 0.014, cheek)
    # hair: one moulded piece (metaballs, turned into a mesh): a cap over the top and the back, swept locks on top,
    # a flick out on each side, sideburns and the fringe lock falling onto the forehead
    mb = bpy.data.metaballs.new('hair')
    mb.resolution = mb.render_resolution = 0.025
    mb.threshold = 0.6

    def blob(loc, size, rot=(0, 0, 0), r=1.0):
        e = mb.elements.new(type='ELLIPSOID')
        e.co = loc
        e.radius = r
        e.size_x, e.size_y, e.size_z = size
        e.rotation = Euler([math.radians(v) for v in rot]).to_quaternion()
        e.stiffness = 2.0
    k = 1.0 / 0.575       # an element's surface sits at about 0.575 of its size at this threshold
    blob((0, 0.08, 3.28), (1.10 * k, 1.10 * k, 0.48 * k))
    blob((0, 0.42, 2.92), (1.06 * k, 0.78 * k, 0.88 * k))
    for loc, sc, rot in (((-0.46, -0.30, 3.70), (0.62, 0.42, 0.30), (-16, 0, -30)),
                         ((0.24, -0.46, 3.74), (0.66, 0.40, 0.30), (-26, 0, 24)),
                         ((-0.10, 0.12, 3.92), (0.70, 0.52, 0.28), (-6, 8, -10)),
                         ((0.66, 0.04, 3.74), (0.52, 0.50, 0.30), (0, -14, 34)),
                         ((-0.72, 0.14, 3.68), (0.50, 0.52, 0.28), (0, 16, -24)),
                         ((0.02, -0.66, 3.58), (0.56, 0.30, 0.28), (-36, 0, 12))):
        blob(loc, tuple(v * k for v in sc), rot)
    # grooves between the locks (negative elements), for the tousled waves
    for loc, sc, rot in (((-0.08, -0.52, 3.92), (0.46, 0.05, 0.10), (-30, 0, 62)),
                         ((0.44, -0.20, 4.02), (0.40, 0.05, 0.10), (-10, 0, -40)),
                         ((-0.48, -0.02, 4.0), (0.40, 0.05, 0.10), (0, 0, 30))):
        e = mb.elements.new(type='ELLIPSOID')
        e.co, e.radius, e.use_negative = loc, 1.0, True
        e.size_x, e.size_y, e.size_z = tuple(v * k for v in sc)
        e.rotation = Euler([math.radians(v) for v in rot]).to_quaternion()
    blob((-1.08, -0.26, 3.12), (0.50 * k, 0.30 * k, 0.12 * k), (0, -16, 10))
    blob((1.08, -0.22, 3.26), (0.50 * k, 0.30 * k, 0.12 * k), (0, -26, -10))
    for s in (-1, 1):
        blob((s * 0.96, -0.14, 2.86), (0.12 * k, 0.30 * k, 0.34 * k), (0, 0, s * 14))
    fx, fy, fz = on_face(130, 103, 0.01)
    blob((fx, fy, fz), (0.20 * k, 0.09 * k, 0.32 * k), (-14, 26, 0))
    mo = link(bpy.data.objects.new('hair-mb', mb))
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(mo.evaluated_get(deps))
    bpy.data.objects.remove(mo)
    ho = link(bpy.data.objects.new('hair', me))
    me.materials.append(hair)
    for p in me.polygons:
        p.use_smooth = True
    return 3.0, 3.0


# ------------------------------------------------------------------ scene, light, camera, outline, render

def clear_scene():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.lights, bpy.data.cameras):
        for b in list(coll):
            coll.remove(b)
    MATS.clear()


def setup(scene, res, samples, line_px):
    engines = {e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items}
    for e in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
        if e in engines:
            scene.render.engine = e
            break
    ee = scene.eevee
    ee.taa_render_samples = samples
    if hasattr(ee, 'use_raytracing'):
        ee.use_raytracing = True
    r = scene.render
    r.resolution_x, r.resolution_y = res
    r.resolution_percentage = 100
    r.film_transparent = True
    r.filter_size = 1.2
    vs = scene.view_settings
    vs.view_transform = 'Standard'
    try:
        vs.look = 'None'
    except TypeError:
        pass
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
    ramp.color_ramp.elements[0].position = 0.1
    ramp.color_ramp.elements[0].color = (0.06, 0.08, 0.12, 1.0)
    ramp.color_ramp.elements[1].position = 0.75
    ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
    nt.links.new(ramp.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 0.75
    nt.links.new(bg.outputs[0], out.inputs['Surface'])
    # the thin dark outline (style A): Freestyle silhouettes, borders and creases
    r.use_freestyle = True
    r.line_thickness_mode = 'ABSOLUTE'
    r.line_thickness = line_px
    vl = scene.view_layers[0]
    vl.use_freestyle = True
    fs = vl.freestyle_settings
    fs.crease_angle = math.radians(128)
    ls = fs.linesets[0] if len(fs.linesets) else fs.linesets.new('rw')
    ls.select_by_visibility = True
    ls.select_by_collection = True
    ls.collection = noline_coll()
    ls.collection_negation = 'EXCLUSIVE'
    ls.select_by_edge_types = True
    ls.select_silhouette = True
    ls.select_border = True
    ls.select_crease = True
    ls.linestyle.color = rgba(INK)[:3]
    ls.linestyle.alpha = 0.62
    ls.linestyle.thickness = line_px


def sun(name, towards, strength, angle):
    ld = bpy.data.lights.new(name, 'SUN')
    ld.energy = strength
    ld.angle = math.radians(angle)
    ob = link(bpy.data.objects.new(name, ld))
    ob.rotation_euler = Vector(towards).normalized().to_track_quat('Z', 'Y').to_euler()
    return ob


def shadow_plane(cx, length, width):
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
    m = bpy.data.materials.new('shadow')
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (0, 0, 0, 1)
    bsdf.inputs['Roughness'].default_value = 1.0
    tc = nt.nodes.new('ShaderNodeTexCoord')
    g = nt.nodes.new('ShaderNodeTexGradient')
    g.gradient_type = 'SPHERICAL'
    vm = nt.nodes.new('ShaderNodeVectorMath')
    vm.operation = 'MULTIPLY'
    vm.inputs[1].default_value = (2.0, 2.0, 0.0)
    nt.links.new(tc.outputs['Object'], vm.inputs[0])
    nt.links.new(vm.outputs[0], g.inputs['Vector'])
    pw = nt.nodes.new('ShaderNodeMath')
    pw.operation = 'POWER'
    pw.inputs[1].default_value = 1.6
    nt.links.new(g.outputs['Fac'], pw.inputs[0])
    mul = nt.nodes.new('ShaderNodeMath')
    mul.operation = 'MULTIPLY'
    mul.inputs[1].default_value = 0.62
    nt.links.new(pw.outputs[0], mul.inputs[0])
    nt.links.new(mul.outputs[0], bsdf.inputs['Alpha'])
    if hasattr(m, 'surface_render_method'):
        m.surface_render_method = 'BLENDED'
    else:
        m.blend_method = 'BLEND'
    ob = mesh_obj('shadow', bm, m, smooth=False, outline=False)
    ob.location = (cx, 0, 0.002)
    ob.scale = (length, width, 1)
    ob['noline'] = True
    return ob


def frame_camera(scene, view_dir, lens, margin, xr=None):
    cd = bpy.data.cameras.new('cam')
    cd.lens = lens
    cd.clip_start = 0.05
    cd.clip_end = 500
    cam = link(bpy.data.objects.new('cam', cd))
    scene.camera = cam
    d = Vector(view_dir).normalized()
    cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    coords = []
    for ob in scene.objects:
        if ob.type in {'MESH', 'CURVE', 'FONT'} and not ob.get('noline'):
            ev = ob.evaluated_get(deps)
            for c in ev.bound_box:
                coords.extend(ob.matrix_world @ Vector(c))
    loc, _ = cam.camera_fit_coords(deps, coords)
    cam.location = loc
    cd.lens = lens * margin
    bpy.context.view_layer.update()
    # centre the subject exactly with the lens shift
    from bpy_extras.object_utils import world_to_camera_view
    pts = []
    for ob in scene.objects:
        if ob.type in {'MESH', 'CURVE', 'FONT'} and not ob.get('noline'):
            ev = ob.evaluated_get(deps)
            me = ev.to_mesh()
            pts.extend(p for p in (ev.matrix_world @ v.co for v in me.vertices) if xr is None or xr[0] <= p.x <= xr[1])
            ev.to_mesh_clear()
    uv = [world_to_camera_view(scene, cam, p) for p in pts]
    u0, u1 = min(p.x for p in uv), max(p.x for p in uv)
    v0, v1 = min(p.y for p in uv), max(p.y for p in uv)
    rx, ry = scene.render.resolution_x, scene.render.resolution_y
    big = max(rx, ry)
    cd.shift_x += ((u0 + u1) / 2 - 0.5) * rx / big
    cd.shift_y += ((v0 + v1) / 2 - 0.5) * ry / big
    return cam


CAR_VIEW = (0.80, -0.56, 0.30)
HEAD_VIEW = (0.30, -1.0, 0.12)


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True)
    ap.add_argument('--subjects', default='f1,f2,f3,f1a,fe,wec50,wec51,head')
    ap.add_argument('--samples', type=int, default=48)
    ap.add_argument('--car-res', default='1200x600')
    ap.add_argument('--head-res', default='576x576')
    ap.add_argument('--view', default='')
    ap.add_argument('--frame-x', default='')
    a = ap.parse_args(argv)
    os.makedirs(a.out, exist_ok=True)
    scene = bpy.context.scene
    times = {}
    failed = []
    for subj in a.subjects.split(','):
        t0 = time.time()
        try:
            clear_scene()
            is_head = subj == 'head'
            res = tuple(int(v) for v in (a.head_res if is_head else a.car_res).split('x'))
            setup(scene, res, a.samples, 2.0 if is_head else 1.6)
            if is_head:
                head()
                sun('key', (0.5, -0.8, 0.9), 3.0, 12)
                sun('fill', (-0.8, -0.6, 0.3), 1.0, 30)
                sun('rim', (-0.3, 1.0, 0.6), 2.4, 8)
                frame_camera(scene, HEAD_VIEW, 85.0, 1.0)
            else:
                if subj.startswith('wec'):
                    L, Wd = hypercar(subj[3:])
                elif subj in ('f1', 'f2', 'f3'):
                    L, Wd = single_seater(subj)
                else:
                    L, Wd = open_wheeler(subj)
                sun('key', (0.45, -0.7, 1.0), 3.4, 10)
                sun('fill', (-0.7, -0.6, 0.4), 1.0, 30)
                sun('rim', (-0.4, 1.0, 0.6), 2.4, 8)
                shadow_plane(L / 2, L * 1.12, Wd * 1.35)
                frame_camera(scene, tuple(float(v) for v in a.view.split(',')) if a.view else CAR_VIEW, 70.0, 1.0,
                             tuple(float(v) for v in a.frame_x.split(',')) if a.frame_x else None)
            bpy.ops.render.render(write_still=False)
            img = bpy.data.images['Render Result']
            st = scene.render.image_settings
            st.file_format = 'PNG'
            st.color_mode = 'RGBA'
            st.compression = 15
            path = os.path.abspath(os.path.join(a.out, ('head-3d' if is_head else subj + '-3q') + '.png'))
            img.save_render(path, scene=scene)
            times[subj] = time.time() - t0
            print('RENDERED %s %.1fs' % (path, times[subj]), flush=True)
        except Exception as e:  # keep going: one failed subject should not stop the rest
            import traceback
            traceback.print_exc()
            failed.append('%s: %s' % (subj, e))
            print('FAILED %s %s' % (subj, e), flush=True)
    print('TIMES ' + ' '.join('%s=%.1fs' % kv for kv in times.items()), flush=True)
    tf = os.path.join(a.out, 'times.json')
    old = {}
    if os.path.exists(tf):
        import json
        with open(tf, 'r', encoding='utf-8') as fh:
            old = json.load(fh)
    import json
    old.update({k: round(v, 1) for k, v in times.items()})
    old['blender'] = bpy.app.version_string
    with open(tf, 'w', encoding='utf-8') as fh:
        json.dump(old, fh, indent=1)
    print('DONE failed=%d %s' % (len(failed), '; '.join(failed)), flush=True)


if __name__ == '__main__':
    main()
