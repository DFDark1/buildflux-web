"""Machined pockets, holes and engravings in a structured surface grid.

A block of grid cells is removed, a ring mesh with the exact edge profile is placed in
the opening, and the two are bridged. Every vertex lies on the true surface and carries
its true normal, so a pocket never disturbs the reflections around it.
"""
import numpy as np
from .meshlib import grid_faces, unit


def circle(r, n=96):
    a = np.arange(n) / n * 2 * np.pi
    d = np.stack([np.cos(a), np.sin(a)], 1)
    return lambda o: (d * (r + o), d)


def stadium(half, r, n=128, vertical=False):
    """Slot with half length `half` (centre to centre of the round ends) and radius r."""
    per = 4 * half + 2 * np.pi * r
    s = (np.arange(n) + .5) / n * per
    c, d = np.zeros((n, 2)), np.zeros((n, 2))
    e = [half * 2, half * 2 + np.pi * r, half * 4 + np.pi * r, per]
    m = s < e[0];                 c[m] = np.stack([half - s[m], 0 * s[m]], 1); d[m] = (0, 1)
    m = (s >= e[0]) & (s < e[1]); a = np.pi / 2 + (s[m] - e[0]) / r; c[m] = (-half, 0); d[m] = np.stack([np.cos(a), np.sin(a)], 1)
    m = (s >= e[1]) & (s < e[2]); c[m] = np.stack([-half + s[m] - e[1], 0 * s[m]], 1); d[m] = (0, -1)
    m = s >= e[2];                a = -np.pi / 2 + (s[m] - e[2]) / r; c[m] = (half, 0); d[m] = np.stack([np.cos(a), np.sin(a)], 1)
    if vertical:
        c, d = np.stack([-c[:, 1], c[:, 0]], 1), np.stack([-d[:, 1], d[:, 0]], 1)
    return lambda o: (c + d * (r + o), d)


