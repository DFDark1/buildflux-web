"""Mesh assembly from numpy arrays. Lengths in millimetres until Part.build()."""
import bpy
import numpy as np
from config import UNIT


def unit(v):
    n = np.linalg.norm(v, axis=-1, keepdims=True)
    return v / np.where(n < 1e-12, 1, n)


def grid_faces(nu, nv, cu=False, cv=False, flip=False):
    """Quads for points indexed [i * nv + j]. Normal follows du x dv."""
    i, j = np.meshgrid(np.arange(nu if cu else nu - 1), np.arange(nv if cv else nv - 1), indexing='ij')
    i2, j2 = (i + 1) % nu, (j + 1) % nv
    F = np.stack([i * nv + j, i2 * nv + j, i2 * nv + j2, i * nv + j2], -1).reshape(-1, 4)
    return F[:, ::-1] if flip else F


def grid_uv(U, V, flip=False):
    """Per-corner UVs matching grid_faces. U, V hold one extra value on closed axes."""
    i, j = np.meshgrid(np.arange(len(U) - 1), np.arange(len(V) - 1), indexing='ij')
    c = np.stack([np.stack([U[i], V[j]], -1), np.stack([U[i + 1], V[j]], -1),
                  np.stack([U[i + 1], V[j + 1]], -1), np.stack([U[i], V[j + 1]], -1)], -2).reshape(-1, 4, 2)
    return c[:, ::-1] if flip else c


def grid_normals(P, cu=False, cv=False):
    """Vertex normals of a surface grid P[i, j, 3] by central differences."""
    def d(A, ax, closed):
        if closed:
            return np.roll(A, -1, ax) - np.roll(A, 1, ax)
        return np.gradient(A, axis=ax)
    return unit(np.cross(d(P, 0, cu), d(P, 1, cv)))


def face_normals(V, F):
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    if F.shape[1] == 4:
        return np.cross(c - a, V[F[:, 3]] - b)
    return np.cross(b - a, c - a)


def vertex_normals(V, faces):
    N = np.zeros_like(V)
    for F in faces:
        fn = face_normals(V, F)
        for k in range(F.shape[1]):
            np.add.at(N, F[:, k], fn)
    return unit(N)


