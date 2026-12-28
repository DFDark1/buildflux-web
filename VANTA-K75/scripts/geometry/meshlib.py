"""Compact exact-normal mesh kernel used by every hard-surface part.

Shapes are built from offsettable 2D loops swept along filleted profiles, so
each chamfer and fillet carries its analytic normal and large flat faces stay
perfectly flat in reflections. Everything is in millimetres until to_object().
"""
import math
import numpy as np
import bpy
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
import config as C


# ------------------------------------------------------------------ 2D loops --
FOLDS = {}              # mesh name -> outline folds, reported by the geometry check


class Loop:
    """Closed CCW curve: points P with outward unit normals N."""
    def __init__(self, P, N, edges=None):
        self.P = np.asarray(P, float)
        self.N = np.asarray(N, float)
        self.edges = edges or {}

    def at(self, d=0.0):
        return self.P + d * self.N

    def moved(self, dx, dy):
        return Loop(self.P + (dx, dy), self.N, self.edges)

    def folds(self, d):
        """Segments that reverse direction when offset by d. An offset deeper
        than a corner radius turns the corner inside out, so this must be 0."""
        a, b = self.P, self.at(d)
        ea, eb = np.roll(a, -1, 0) - a, np.roll(b, -1, 0) - b
        return int(np.sum(np.sum(ea * eb, 1) < -1e-10))

    def __len__(self):
        return len(self.P)


def rounded_poly(corners, radii, seg=8):
    """CCW polygon with an arc at every corner. Works for concave corners too.
    Loop.edges[i] is the index of the vertex that starts straight edge i -> i+1."""
    pts = [np.asarray(c, float) for c in corners]
    n = len(pts)
    if np.isscalar(radii):
        radii = [radii] * n
    P, N, edges = [], [], {}
    for i in range(n):
        a, b, c = pts[i - 1], pts[i], pts[(i + 1) % n]
        d1 = (b - a) / np.linalg.norm(b - a)
        d2 = (c - b) / np.linalg.norm(c - b)
        turn = math.atan2(d1[0] * d2[1] - d1[1] * d2[0], d1 @ d2)
        r = radii[i]
        n1 = np.array([d1[1], -d1[0]])
        start = b - d1 * r * math.tan(abs(turn) / 2)
        s = 1.0 if turn > 0 else -1.0
        centre = start - s * n1 * r
        for k in range(seg + 1):
            th = turn * k / seg
            nn = np.array([n1[0] * math.cos(th) - n1[1] * math.sin(th),
                           n1[0] * math.sin(th) + n1[1] * math.cos(th)])
            P.append(centre + s * r * nn)
            N.append(nn)
        edges[i] = len(P) - 1
    return Loop(P, N, edges)


def rrect(w, d, r, seg=8, cx=0.0, cy=0.0):
    """Rounded rectangle; edges 0 front, 1 right, 2 back, 3 left."""
    x, y = w / 2, d / 2
    return rounded_poly([(cx - x, cy - y), (cx + x, cy - y), (cx + x, cy + y), (cx - x, cy + y)], r, seg)


def circle(r, n=32, cx=0.0, cy=0.0, phase=0.0):
    a = phase + np.arange(n) * 2 * math.pi / n
    N = np.stack([np.cos(a), np.sin(a)], 1)
    return Loop(N * r + (cx, cy), N)


# ------------------------------------------------------------------ profiles --
def profile(pts, radii=None, side=1, seg=5):
    """Open polyline [(d, h)...] with filleted interior corners, split into runs
    at hard corners. side=+1: surface normal is left of travel, -1: right."""
    pts = [np.asarray(p, float) for p in pts]
    n = len(pts)
    radii = radii or [0.0] * n
    dirs = [(pts[i + 1] - pts[i]) / np.linalg.norm(pts[i + 1] - pts[i]) for i in range(n - 1)]
    left = lambda d: side * np.array([-d[1], d[0]])
    runs, cur = [], [(pts[0], left(dirs[0]))]
    for i in range(1, n - 1):
        d1, d2, r = dirs[i - 1], dirs[i], radii[i]
        turn = math.atan2(d1[0] * d2[1] - d1[1] * d2[0], d1 @ d2)
        if r <= 0 or abs(turn) < 1e-6:
            cur.append((pts[i], left(d1)))
            if abs(turn) >= 1e-6:
                runs.append(cur)
                cur = [(pts[i], left(d2))]
            continue
        t = r * math.tan(abs(turn) / 2)
        s = 1.0 if turn > 0 else -1.0
        l1 = np.array([-d1[1], d1[0]])
        start = pts[i] - d1 * t
        centre = start + s * l1 * r
        for k in range(seg + 1):
            th = turn * k / seg
            co, si = math.cos(th), math.sin(th)
            l = np.array([l1[0] * co - l1[1] * si, l1[0] * si + l1[1] * co])
            cur.append((centre - s * l * r, side * l))
    cur.append((pts[-1], left(dirs[-1])))
    runs.append(cur)
    return [(np.array([p for p, _ in r]), np.array([q for _, q in r])) for r in runs]


