"""Double-shot legends as real geometry draped on the analytic cap surface.

Vector outlines stay sharp at any macro distance. Each legend is its own object
(12 um proud, softened edge), so colourways can be swapped, and it can later be
kept as geometry or baked to an atlas for the web build.
"""
import math
import numpy as np
import bpy
import bmesh
import config as C
from geometry.meshlib import Mesh, rounded_poly

PROUD = 0.012          # legend height above the plastic
SOFT = 0.014           # softened outline
SKIRT = 0.030

CAP_LETTER = 3.20      # capital heights in mm
CAP_PAIR = 2.45
CAP_WORD = 1.92
PAIR_GAP = 1.45
NUDGE = {"_": 1.10, ",": .30, ".": .30}
MARGIN_X = 1.95        # from the edge of the crown
MARGIN_Y = 2.30


class LegendFont:
    """Two weights: large letters use the lighter one so strokes look equal."""
    def __init__(self, letter_path, word_path):
        self.faces = {k: bpy.data.fonts.load(p, check_existing=True)
                      for k, p in (("letter", letter_path), ("word", word_path))}
        self.font = self.faces["letter"]
        self.res, self.bold = 10, 0.0       # curve segments and extra outline in mm, both changed for the web model
        me = self._raw("H", 1.0, 0, 0, 1.0)
        ys = [v.co.y for v in me.vertices]
        self.cap = max(ys) - min(ys)
        bpy.data.meshes.remove(me)

    def _raw(self, body, size, extrude, bevel, spacing):
        cu = bpy.data.curves.new("_legend", 'FONT')
        cu.body, cu.font, cu.size = body, self.font, size
        cu.extrude, cu.bevel_depth, cu.bevel_resolution = extrude, bevel, 1
        cu.resolution_u = self.res
        cu.offset = self.bold
        cu.space_character = spacing
        cu.fill_mode = 'BOTH'
        ob = bpy.data.objects.new("_legend", cu)
        bpy.context.scene.collection.objects.link(ob)
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        bpy.data.objects.remove(ob); bpy.data.curves.remove(cu)
        return me

    def text(self, body, cap_mm, spacing=1.0, face="letter"):
        """bmesh in mm, baseline at y = 0, left edge at x = 0, top face at z = 0."""
        self.font = self.faces[face]
        me = self._raw(body, cap_mm / self.cap, SKIRT, SOFT, spacing)
        bm = bmesh.new(); bm.from_mesh(me); bpy.data.meshes.remove(me)
        x0 = min(v.co.x for v in bm.verts); z1 = max(v.co.z for v in bm.verts)
        for v in bm.verts:
            v.co.x -= x0; v.co.z -= z1
        return bm


def arrow_bm(kind, size, stroke):
    """Drawn arrow symbol, centred on the origin."""
    a, s, r2 = size * .43, stroke, math.sqrt(2)
    yt, yb = size / 2, -size / 2
    yj = yt - r2 * s - s / 2
    e = (a - s / r2, yt - a - s / r2)
    pts = [(-s / 2, yb), (s / 2, yb), (s / 2, yj), e, (a, yt - a), (0, yt), (-a, yt - a), (-e[0], e[1]), (-s / 2, yj)]
    ang = dict(up=0, left=90, down=180, right=-90)[kind]
    c, si = math.cos(math.radians(ang)), math.sin(math.radians(ang))
    pts = [(x * c - y * si, x * si + y * c) for x, y in pts]
    lp = rounded_poly(pts, .05, 3)
    m = Mesh().prism(lp, 0.0, -2 * (SKIRT + SOFT), top=('f', SOFT), seg=2) if SOFT else Mesh().fill(lp.at(0))
    me = m.to_mesh("_arrow")
    me.transform(__import__("mathutils").Matrix.Scale(1 / C.UNIT, 4))
    bm = bmesh.new(); bm.from_mesh(me); bpy.data.meshes.remove(me)
    return bm


def bounds(bm):
    xs = [v.co.x for v in bm.verts]; ys = [v.co.y for v in bm.verts]
    return min(xs), max(xs), min(ys), max(ys)


def _place(bm, dx, dy):
    for v in bm.verts:
        v.co.x += dx; v.co.y += dy
    return bm


def compose(legend, S, font):
    """List of positioned bmeshes for a legend spec on cap surface S."""
    left = -S.Wt / 2 + MARGIN_X
    top = S.yc + S.Dt / 2 - MARGIN_Y
    out = []
    if isinstance(legend, tuple):
        # tall glyphs are fitted to a common box so every pair keeps the same rhythm
        for ch, y_top in ((legend[0], top), (legend[1], top - CAP_PAIR - PAIR_GAP)):
            b = font.text(ch, CAP_PAIR, face="word")
            _, _, y0, y1 = bounds(b)
            if ch in "{}[]|\\/@$&":
                f = min(1.0, (CAP_PAIR + .25) / (y1 - y0))
                for v in b.verts:
                    v.co.x *= f; v.co.y = (v.co.y - y1) * f + CAP_PAIR + .12
            out.append(_place(b, left, y_top - CAP_PAIR + NUDGE.get(ch, 0)))
    elif legend.startswith("@"):
        b = arrow_bm(legend[1:], 3.0, 0.40)
        x0, _, _, y1 = bounds(b)
        out.append(_place(b, left - x0, top - y1))
    elif len(legend) == 1:
        b = font.text(legend, CAP_LETTER); out.append(_place(b, left, top - CAP_LETTER))
    else:
        b = font.text(legend, CAP_WORD, 1.03, "word"); out.append(_place(b, left, top - CAP_WORD))
    return out


def build(name, legend, S, font, material):
    """Mesh datablock for one legend in cap space, or None."""
    if legend is None:
        return None
    full = bmesh.new()
    for part in compose(legend, S, font):
        me = bpy.data.meshes.new("_p"); part.to_mesh(me); part.free()
        full.from_mesh(me); bpy.data.meshes.remove(me)
    x0, x1, _, _ = bounds(full)
    step = 0.40 if S.width_u <= 1.25 else 0.8
    for k in range(int(math.floor(x0 / step)), int(math.ceil(x1 / step)) + 1):
        bmesh.ops.bisect_plane(full, geom=full.verts[:] + full.edges[:] + full.faces[:],
                               plane_co=(k * step, 0, 0), plane_no=(1, 0, 0), dist=1e-5)
    bmesh.ops.dissolve_degenerate(full, edges=full.edges[:], dist=2e-4)
    co = np.array([v.co for v in full.verts])
    z = S.z(co[:, 0], co[:, 1]) + PROUD + co[:, 2]
    for v, h in zip(full.verts, z):
        v.co.z = h
    for v in full.verts:
        v.co *= C.UNIT
    me = bpy.data.meshes.new(name)
    full.to_mesh(me); full.free()
    me.materials.append(material)
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.set_sharp_from_angle(angle=math.radians(50))
    return me
