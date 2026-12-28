"""Signed-distance modelling for parts that need organic blends, holes and engraving.

A shape is a function f(x, y, z) -> distance (negative inside), vectorised over numpy
arrays. polygonize() extracts an all-quad mesh (surface nets), pulls every vertex onto
the exact surface and takes normals from the field, so shading is as smooth as the
formula, independent of mesh resolution.
"""
import numpy as np
from .meshlib import unit


# --- combinators -------------------------------------------------------------
def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * h * k / 6


def smax(a, b, k):
    return -smin(-a, -b, k)


def rbox2(px, py, hx, hy, r):
    """2-D rounded box."""
    qx, qy = np.abs(px) - hx + r, np.abs(py) - hy + r
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r


def extrude(d2, h, half, r=0.0):
    """Extrude a 2-D distance along h with edge rounding r."""
    qx, qy = d2 + r, np.abs(h) - half + r
    return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r


def chamfer_extrude(d2, h, half, c):
    """Extrusion with 45 degree edge chamfers of leg c."""
    a, b = d2, np.abs(h) - half
    return np.maximum(np.maximum(a, b), (a + b + c) * np.sqrt(.5))


def segment2(px, py, a, b):
    ax, ay, bx, by = *a, *b
    dx, dy = bx - ax, by - ay
    t = np.clip(((px - ax) * dx + (py - ay) * dy) / max(dx * dx + dy * dy, 1e-12), 0, 1)
    return np.hypot(px - ax - t * dx, py - ay - t * dy)


def arc2(px, py, c, r, a0, a1):
    """Distance to an arc from angle a0 to a1 (radians, counter-clockwise, a1 > a0)."""
    x, y = px - c[0], py - c[1]
    m, h = (a0 + a1) / 2, (a1 - a0) / 2
    ang = (np.arctan2(y, x) - m + np.pi) % (2 * np.pi) - np.pi
    e0 = np.hypot(x - r * np.cos(a0), y - r * np.sin(a0))
    e1 = np.hypot(x - r * np.cos(a1), y - r * np.sin(a1))
    return np.where(np.abs(ang) <= h, np.abs(np.hypot(x, y) - r), np.minimum(e0, e1))


# --- polygoniser -------------------------------------------------------------
_E = [((0, 0, 0), a) for a in range(3)] + [((1, 0, 0), 1), ((1, 0, 0), 2), ((0, 1, 0), 0), ((0, 1, 0), 2),
      ((0, 0, 1), 0), ((0, 0, 1), 1), ((1, 1, 0), 2), ((1, 0, 1), 1), ((0, 1, 1), 0)]


def grad(f, V, e=2e-3):
    x, y, z = V.T
    return np.stack([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z),
                     f(x, y, z + e) - f(x, y, z - e)], 1) / (2 * e)


def polygonize(f, lo, hi, h, relax=2, project=4, block=14, lip=1.5):
    """Sparse surface nets. Only blocks near the surface are sampled, so fine
    resolutions stay cheap. Returns vertices, quads, normals (all exact on f = 0)."""
    lo, hi = np.asarray(lo, float), np.asarray(hi, float)
    n = np.ceil((hi - lo) / h).astype(int) + 1                    # nodes
    nb = np.ceil((n - 1) / block).astype(int)
    B = np.stack(np.meshgrid(*[np.arange(q) for q in nb], indexing='ij'), -1).reshape(-1, 3) * block
    rad = np.sqrt(3) * (block + 1) * h / 2
    d = f(*(lo + (B + block / 2) * h).T)
    B = B[np.abs(d) < rad * lip]
    g = np.arange(block + 1)
    gi = np.stack(np.meshgrid(g, g, g, indexing='ij'), -1).reshape(-1, 3)
    key = lambda c: (c[:, 0].astype(np.int64) * (n[1] + 2) + c[:, 1]) * (n[2] + 2) + c[:, 2]
    keys, verts, quads = [], [], []
    for c0 in range(0, len(B), 64):                               # 64 blocks at a time
        b = B[c0:c0 + 64]
        X = lo + (b[:, None] + gi[None]) * h
        F = f(X[..., 0].ravel(), X[..., 1].ravel(), X[..., 2].ravel()).reshape(len(b), block + 1, block + 1, block + 1)
        S = F < 0
        cnt = sum(S[:, a:block + a, q:block + q, r:block + r].astype(np.uint8) for a in (0, 1) for q in (0, 1) for r in (0, 1))
        m, I, J, K = np.nonzero((cnt > 0) & (cnt < 8))
        if len(m):
            acc, num = np.zeros((len(m), 3)), np.zeros(len(m))
            for (o, ax) in _E:
                p = list(o); p[ax] += 1
                u, v = F[m, I + o[0], J + o[1], K + o[2]], F[m, I + p[0], J + p[1], K + p[2]]
                x = (u < 0) != (v < 0)
                t = np.where(x, u / np.where(u == v, 1, u - v), 0)
                for q in range(3):
                    acc[:, q] += x * (o[q] + (t if q == ax else 0))
                num += x
            cell = b[m] + np.stack([I, J, K], 1)
            keys.append(key(cell)); verts.append(lo + (cell + acc / num[:, None]) * h)
        for ax in range(3):
            sl0 = [slice(None)] + [slice(0, block)] * 3
            sl1 = list(sl0); sl1[ax + 1] = slice(1, block + 1)
            s0, s1 = S[tuple(sl0)], S[tuple(sl1)]
            m, I, J, K = np.nonzero(s0 != s1)
            if not len(m):
                continue
            e = b[m] + np.stack([I, J, K], 1)
            du, dv = np.zeros(3, int), np.zeros(3, int)
            du[(ax + 1) % 3], dv[(ax + 2) % 3] = 1, 1
            ok = (e @ du > 0) & (e @ dv > 0)
            q = np.stack([key(c) for c in (e - du - dv, e - dv, e, e - du)], 1)
            out = ~s0[m, I, J, K]
            q[out] = q[out][:, ::-1]
            quads.append(q[ok])
    keys, V = np.concatenate(keys), np.concatenate(verts)
    o = np.argsort(keys)
    keys, V, Q = keys[o], V[o], np.concatenate(quads)
    pos = np.searchsorted(keys, Q).clip(0, len(keys) - 1)
    Q = pos[(keys[pos] == Q).all(1)]

    def snap(V, it):
        for _ in range(it):
            gr = grad(f, V)
            step = (f(*V.T) / np.maximum((gr * gr).sum(1), .05))[:, None] * gr
            m = np.linalg.norm(step, axis=1, keepdims=True)
            V = V - step * np.minimum(1, h / np.maximum(m, 1e-12))
        return V
    V = snap(V, project)
    nn = len(V)
    E = np.concatenate([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 3]], Q[:, [3, 0]]])
    w = np.bincount(E.ravel(), minlength=nn).astype(float)
    for _ in range(relax):
        A = np.stack([np.bincount(E[:, 0], V[E[:, 1], k], nn) + np.bincount(E[:, 1], V[E[:, 0], k], nn) for k in range(3)], 1)
        gr = unit(grad(f, V))
        D = A / w[:, None] - V
        D -= (D * gr).sum(1, keepdims=True) * gr
        V = snap(V + D * .55, 2)
    return V, Q, unit(grad(f, V))