def wall(h1, h0, top=None, bot=None, side=1, seg=4):
    """Vertical wall from h1 down to h0. Edge treatments: None (hard),
    ('f', r) fillet, ('c', size, soften) chamfer. side=+1 solid is inside the
    loop (outer wall), side=-1 solid is outside the loop (hole)."""
    s = -1.0 if side > 0 else 1.0
    pts, rad = [], []

    def edge(e, h, sign):
        if e is None:
            return [((0, h), 0.0)]
        if e[0] == 'f':
            return [((s * e[1], h), 0.0), ((0, h), e[1])]
        c, soft = e[1], e[2]
        t = soft * math.tan(math.pi / 8)
        return [((s * (c + t), h), 0.0), ((s * c, h), soft), ((0, h - sign * c), soft)]
    seq = edge(top, h1, 1) + edge(bot, h0, -1)[::-1]
    for p, r in seq:
        pts.append(p); rad.append(r)
    rad[0] = rad[-1] = 0.0
    return profile(pts, rad, side, seg)


def runs_start(runs):
    return runs[0][0][0][0]


def runs_end(runs):
    return runs[-1][0][-1][0]


# -------------------------------------------------------------------- frames --
class Frame:
    """Affine map from local (x, y, h) to part space."""
    def __init__(self, O=(0, 0, 0), A=None):
        self.O = np.asarray(O, float)
        self.A = np.eye(3) if A is None else np.asarray(A, float)
        self.B = np.linalg.inv(self.A).T

    def pt(self, xy, h):
        xy = np.asarray(xy, float)
        q = np.empty(xy.shape[:-1] + (3,))
        q[..., :2] = xy
        q[..., 2] = h
        return q @ self.A.T + self.O

    def nr(self, n):
        m = np.asarray(n, float) @ self.B.T
        return m / np.linalg.norm(m, axis=-1, keepdims=True)


IDENT = Frame()
#   deck coordinates -> world
DECK2WORLD = Frame((0, C.DECK_Y0, C.DECK_Z0), [[1, 0, 0], [0, C.COS, -C.SIN], [0, C.SIN, C.COS]])
#   (x, world y, deck w) -> world:  vertical walls cut by deck-parallel planes
PLAN2WORLD = Frame((0, 0, C.DECK_Z0 - C.DECK_Y0 * C.TAN), [[1, 0, 0], [0, 1, 0], [0, C.TAN, 1 / C.COS]])
#   (x, world y, deck w) -> deck
PLAN2DECK = Frame((0, -C.DECK_Y0 / C.COS, 0), [[1, 0, 0], [0, 1 / C.COS, C.SIN / C.COS], [0, 0, 1]])


def at(x=0.0, y=0.0, z=0.0):
    return Frame((x, y, z))


