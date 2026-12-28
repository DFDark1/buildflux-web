"""Extra geometry for the film: light film, sectioned sample of one key, field lines.

The sample is a square core lifted out of the board. It exists as two halves that share
exact cut faces, so it can be opened without boolean operations or shader tricks.
"""
import math
import numpy as np
import bpy
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
import config as C
from geometry import internals as I, layout as L, switch as SW
from geometry.meshlib import Mesh, IDENT, circle, rrect, wall, runs_start, runs_end

FILM_T = .35                    # light film on the plate
CORE = 18.7                     # edge of the sample, just inside one key cell
CUT = .013                      # the cut runs a hair beside the centre, away from vertices


def diffuser():
    """Film between plate and keycaps: black when off, evenly lit when on."""
    h1, h0 = FILM_T, .02
    holes = [rrect(15.9, 15.9, .9, 3, k['x'], k['u']) for k in L.KEYS]
    holes += [rrect(7.6, 18.4, .8, 3, k['x'] + s * k['stab'], k['u'] - 1.2) for k, s in I.STABS]
    for k in L.KEYS:                        # room for the stabiliser wire in front of the switch
        if k['stab']:
            holes.append(rrect(2 * k['stab'] - 7.9, 2.6, .4, 2, k['x'], k['u'] - 8.95))
    outline = rrect(306.6, 119.8, 4.0, 6, 0, -.1)
    return Mesh().prism(outline, h1, h0, holes=[(h, None, None) for h in holes], seg=1)


def core_parts():
    """Plate, foam, board, silicone and case bottom of the sample, origin at the key centre."""
    k = L.BY_ID['K']
    o = rrect(CORE, CORE, .5, 3)
    e, f = ('c', .10, .03), ('f', .14)
    pegs = [circle(.92, 20, s * 5.08, 0) for s in (-1, 1)]
    out = {
        'Plate': Mesh().prism(o, 0, -C.PLATE_T, e, e, [(rrect(14.0, 14.0, .3, 3), e, None)], seg=2),
        'Foam': Mesh().prism(o, -C.PLATE_T - .05, -C.PLATE_T - .05 - C.FOAM_TOP_T, f, f, [(rrect(14.8, 14.8, 1.0, 3), f, None)], seg=2),
        'Board': Mesh().prism(o, C.PCB_TOP, C.PCB_BOT, ('c', .06, .02), ('c', .06, .02), [(p, None, None) for p in pegs], seg=1),
        'Silicone': Mesh().prism(o, C.FOAM_BOT_TOP, C.FOAM_BOT_TOP - C.FOAM_BOT_T, f, f, [(circle(1.5, 20, s * 5.08, 0), ('f', .12), None) for s in (-1, 1)], seg=2),
    }
    # case bottom: upper face parallel to the deck, lower face is the underside of the keyboard
    M = Mesh()
    n = len(o)
    top = np.column_stack([o.P, np.full(n, C.FLOOR_W)])
    y = o.P[:, 1] + k['u']                                  # deck u of every outline point
    low = (C.BOTTOM_Z - C.DECK_Z0 - y * C.SIN) / C.COS      # deck w where the underside lies
    bot = np.column_stack([o.P, low])
    N3 = np.column_stack([o.N, np.zeros(n)])
    q = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    M.add(np.vstack([top, bot]), np.vstack([N3, N3]), q)
    M.fill(o.P, (), IDENT, C.FLOOR_W, 1)
    c = np.vstack([bot, bot.mean(0)])
    M.add(c, np.tile((0, -C.SIN, -C.COS), (n + 1, 1)), [(i, (i + 1) % n, n) for i in range(n)])
    out['Base'] = M
    return out


