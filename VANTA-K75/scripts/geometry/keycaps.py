"""Sculpted Cherry-style double-shot keycaps.

A cap is defined by an analytic top surface plus tapered walls between two
corresponding rounded rectangles, joined by a tangent-continuous softened rim.
Legends are generated from the same analytic surface, so they follow it exactly.
"""
import math
import numpy as np
import config as C
from geometry.meshlib import Mesh, _grid_quads, circle, rounded_poly, wall, runs_end, at


class CapSurface:
    """Analytic top surface of one cap, in cap space (z = 0 at the skirt)."""
    def __init__(self, width_u, prof):
        s = C.SCULPT[prof]
        self.width_u, self.prof = width_u, prof
        self.H, self.t = s["h"], math.tan(math.radians(s["tilt"]))
        self.Wb, self.Db = width_u * C.U - C.CAP_GAP, C.U - C.CAP_GAP
        inset = (C.U - C.CAP_GAP) - C.CAP_TOP_W
        self.Wt, self.Dt = self.Wb - inset, C.CAP_TOP_D
        self.yc = C.CAP_TOP_SHIFT
        self.convex = prof == "SP"
        a = self.Wt / 2
        self.dep = 0.0 if self.convex else C.CAP_DISH
        self.R = None if self.convex else (a * a + self.dep ** 2) / (2 * self.dep)
        self.Rs = 30.0

    def z(self, x, y):
        x, y = np.asarray(x, float), np.asarray(y, float)
        z = self.H - self.t * (y - self.yc)
        if self.convex:
            return z - (y - self.yc) ** 2 / (2 * self.Rs)
        return z - self.dep + self.R - np.sqrt(np.maximum(self.R ** 2 - x * x, 0))

    def grad(self, x, y):
        x, y = np.asarray(x, float), np.asarray(y, float)
        if self.convex:
            return np.zeros_like(x), -self.t - (y - self.yc) / self.Rs
        return x / np.sqrt(np.maximum(self.R ** 2 - x * x, 1e-9)), np.full_like(y, -self.t)


def _ring(w, d, r, cy, nsx, nsy, nc):
    """Rounded rectangle starting at the 45 degree point of the front-left
    corner, so its samples map onto the border of an M x N grid."""
    P, N = [], []
    h = nc // 2
    for cx_s, cy_s, a0, ns in ((1, -1, -90, nsx), (1, 1, 0, nsy), (-1, 1, 90, nsx), (-1, -1, 180, nsy)):
        # half arc leaving the previous corner, straight run, half arc into this corner
        px, py = {(-90): (-1, -1), 0: (1, -1), 90: (1, 1), 180: (-1, 1)}[a0]
        pc = np.array([px * (w / 2 - r), cy + py * (d / 2 - r)])
        cc = np.array([cx_s * (w / 2 - r), cy + cy_s * (d / 2 - r)])
        for k in range(h):
            a = math.radians(a0 - 45 + 45 * k / h)
            n = np.array([math.cos(a), math.sin(a)])
            P.append(pc + r * n); N.append(n)
        n = np.array([math.cos(math.radians(a0)), math.sin(math.radians(a0))])
        s, e = pc + r * n, cc + r * n
        for k in range(ns):
            P.append(s + (e - s) * k / ns); N.append(n)
        for k in range(h):
            a = math.radians(a0 + 45 * k / h)
            n = np.array([math.cos(a), math.sin(a)])
            P.append(cc + r * n); N.append(n)
    return np.array(P), np.array(N)


def _coons(B, M, N):
    """Fill a closed ring of 2(M+N) points with an (M+1) x (N+1) grid."""
    bot = B[:M + 1]
    right = B[M:M + N + 1]
    top = B[M + N:2 * M + N + 1][::-1]
    left = np.vstack([B[2 * M + N:], B[:1]])[::-1]
    u = np.linspace(0, 1, M + 1)[:, None, None]
    v = np.linspace(0, 1, N + 1)[None, :, None]
    S = (1 - v) * bot[:, None] + v * top[:, None] + (1 - u) * left[None] + u * right[None]
    S -= (1 - u) * (1 - v) * bot[0] + u * (1 - v) * bot[-1] + (1 - u) * v * top[0] + u * v * top[-1]
    return S


#  resolution: corner segments, spacing and least number of segments across, segments in depth,
#  rings of the rim (inside, outside), of the wall and of the softened edge, homing bar (end, straight, rings)
FINE = dict(nc=12, sx=.75, min_sx=12, sy=14, rim=(4, 5), wall=15, edge=9, bar=(13, 9, 8), hollow=True)
WEB = dict(nc=4, sx=6.0, min_sx=3, sy=3, rim=(1, 3), wall=4, edge=4, bar=(5, 3, 3), hollow=False)