# ---------------------------------------------------------------------- mesh --
class Mesh:
    def __init__(self):
        self.V, self.N, self.F, self.count = [], [], [], 0
        self.folds = []                 # (offset, segments) turned inside out

    def add(self, V, N, faces, mat=0, flip=None):
        """faces: (k, 3|4) int array. Winding is matched to the normals."""
        V = np.asarray(V, float).reshape(-1, 3)
        N = np.asarray(N, float).reshape(-1, 3)
        f = np.asarray(faces, int)
        if len(f) == 0:
            return self
        if flip is None:
            a, b, c = V[f[:, 0]], V[f[:, 1]], V[f[:, 2]]
            g = np.cross(b - a, c - a)
            if f.shape[1] == 4:
                g = g + np.cross(c - a, V[f[:, 3]] - a)
            flip = np.sum(g * N[f].mean(1)) < 0
        if flip:
            f = f[:, ::-1]
        self.V.append(V); self.N.append(N)
        self.F.append((f + self.count, mat))
        self.count += len(V)
        return self

    # -- builders ------------------------------------------------------------
    def loft(self, loop, runs, frame=IDENT, mat=0, skip=(), ring_mat=None):
        """Sweep a loop along profile runs. skip: {(run, k, i)} quads to omit.
        ring_mat: {k: material} for single-run profiles, e.g. a cut chamfer."""
        n = len(loop)
        for ri, (dh, nn) in enumerate(runs):
            m = len(dh)
            for d in {round(float(x), 6) for x in dh[:, 0]}:
                f = loop.folds(d)
                if f:
                    self.folds.append((round(d, 3), f))
            V = np.stack([frame.pt(loop.at(d), h) for d, h in dh])
            L = np.empty((m, n, 3))
            for k in range(m):
                L[k, :, :2] = loop.N * nn[k, 0]
                L[k, :, 2] = nn[k, 1]
            q = _grid_quads(m, n, True)
            ring = np.repeat(np.arange(m - 1), n)
            keep = np.ones(len(q), bool)
            for r, k, i in skip:
                if r == ri:
                    keep[k * n + i] = False
            special = ring_mat or {}
            other = keep & ~np.isin(ring, list(special))
            NN = frame.nr(L)
            self.add(V, NN, q[other], mat)
            for k, mm in special.items():
                self.add(V[k:k + 2], NN[k:k + 2], _grid_quads(2, n, True), mm)
        return self

    def fill(self, outer, holes=(), frame=IDENT, h=0.0, up=1, mat=0):
        """Planar region with holes, triangulated by constrained Delaunay."""
        P, tri = triangulate(outer, holes)
        N = np.zeros((len(P), 3)); N[:, 2] = up
        return self.add(frame.pt(P, h), frame.nr(N), tri, mat)

    def prism(self, loop, h1, h0, top=None, bot=None, holes=(), frame=IDENT, mat=0, hole_mat=None, seg=4, caps=(True, True)):
        """Solid plate with treated edges and through holes.
        holes: iterable of (Loop, top edge, bottom edge)."""
        runs = wall(h1, h0, top, bot, 1, seg)
        self.loft(loop, runs, frame, mat)
        tops, bots = [], []
        for hl, ht, hb in holes:
            hr = wall(h1, h0, ht, hb, -1, seg)
            self.loft(hl, hr, frame, mat if hole_mat is None else hole_mat)
            tops.append(hl.at(runs_start(hr))); bots.append(hl.at(runs_end(hr)))
        if caps[0]:
            self.fill(loop.at(runs_start(runs)), tops, frame, h1, 1, mat)
        if caps[1]:
            self.fill(loop.at(runs_end(runs)), bots, frame, h0, -1, mat)
        return self

    def tube(self, path, r, seg=12, mat=0, caps=True):
        """Round wire along a 3D polyline using parallel transport."""
        path = np.asarray(path, float)
        T = np.gradient(path, axis=0)
        T /= np.linalg.norm(T, axis=1, keepdims=True)
        ref = np.array([0, 0, 1.0]) if abs(T[0][2]) < .9 else np.array([1.0, 0, 0])
        u = np.cross(T[0], ref); u /= np.linalg.norm(u)
        V, N = [], []
        a = np.arange(seg) * 2 * math.pi / seg
        for p, t in zip(path, T):
            u = u - t * (u @ t); u /= np.linalg.norm(u)
            v = np.cross(t, u)
            ring = np.outer(np.cos(a), u) + np.outer(np.sin(a), v)
            V.append(p + r * ring); N.append(ring)
        V, N = np.stack(V), np.stack(N)
        self.add(V, N, _grid_quads(len(path), seg, True), mat)
        if caps:
            for e, s in ((0, -1), (-1, 1)):
                vv = np.vstack([V[e], path[e]]); nn = np.tile(T[e] * s, (seg + 1, 1))
                self.add(vv, nn, [(i, (i + 1) % seg, seg) for i in range(seg)], mat)
        return self

    # -- output --------------------------------------------------------------
    def arrays(self):
        """Welded vertices, face list, per-corner normals and material ids."""
        V = np.vstack(self.V); N = np.vstack(self.N)
        key = np.floor(V / 1e-4 + 0.31830989).astype(np.int64)
        _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        inv = inv.reshape(-1)
        faces, norms, mats = [], [], []
        for f, m in self.F:
            g = inv[f]
            if f.shape[1] == 4:
                bad = (g[:, 0] == g[:, 1]) | (g[:, 1] == g[:, 2]) | (g[:, 2] == g[:, 3]) | (g[:, 3] == g[:, 0]) | (g[:, 0] == g[:, 2]) | (g[:, 1] == g[:, 3])
            else:
                bad = (g[:, 0] == g[:, 1]) | (g[:, 1] == g[:, 2]) | (g[:, 2] == g[:, 0])
            for a, b in zip(g[~bad].tolist(), f[~bad].tolist()):
                faces.append(a); norms.extend(b); mats.append(m)
            for a, b in zip(g[bad].tolist(), f[bad].tolist()):
                aa, bb = [], []
                for x, y in zip(a, b):
                    if x not in aa:
                        aa.append(x); bb.append(y)
                if len(aa) >= 3:
                    faces.append(aa); norms.extend(bb); mats.append(m)
        return V[first], faces, N[np.array(norms, int)], mats

    def to_mesh(self, name, materials=(), auto_normals=False, sharp_deg=38.0):
        V, faces, LN, mats = self.arrays()
        if self.folds:
            FOLDS[name] = list(self.folds)
        me = bpy.data.meshes.new(name)
        me.from_pydata((V * C.UNIT).tolist(), [], faces)
        for m in materials:
            me.materials.append(m)
        me.polygons.foreach_set("material_index", mats)
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        if auto_normals:
            me.set_sharp_from_angle(angle=math.radians(sharp_deg))
        else:
            me.normals_split_custom_set(LN.tolist())
        me.update()
        return me