# ------------------------------------------------------------------- cutting --
def triangles(me, matrix=None):
    """Corner positions (mm), corner normals and material index of every triangle."""
    me.calc_loop_triangles()
    n = len(me.loop_triangles)
    v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3) / C.UNIT
    cn = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', cn); cn = cn.reshape(-1, 3).astype(float)
    ti = np.empty(n * 3, np.int32); me.loop_triangles.foreach_get('vertices', ti)
    li = np.empty(n * 3, np.int32); me.loop_triangles.foreach_get('loops', li)
    mi = np.empty(n, np.int32); me.loop_triangles.foreach_get('material_index', mi)
    P, Q = v[ti].reshape(n, 3, 3), cn[li].reshape(n, 3, 3)
    if matrix is not None:
        R = np.array(matrix)[:3, :3]
        P = P @ R.T + np.array(matrix)[:3, 3] / C.UNIT
        Q = Q @ np.linalg.inv(R)
        Q /= np.linalg.norm(Q, axis=2, keepdims=True)
    return P, Q, mi


def split(P, Q, mi, side):
    """Triangles on one side of the cut plane. side +1 keeps the rear half (u > CUT)."""
    d = side * (P[:, :, 1] - CUT)
    keep = np.all(d >= 0, 1)
    out = [(P[keep], Q[keep], mi[keep])]
    cross = ~keep & np.any(d > 0, 1)
    for p, q, m, s in zip(P[cross], Q[cross], mi[cross], d[cross]):
        poly = []
        for i in range(3):
            j = (i + 1) % 3
            if s[i] >= 0:
                poly.append((p[i], q[i]))
            if (s[i] >= 0) != (s[j] >= 0):
                f = s[i] / (s[i] - s[j])
                poly.append((p[i] + (p[j] - p[i]) * f, q[i] + (q[j] - q[i]) * f))
        for i in range(1, len(poly) - 1):
            t = (poly[0], poly[i], poly[i + 1])
            out.append((np.array([[a for a, _ in t]]), np.array([[b for _, b in t]]), np.array([m])))
    return tuple(np.concatenate(c) for c in zip(*out))


def section(P):
    """Filled cut face of a solid as triangles in the cut plane (x, w). Overlapping and
    slightly open shells are fine: inside is decided by the winding number."""
    d = P[:, :, 1] - CUT
    cross = np.any(d > 0, 1) & np.any(d < 0, 1)
    seg = []
    for p, s in zip(P[cross], d[cross]):
        e = []
        for i in range(3):
            j = (i + 1) % 3
            if (s[i] > 0) != (s[j] > 0):
                f = s[i] / (s[i] - s[j])
                a = p[i] + (p[j] - p[i]) * f
                e.append((a[0], a[2], s[i] > 0))
        a, b = (e[0], e[1]) if e[0][2] else (e[1], e[0])       # one common direction round the solid
        seg.append((a[0], a[1], b[0], b[1]))
    if not seg:
        return np.zeros((0, 3, 2))
    seg = np.array(seg)
    pts = np.round(np.concatenate([seg[:, :2], seg[:, 2:]]), 4)
    uniq, inv = np.unique(pts, axis=0, return_inverse=True)
    inv = inv.reshape(-1); n = len(seg)
    edges = sorted({(min(a, b), max(a, b)) for a, b in zip(inv[:n].tolist(), inv[n:].tolist()) if a != b})
    v, _, f, _, _, _ = delaunay_2d_cdt([Vector(p) for p in uniq], edges, [], 0, 1e-5)
    v = np.array([(p.x, p.y) for p in v]); f = np.array([t for t in f if len(t) == 3], int)
    c = v[f].mean(1)
    w = np.zeros(len(c))
    for i in range(0, len(c), 512):                            # winding number of the segment soup
        a = seg[None, :, :2] - c[i:i + 512, None]; b = seg[None, :, 2:] - c[i:i + 512, None]
        w[i:i + 512] = np.arctan2(a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0], np.sum(a * b, -1)).sum(1) / (2 * math.pi)
    t = v[f][np.abs(w) > .5]
    area = np.abs((t[:, 1, 0] - t[:, 0, 0]) * (t[:, 2, 1] - t[:, 0, 1]) - (t[:, 1, 1] - t[:, 0, 1]) * (t[:, 2, 0] - t[:, 0, 0]))
    return t[area > 1e-7]