def bridge(A, B, ca):
    """Triangles between two counter-clockwise loops around ca; A outer, B inner.
    Returns indices into the concatenation [A, B]."""
    na, nb = len(A), len(B)
    ta = np.unwrap(np.arctan2(A[:, 1] - ca[1], A[:, 0] - ca[0]))
    tb = np.unwrap(np.arctan2(B[:, 1] - ca[1], B[:, 0] - ca[0]))
    j0 = int(np.argmin(np.abs((tb - ta[0] + np.pi) % (2 * np.pi) - np.pi)))
    tb = np.concatenate([tb[j0:], tb[:j0] + 2 * np.pi])
    tb += 2 * np.pi * np.round((ta[0] - tb[0]) / (2 * np.pi))
    ta, tb = np.append(ta, ta[0] + 2 * np.pi), np.append(tb, tb[0] + 2 * np.pi)
    area = lambda p, q, r: (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
    T, i, j = [], 0, 0
    while i < na or j < nb:
        a0, a1 = A[i % na], A[(i + 1) % na]
        b0, b1 = B[(j + j0) % nb], B[(j + 1 + j0) % nb]
        go_a, go_b = i < na, j < nb
        if go_a and go_b:                                   # never fold a triangle over at a corner
            sa, sb = area(a0, a1, b0), area(a0, b1, b0)
            go_a = sa > 0 and (sb <= 0 or ta[i + 1] <= tb[j + 1])
            if sa <= 0 and sb <= 0:
                go_a = ta[i + 1] <= tb[j + 1]
        if go_a:
            T.append((i % na, (i + 1) % na, na + (j + j0) % nb)); i += 1
        else:
            T.append((i % na, na + (j + 1 + j0) % nb, na + (j + j0) % nb)); j += 1
    return np.array(T)


class Sheet:
    """Structured grid over (s, v) with pockets. surf(s, v) -> points, normals (mm)."""

    def __init__(self, surf, S, V, closed_s=None):
        self.surf, self.S, self.V, self.per = surf, np.asarray(S, float), np.asarray(V, float), closed_s
        self.keep = np.ones((len(self.S) if closed_s else len(self.S) - 1, len(self.V) - 1), bool)
        self.extra = []

    def _claim(self, ii, j0, j1, s0):
        """Take a block of cells out of the sheet. If two openings shared a cell, one would cover the other."""
        ii = ii % len(self.S) if self.per else ii
        if not self.keep[ii, j0:j1].all():
            raise ValueError(f'the opening at s = {s0:.2f} mm overlaps an earlier one')
        self.keep[ii, j0:j1] = False

    def cut(self, s0, v0, outline, edge=.25, chamfer=False, depth=2.0, axis=None, spread=(.12, .3, .6, 1.1),
            floor=True, mats=(0, 1, 2), n_edge=7, floor_r=.15, taper=0.0):
        """Pocket at (s0, v0). mats: surface, edge, inside. Returns the pocket frame."""
        ns = len(self.S)
        pitch = np.median(np.diff(self.S))
        P0, N0 = self.surf(np.array([s0]), np.array([v0]))
        axis = N0[0] if axis is None else np.asarray(axis, float)
        outer, _ = outline(edge + spread[-1])
        lo, hi = outer.min(0) - pitch * .35, outer.max(0) + pitch * .35
        i0 = int(np.floor((s0 + lo[0] - self.S[0]) / pitch)); i1 = int(np.ceil((s0 + hi[0] - self.S[0]) / pitch))
        j0 = int(np.searchsorted(self.V, v0 + lo[1], 'right') - 1); j1 = int(np.searchsorted(self.V, v0 + hi[1], 'left'))
        j0, j1 = max(j0, 0), min(j1, len(self.V) - 1)
        ii = np.arange(i0, i1)
        self._claim(ii, j0, j1, s0)
        si = lambda i: self.S[i % ns] + (self.per * np.floor(i / ns) if self.per else 0)
        loop = [(si(i), self.V[j0]) for i in range(i0, i1)] + [(si(i1), self.V[j]) for j in range(j0, j1)] + \
               [(si(i), self.V[j1]) for i in range(i1, i0, -1)] + [(si(i0), self.V[j]) for j in range(j1, j0, -1)]
        loop = np.array(loop) - (s0, v0)
        at = lambda q: self.surf(s0 + q[:, 0], v0 + q[:, 1])
        # flat rings around the opening
        rings = [outline(edge + o)[0] for o in spread[::-1]] + [outline(edge)[0]]
        P = np.stack([at(r)[0] for r in rings]); N = np.stack([at(r)[1] for r in rings])
        T = bridge(loop, rings[0], (0, 0))
        LP, LN = at(loop)
        self.extra.append((np.concatenate([LP, P[0]]), T, np.concatenate([LN, N[0]]), mats[0], np.concatenate([loop, rings[0]]) + (s0, v0)))
        m, n = P.shape[:2]
        uv = np.stack(rings) + (s0, v0)
        self.extra.append((P.reshape(-1, 3), grid_faces(m, n, cv=True, flip=True), N.reshape(-1, 3), mats[0], uv.reshape(-1, 2)))
        # edge: 45 degree chamfer or quarter round
        base, d = outline(0)
        eps = 1e-3
        Pa = at(base + d * eps)[0] - at(base - d * eps)[0]
        out = unit(Pa)
        th = np.linspace(0, np.pi / 2, n_edge)
        if chamfer:
            Q = [at(outline(edge)[0])[0], at(base)[0] - axis * edge]
            nn = unit(at(base)[1] - out)
            self._ring(np.stack(Q), np.stack([nn, nn]), mats[1])
        else:
            Q, M = [], []
            for a in th:
                q = outline(edge * (1 - np.sin(a)))[0]
                p, nm = at(q)
                Q.append(p - axis * edge * (1 - np.cos(a))); M.append(unit(nm * np.cos(a) - out * np.sin(a)))
            self._ring(np.stack(Q), np.stack(M), mats[1])
        # inside wall down to a flat floor
        top = at(base)[0] - axis * edge
        flat = P0[0] - axis * depth
        low = top - ((top - flat) @ axis)[:, None] * axis
        cen = low.mean(0)
        if taper:
            low = cen + (low - cen) * (1 - taper)
        wn = -unit(out - (out @ axis)[:, None] * axis)
        fr = floor_r if floor else 0
        self._ring(np.stack([top, low + axis * fr]), np.stack([wn, wn]), mats[2])
        if floor:
            Q, M = [], []
            for a in np.linspace(0, np.pi / 2, 5):
                Q.append(low + axis * fr * (1 - np.sin(a)) + wn * fr * (1 - np.cos(a))); M.append(unit(wn * np.cos(a) + axis * np.sin(a)))
            self._ring(np.stack(Q), np.stack(M), mats[2])
            inner = low + wn * fr
            R = np.stack([cen + (inner - cen) * k for k in (1, .66, .33, 0)])
            self._ring(R, np.broadcast_to(axis, R.shape), mats[2])
        return dict(P=P0[0], N=N0[0], axis=axis, floor=flat, s=s0, v=v0)

    def _ring(self, P, N, mat):
        m, n = P.shape[:2]
        self.extra.append((P.reshape(-1, 3), grid_faces(m, n, cv=True, flip=True), np.asarray(N).reshape(-1, 3), mat, None))

    def patch(self, s0, v0, hs, hv, step, height, mats=(0, 0), attr='engrave', margin=None):
        """Dense rectangular field displaced by height(a, b) -> (offset along the normal, mask)."""
        ns = len(self.S)
        pitch = np.median(np.diff(self.S))
        i0 = int(np.floor((s0 - hs - self.S[0]) / pitch - .3)); i1 = int(np.ceil((s0 + hs - self.S[0]) / pitch + .3))
        j0 = int(np.searchsorted(self.V, v0 - hv - .15, 'right') - 1); j1 = int(np.searchsorted(self.V, v0 + hv + .15, 'left'))
        ii = np.arange(i0, i1)
        self._claim(ii, j0, j1, s0)
        si = lambda i: self.S[i % ns] + (self.per * np.floor(i / ns) if self.per else 0)
        loop = np.array([(si(i), self.V[j0]) for i in range(i0, i1)] + [(si(i1), self.V[j]) for j in range(j0, j1)] +
                        [(si(i), self.V[j1]) for i in range(i1, i0, -1)] + [(si(i0), self.V[j]) for j in range(j1, j0, -1)]) - (s0, v0)
        na, nb = int(2 * hs / step) + 1, int(2 * hv / step) + 1
        a, b = np.linspace(-hs, hs, na), np.linspace(-hv, hv, nb)
        A, B = np.meshgrid(a, b, indexing='ij')
        P, N = self.surf(s0 + A.ravel(), v0 + B.ravel())
        h, mask = height(A.ravel(), B.ravel())
        Q = (P + N * h[:, None]).reshape(na, nb, 3)
        G = unit(np.cross(np.gradient(Q, axis=0), np.gradient(Q, axis=1)))
        flat = (np.abs(h) < 1e-6).reshape(na, nb)
        G[flat] = N.reshape(na, nb, 3)[flat]
        edge = np.array([(i, 0) for i in range(na - 1)] + [(na - 1, j) for j in range(nb - 1)] +
                        [(i, nb - 1) for i in range(na - 1, 0, -1)] + [(0, j) for j in range(nb - 1, 0, -1)])
        rim = np.stack([a[edge[:, 0]], b[edge[:, 1]]], 1)
        T = bridge(loop, rim, (0, 0))
        PL, NL = self.surf(s0 + loop[:, 0], v0 + loop[:, 1])
        PR, NR = self.surf(s0 + rim[:, 0], v0 + rim[:, 1])
        self.extra.append((np.concatenate([PL, PR]), T, np.concatenate([NL, NR]), mats[0], np.concatenate([loop, rim]) + (s0, v0)))
        uv = np.stack([s0 + A.ravel(), v0 + B.ravel()], 1)
        self.extra.append((Q.reshape(-1, 3), grid_faces(na, nb), G.reshape(-1, 3), mats[1], uv, {attr: mask}))

    def into(self, part, mat=0, flip=False, uv_scale=.1):
        ns, nv = len(self.S), len(self.V)
        s, v = np.meshgrid(self.S, self.V, indexing='ij')
        P, N = self.surf(s.ravel(), v.ravel())
        F = grid_faces(ns, nv, cu=bool(self.per))
        i, j = np.nonzero(np.ones_like(self.keep))
        k = self.keep[i, j]
        S2 = np.append(self.S, self.S[0] + self.per) if self.per else self.S
        t = np.stack([np.stack([S2[i], self.V[j]], -1), np.stack([S2[i + 1], self.V[j]], -1),
                      np.stack([S2[i + 1], self.V[j + 1]], -1), np.stack([S2[i], self.V[j + 1]], -1)], 1)[k] * uv_scale
        part.add(P, F[k], N, t, mat)
        for e in self.extra:
            V, T, M, m, u = e[:5]
            part.add(V, T, M, None if u is None else u * uv_scale, m, e[5] if len(e) > 5 else None)
        return part