def _grid_quads(m, n, wrap):
    """Quads for an m x n vertex grid, optionally closed along n."""
    k = np.arange(m - 1)[:, None]
    i = np.arange(n if wrap else n - 1)[None, :]
    j = (i + 1) % n
    return np.stack(np.broadcast_arrays(k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i), -1).reshape(-1, 4)


def points_in_poly(Q, poly):
    x, y = Q[:, 0][:, None], Q[:, 1][:, None]
    a, b = poly, np.roll(poly, -1, 0)
    cond = (a[:, 1] > y) != (b[:, 1] > y)
    with np.errstate(divide='ignore', invalid='ignore'):
        xi = (b[:, 0] - a[:, 0]) * (y - a[:, 1]) / (b[:, 1] - a[:, 1]) + a[:, 0]
    return (np.sum(cond & (x < xi), 1) % 2) == 1


def triangulate(outer, holes=(), extra=None):
    """Constrained Delaunay of outer minus holes. Returns points, triangles."""
    loops = [np.asarray(outer, float)] + [np.asarray(h, float) for h in holes]
    P = np.vstack(loops + ([np.asarray(extra, float)] if extra is not None and len(extra) else []))
    edges, s = [], 0
    for l in loops:
        n = len(l)
        edges += [(s + i, s + (i + 1) % n) for i in range(n)]
        s += n
    v, _, f, ov, _, _ = delaunay_2d_cdt([Vector(p) for p in P], edges, [], 0, 1e-6)
    Q = np.array([P[o[0]] if o else (q.x, q.y) for q, o in zip(v, ov)])
    f = np.array([t for t in f if len(t) == 3], int)
    c = Q[f].mean(1)
    keep = points_in_poly(c, loops[0])
    for h in loops[1:]:
        lo, hi = h.min(0), h.max(0)
        near = keep & np.all((c >= lo) & (c <= hi), 1)
        idx = np.nonzero(near)[0]
        if len(idx):
            keep[idx[points_in_poly(c[idx], h)]] = False
    f = f[keep]
    a, b, d = Q[f[:, 0]], Q[f[:, 1]], Q[f[:, 2]]
    area = np.abs((b[:, 0] - a[:, 0]) * (d[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (d[:, 0] - a[:, 0]))
    return Q, f[area > 1e-10]


# ------------------------------------------------------------- scene helpers --
def link(obj, collection, parent=None):
    collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def new_object(name, mesh, collection, parent=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    """Object at a millimetre location in its parent's space."""
    o = bpy.data.objects.new(name, mesh)
    o.location = [c * C.UNIT for c in loc]
    o.rotation_euler = rot
    return link(o, collection, parent)


def empty(name, collection, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), size=5.0):
    o = bpy.data.objects.new(name, None)
    o.empty_display_size = size * C.UNIT
    o.empty_display_type = 'PLAIN_AXES'
    o.location = [c * C.UNIT for c in loc]
    o.rotation_euler = rot
    return link(o, collection, parent)


def skin(M, rings, ref, mat=0):
    """Smooth surface through corresponding closed rings, numeric normals."""
    R = np.asarray(rings, float)
    Ti = np.roll(R, -1, 1) - np.roll(R, 1, 1)
    Tk = np.gradient(R, axis=0)
    N = np.cross(Ti, Tk)
    N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-12)
    ref = np.asarray(ref, float)
    if np.sum(N * np.broadcast_to(ref, R.shape)) < 0:
        N = -N
    M.add(R, N, _grid_quads(R.shape[0], R.shape[1], True), mat)
    return M


def ribbon(M, pts, width, z, up=1, mat=0):
    """Flat mitred strip along a 2D polyline (PCB traces, silkscreen lines)."""
    p = np.asarray(pts, float)
    d = np.diff(p, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True)
    n = np.column_stack([-d[:, 1], d[:, 0]])
    m = np.vstack([n[:1], (n[:-1] + n[1:]) / 2, n[-1:]])
    k = 1 / np.maximum(np.sum(m * np.vstack([n[:1], n]), 1), .35)
    o = m * (k * width / 2)[:, None]
    V = np.concatenate([np.column_stack([p + o, np.full(len(p), z)]), np.column_stack([p - o, np.full(len(p), z)])])
    q = [(i, i + 1, len(p) + i + 1, len(p) + i) for i in range(len(p) - 1)]
    M.add(V, np.tile([0, 0, float(up)], (len(V), 1)), q, mat)
    return M