class Part:
    """Collects surface patches. Patches keep their own normals, so an edge between
    two patches is crisp, while coincident vertices are welded into one solid."""

    def __init__(self):
        self.V, self.F, self.N, self.UV, self.M, self.A = [], [], [], [], [], {}
        self.nv = self.nl = 0

    def add(self, V, F, N=None, uv=None, mat=0, attrs=None, flat=False):
        """V (n,3); F (m,3|4) or list of such; N per vertex; uv per vertex (n,2) or per corner (m,k,2)."""
        V = np.asarray(V, float).reshape(-1, 3)
        faces = F if isinstance(F, (list, tuple)) else [F]
        faces = [np.asarray(f, np.int64) for f in faces if len(f)]
        if not flat:
            N = vertex_normals(V, faces) if N is None else np.asarray(N, float).reshape(-1, 3)
        uvs = uv if isinstance(uv, (list, tuple)) else [uv] * len(faces)
        for f, t in zip(faces, uvs):
            self.F.append(f + self.nv)
            self.N.append(np.repeat(unit(face_normals(V, f)), f.shape[1], 0) if flat else N[f.ravel()])
            if t is None:
                self.UV.append(np.zeros((f.size, 2)))
            else:
                t = np.asarray(t, float)
                self.UV.append(t[f.ravel()] if t.ndim == 2 else t.reshape(-1, 2))
            self.M.append(np.full(len(f), mat, np.int32))
            for name, val in (attrs or {}).items():
                self.A.setdefault(name, []).append((self.nl, np.broadcast_to(np.asarray(val, float), (len(V),))[f.ravel()]))
            self.nl += f.size
        self.V.append(V)
        self.nv += len(V)
        return self

    def grid(self, P, cu=False, cv=False, flip=False, N=None, uv=None, mat=0, attrs=None):
        nu, nv = P.shape[:2]
        N = grid_normals(P, cu, cv) if N is None else N
        if flip:
            N = -N if N is not None else None
        t = grid_uv(uv[0], uv[1], flip) if uv is not None else None
        at = {k: np.asarray(v, float).reshape(-1) if np.ndim(v) else v for k, v in (attrs or {}).items()}
        return self.add(P.reshape(-1, 3), grid_faces(nu, nv, cu, cv, flip), N.reshape(-1, 3), t, mat, at)

    def transform(self, fn, flip=False):
        """Apply fn(points) -> points and fn-consistent mirroring before building."""
        self.V = [fn(v) for v in self.V]
        base = fn(np.zeros((1, 3)))
        self.N = [unit(fn(n) - base) for n in self.N]
        if flip:
            sizes = [f.shape[1] for f in self.F]
            self.F = [f[:, ::-1] for f in self.F]
            self.N = [n.reshape(-1, k, 3)[:, ::-1].reshape(-1, 3) for n, k in zip(self.N, sizes)]
            self.UV = [t.reshape(-1, k, 2)[:, ::-1].reshape(-1, 2) for t, k in zip(self.UV, sizes)]
            k_at = {}
            off = 0
            for f in self.F:
                k_at[off] = f.shape[1]
                off += f.size
            self.A = {n: [(o, a.reshape(-1, k_at[o])[:, ::-1].reshape(-1)) for o, a in L] for n, L in self.A.items()}
        return self

    def build(self, name, mats=(), weld=2e-5, free=True, alt=None):
        """alt: the same part in a second shape; stored as the vector attribute `flex_offset`."""
        V = np.concatenate(self.V)
        V2 = np.concatenate(alt.V) if alt else None
        sizes = np.concatenate([np.full(len(f), f.shape[1]) for f in self.F])
        L = np.concatenate([f.ravel() for f in self.F])
        N = np.concatenate(self.N)
        UV = np.concatenate(self.UV)
        M = np.concatenate(self.M)
        if weld:
            key = np.round(V / weld).astype(np.int64)
            _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
            V, L = V[first], inv.ravel()[L]
            V2 = V2[first] if alt else None
        # drop faces that collapsed while welding
        start = np.concatenate([[0], np.cumsum(sizes)[:-1]])
        idx = np.repeat(np.arange(len(sizes)), sizes)
        nxt = np.arange(len(L)) + 1
        nxt[start + sizes - 1] = start
        same = np.zeros(len(sizes), np.int64)
        np.add.at(same, idx, L == L[nxt])
        keep_loop = np.ones(len(L), bool)
        if same.any():
            keep_loop = L != L[nxt]
            cnt = np.bincount(idx[keep_loop], minlength=len(sizes))
            good = cnt >= 3
            keep_loop &= good[idx]
            sizes, M = cnt[good], M[good]
            L, N, UV = L[keep_loop], N[keep_loop], UV[keep_loop]
            start = np.concatenate([[0], np.cumsum(sizes)[:-1]])
        me = bpy.data.meshes.new(name)
        me.vertices.add(len(V))
        me.vertices.foreach_set('co', (V * UNIT).astype(np.float32).ravel())
        me.loops.add(len(L))
        me.loops.foreach_set('vertex_index', L.astype(np.int32))
        me.polygons.add(len(sizes))
        me.polygons.foreach_set('loop_start', start.astype(np.int32))
        me.polygons.foreach_set('material_index', M.astype(np.int32))
        if np.any(UV):
            me.uv_layers.new(name='UVMap').data.foreach_set('uv', UV.astype(np.float32).ravel())
        for n, chunks in self.A.items():
            full = np.zeros(self.nl)
            for off, val in chunks:
                full[off:off + len(val)] = val
            a = me.attributes.new(n, 'FLOAT', 'CORNER')
            a.data.foreach_set('value', full[keep_loop].astype(np.float32))
        if alt:
            me.attributes.new('flex_offset', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', ((V2 - V) * UNIT).astype(np.float32).ravel())
        for m in mats:
            me.materials.append(m)
        me.update(calc_edges=True)
        me.polygons.foreach_set('use_smooth', np.ones(len(sizes), bool))
        if free:
            a = me.attributes.new('custom_normal', 'FLOAT_VECTOR', 'CORNER')
            a.data.foreach_set('vector', unit(N).astype(np.float32).ravel())
        else:
            me.normals_split_custom_set(unit(N).astype(np.float32))
        me.update()
        return me


def to_world(side):
    """CUP/YOKE frame (w, y, z) -> mesh frame (x, y, z). side +1 left, -1 right."""
    return (lambda P: np.stack([side * P[..., 0], P[..., 1], P[..., 2]], -1))


def obj(name, data, coll, parent=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    o = bpy.data.objects.new(name, data)
    coll.objects.link(o)
    o.parent = parent
    o.location = [c * UNIT for c in loc]
    o.rotation_euler = rot
    return o


def curves(name, strands, radius, mats=(), attrs=None, alt=None):
    """Hair-curve data block. strands: list of (n,3) arrays or one (m,n,3) array, mm."""
    if isinstance(strands, np.ndarray) and strands.ndim == 3:
        sizes = np.full(len(strands), strands.shape[1])
        P = strands.reshape(-1, 3)
    else:
        sizes = np.array([len(s) for s in strands])
        P = np.concatenate(strands)
    hc = bpy.data.hair_curves.new(name)
    hc.add_curves([int(s) for s in sizes])
    hc.points.foreach_set('position', (P * UNIT).astype(np.float32).ravel())
    r = hc.attributes.get('radius') or hc.attributes.new('radius', 'FLOAT', 'POINT')
    r.data.foreach_set('value', np.broadcast_to(np.asarray(radius, float) * UNIT, (len(P),)).astype(np.float32))
    for n, val in (attrs or {}).items():
        val = np.asarray(val, np.float32)
        dom = 'CURVE' if len(val) == len(sizes) else 'POINT'
        hc.attributes.new(n, 'FLOAT', dom).data.foreach_set('value', val)
    if alt is not None:
        Q = alt.reshape(-1, 3) if isinstance(alt, np.ndarray) else np.concatenate(alt)
        hc.attributes.new('flex_offset', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', ((Q - P) * UNIT).astype(np.float32).ravel())
    for m in mats:
        hc.materials.append(m)
    return hc