def build(width_u, prof, homing=False, res=FINE):
    """Return a Mesh for one cap. Material 0 = plastic."""
    S = CapSurface(width_u, prof)
    M = Mesh()
    nc = res['nc']
    nsx = max(res['min_sx'], int(round((S.Wt - 4) / res['sx'])))
    nsy = res['sy']
    Bp, Bn = _ring(S.Wb, S.Db, C.CAP_BASE_R, 0.0, nsx, nsy, nc)
    Tp, Tn = _ring(S.Wt, S.Dt, C.CAP_TOP_R, S.yc, nsx, nsy, nc)
    n = len(Bp)
    e = C.CAP_EDGE * (1.7 if S.convex else 1.0)
    k = 0.34                                     # wall bow: upright skirt, leaning crown
    zT = S.z(Tp[:, 0], Tp[:, 1])
    z0 = 0.14

    def W(t):
        t = np.asarray(t, float).reshape(-1, 1)
        f = (1 - k) * t + k * t * t
        return np.concatenate([Bp + (Tp - Bp) * f, z0 + t * (zT - z0)[:, None]], 1)

    def dW(t):
        t = np.asarray(t, float).reshape(-1, 1)
        return np.concatenate([(Tp - Bp) * ((1 - k) + 2 * k * t), (zT - z0)[:, None]], 1)

    unit = lambda a: a / np.linalg.norm(a, axis=1, keepdims=True)
    one = np.ones(n)
    tA = 1 - e / np.linalg.norm(dW(one), axis=1)
    A, tanA = W(tA), unit(dW(tA))
    Cxy = Tp - e * Tn
    Cc = np.concatenate([Cxy, S.z(Cxy[:, 0], Cxy[:, 1])[:, None]], 1)
    gx, gy = S.grad(Cxy[:, 0], Cxy[:, 1])
    tanC = unit(np.concatenate([Tn, (gx * Tn[:, 0] + gy * Tn[:, 1])[:, None]], 1))
    phi = np.arccos(np.clip(np.sum(tanA * -tanC, 1), -1, 1))
    kap = (4 / 3) * np.tan(phi / 4) / np.tan(phi / 2)
    corner = 0.5 * (A + tanA * e + Cc + tanC * e)
    h1 = A + (corner - A) * kap[:, None]
    h2 = Cc + (corner - Cc) * kap[:, None]

    rings = []
    # skirt rim (inner edge -> outer edge), then wall, then softened crown edge
    rr, tw = 0.14, C.CAP_WALL
    Ip, In = _ring(S.Wb - 2 * tw, S.Db - 2 * tw, .55, 0.0, nsx, nsy, nc)
    for a in np.linspace(math.pi / 2, 0, res['rim'][0]):     # inner fillet
        rings.append(np.column_stack([Ip + (rr - rr * math.sin(a)) * In, np.full(n, rr - rr * math.cos(a))]))
    for a in np.linspace(0, math.pi / 2, res['rim'][1])[:-1]:
        rings.append(np.column_stack([Bp - (rr - rr * math.sin(a)) * Bn, np.full(n, rr - rr * math.cos(a))]))
    nr = len(rings)
    for t in np.linspace(0, 1, res['wall']):
        rings.append(W(tA * t))
    for q in np.linspace(0, 1, res['edge'])[1:]:
        rings.append((1 - q) ** 3 * A + 3 * (1 - q) ** 2 * q * h1 + 3 * (1 - q) * q * q * h2 + q ** 3 * Cc)
    R = np.stack(rings)
    # orientation reference: outward from the cap axis
    ref = np.empty_like(R)
    ref[..., :2] = Bn[None]; ref[..., 2] = 0.35
    ref[:nr, :, :2] *= 0.0; ref[:nr, :, 2] = -1.0
    M.add(R[nr - 1:], ref[nr - 1:], _grid_quads(len(R) - nr + 1, n, True))
    M.add(R[:nr], ref[:nr], _grid_quads(nr, n, True))

    # crown
    gM, gN = nsx + nc, nsy + nc
    G = _coons(Cxy, gM, gN)
    Z = S.z(G[..., 0], G[..., 1])
    V = np.concatenate([G, Z[..., None]], -1)
    M.add(V, np.tile([0, 0, 1.0], (V.shape[0] * V.shape[1], 1)), _grid_quads(gM + 1, gN + 1, False))

    if not res['hollow']:
        if homing:
            _homing_bar(M, S, res['bar'])
        return M, S
    # hollow underside: even walls, and a roof that clears the switch at full travel
    tc = .35 * S.t
    need = C.SWITCH_TOP - (C.CAP_SEAT - C.TRAVEL) + .10 + tc * 4.15
    zc0 = S.H - S.dep - min(2.0 if S.convex else C.CAP_ROOF, S.H - S.dep - need)
    ceil = lambda xy: zc0 - tc * (xy[:, 1] - S.yc)

    def outer(zt, base, top):
        """Outer wall position at roof height for the lowest rim point of a side."""
        T = min(1.0, (zc0 - z0) / (zt - z0))
        return base + (top - base) * ((1 - k) * T + k * T * T)
    hw = outer(float(S.z(S.Wt / 2, S.yc + S.Dt / 2)), S.Wb / 2, S.Wt / 2) - 1.2
    yf = outer(float(S.z(0, S.yc - S.Dt / 2)), -S.Db / 2, S.yc - S.Dt / 2) + 1.2
    yb = outer(float(S.z(0, S.yc + S.Dt / 2)), S.Db / 2, S.yc + S.Dt / 2) - 1.2
    Jp, Jn = _ring(2 * hw, yb - yf, .95, (yf + yb) / 2, nsx, nsy, nc)
    zj = ceil(Jp)
    rings = []
    for t in np.linspace(0, 1, 7):
        rings.append(np.column_stack([Ip + (Jp - Ip) * t, rr + t * (zj - .7 - rr)]))
    Q0 = Jp - .7 * Jn
    for a in np.linspace(0, math.pi / 2, 5)[1:]:
        rings.append(np.column_stack([Jp + (Q0 - Jp) * (1 - math.cos(a)), (zj - .7) + (ceil(Q0) - zj + .7) * math.sin(a)]))
    R = np.stack(rings)
    ref = np.empty_like(R); ref[..., :2] = -Bn[None]; ref[..., 2] = -.35
    M.add(R, ref, _grid_quads(len(R), n, True))
    G = _coons(Q0, gM, gN)
    V = np.concatenate([G, (zc0 - tc * (G[..., 1] - S.yc))[..., None]], -1)
    M.add(V, np.tile([0, 0, -1.0], (V.shape[0] * V.shape[1], 1)), _grid_quads(gM + 1, gN + 1, False))

    # mounting posts with MX cross sockets
    posts = [0.0]
    st = C.stab_offset(width_u)
    if st:
        posts += [-st, st]
    zc = float(ceil(np.array([[0.0, 0.0]]))[0]) + 0.35
    for px in posts:
        _post(M, px, zc)
    # stiffening ribs under the roof, outside the switch envelope
    x0, x1 = 6.9, S.Wt / 2 - 1.6
    if x1 - x0 > 1:
        zrib = min(float(ceil(np.array([[0.0, y]]))[0]) for y in (-3.4, 3.4)) + .2
        for y in (-3.4, 3.4):
            for sx in (-1, 1):
                M.prism(_bar(x1 - x0, 0.9), zrib + .6, zrib - .75, bot=('f', .15), frame=at(sx * (x0 + x1) / 2, y, 0), caps=(False, True))
    if homing:
        _homing_bar(M, S, res['bar'])
    return M, S