def to_mesh(name, P, Q, mi, materials):
    """Blender mesh from a triangle soup in millimetres, welded, with exact normals."""
    V = P.reshape(-1, 3)
    key = np.round(V / 2e-4).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    F = inv.reshape(-1, 3)
    ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 2] != F[:, 0])
    me = bpy.data.meshes.new(name)
    me.from_pydata((V[first] * C.UNIT).tolist(), [], F[ok].tolist())
    for m in materials:
        me.materials.append(m)
    me.polygons.foreach_set('material_index', mi[ok].astype(np.int32))
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    n = Q[ok].reshape(-1, 3)
    me.normals_split_custom_set((n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)).tolist())
    me.update()
    return me


def half(name, me, side, cut_material, matrix=None):
    """One half of a part with its cut face as an additional material slot."""
    P, Q, mi = triangles(me, matrix)
    mats = list(me.materials)
    p, q, m = split(P, Q, mi, side)
    s = section(P)
    if len(s):
        f = np.stack([s[..., 0], np.full(s.shape[:2], CUT), s[..., 1]], -1)
        a, b = f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]
        nrm = np.zeros_like(f); nrm[..., 1] = -side             # faces the removed half
        wrong = np.cross(a, b)[:, 1] * -side < 0
        f[wrong] = f[wrong][:, ::-1]
        p, q, m = np.concatenate([p, f]), np.concatenate([q, nrm]), np.concatenate([m, np.full(len(f), len(mats))])
        mats.append(cut_material)
    return to_mesh(name, p, q, m, mats) if len(p) else None


# --------------------------------------------------------------- field lines --
def field_lines(angles=(12, 26, 42, 60, 80, 104), radius=.036, reach=14.0, step=.45, sides=6):
    """Lines of the magnet in the cut plane, origin at the magnet axis on the plate height.
    Two poles at the magnet faces; every line runs from the lower to the upper pole.
    Attributes: arc = position along the line 0..1, dim = brightness."""
    lo, hi = np.array([0, SW.MAGNET['h0'] + .25]), np.array([0, SW.MAGNET['h1'] - .25])

    def B(p):
        a, b = p - lo, p - hi
        v = a / np.linalg.norm(a) ** 3 - b / np.linalg.norm(b) ** 3
        return v / np.linalg.norm(v)
    V, F, arc, dim = [], [], [], []
    for sx in (-1, 1):
        for ang in angles:
            a = math.radians(ang)
            p = lo + .30 * np.array([sx * math.sin(a), -math.cos(a)])
            path = [p]
            h = .08
            for _ in range(2500):
                k1 = B(p); k2 = B(p + h / 2 * k1); p = p + h * k2
                path.append(p)
                if np.linalg.norm(p - hi) < .30 or np.linalg.norm(p) > 60:
                    break
            path = np.array(path)
            length = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
            m = max(24 if sides > 4 else 10, int(length[-1] / step))
            s = np.linspace(0, length[-1], m)
            pts = np.column_stack([np.interp(s, length, path[:, i]) for i in (0, 1)])
            far = np.linalg.norm(pts - (lo + hi) / 2, axis=1)
            tube = Mesh().tube(np.column_stack([pts[:, 0], np.full(m, -.10), pts[:, 1]]), radius, sides, caps=False)
            tv = np.concatenate(tube.V); tf = np.concatenate([f for f, _ in tube.F])
            F += (tf + sum(len(v) for v in V)).tolist(); V.append(tv)
            arc += np.repeat(s / length[-1], sides).tolist()
            dim += np.repeat(np.clip(1.15 - far / reach, 0, 1) ** 1.5, sides).tolist()
    me = bpy.data.meshes.new('SAMPLE_Field')
    me.from_pydata((np.concatenate(V) * C.UNIT).tolist(), [], F)
    for n, d in (('arc', arc), ('dim', dim)):
        me.attributes.new(n, 'FLOAT', 'POINT').data.foreach_set('value', d)
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return me