def _bar(w, d):
    from geometry.meshlib import rrect
    return rrect(w, d, 0.2, 2)


CROSS = [(-2.05, -.60), (-.675, -.60), (-.675, -2.05), (.675, -2.05), (.675, -.60), (2.05, -.60),
         (2.05, .60), (.675, .60), (.675, 2.05), (-.675, 2.05), (-.675, .60), (-2.05, .60)]


def _post(M, px, ztop):
    zb = C.CAP_STEM_INSET
    slot = rounded_poly(CROSS, 0.12, 2)
    body = circle(2.75, 40)
    f = at(px, 0, 0)
    zs = C.STEM_TOP - C.CAP_SEAT + 0.12
    outer = wall(ztop, zb, None, ('f', .18), 1, 3)
    M.loft(body, outer, f)
    inner = wall(zs, zb, None, ('c', .10, .03), -1, 2)
    M.loft(slot, inner, f)
    M.fill(body.at(runs_end(outer)), [slot.at(runs_end(inner))], f, zb, -1)
    M.fill(slot.at(0), (), f, zs, -1)


def _homing_bar(M, S, res):
    """Low moulded ridge near the front of the home-row index keys."""
    ne, ns, nr = res
    L, w, h, y0 = 4.2, 0.62, 0.34, S.yc - 4.75
    a = np.concatenate([np.linspace(-90, 90, ne), np.linspace(90, 270, ne)])
    c = np.array([[(L - w) / 2 if i < ne else -(L - w) / 2, 0] for i in range(2 * ne)])
    # subdivide the straights so the ridge follows the dish
    D = np.column_stack([np.cos(np.radians(a)), np.sin(np.radians(a))])
    P0, N0 = [], []
    for i in range(2 * ne):
        P0.append(c[i]); N0.append(D[i])
        if i in (ne - 1, 2 * ne - 1):
            j = (i + 1) % (2 * ne)
            for q in np.linspace(0, 1, ns)[1:-1]:
                P0.append(c[i] + (c[j] - c[i]) * q); N0.append(D[i])
    P0, N0 = np.array(P0), np.array(N0)
    rings, ref = [], []
    for rho, z in [(1.10, -.06), (1.04, 0.012)] + [(math.cos(b), h * math.sin(b) ** .9) for b in np.linspace(.12, math.pi / 2, nr)]:
        xy = P0 + N0 * (w / 2 * rho) + (0, y0)
        rings.append(np.column_stack([xy, S.z(xy[:, 0], xy[:, 1]) + z]))
        ref.append(np.column_stack([N0 * .5, np.ones(len(N0))]))
    M.add(np.stack(rings), np.stack(ref), _grid_quads(len(rings), len(P0), True))
