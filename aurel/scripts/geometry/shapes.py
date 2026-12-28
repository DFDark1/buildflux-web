"""Curves and surface functions in plain numpy. No Blender needed."""
import numpy as np
import config as C


def smooth(a, b, x):
    """C2 smootherstep from 0 at a to 1 at b."""
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * t * (t * (6 * t - 15) + 10)


def lerp(a, b, t):
    return a + (b - a) * t


# --- cup outline -------------------------------------------------------------
def oval(t, a=C.CUP_A, b=C.CUP_B, c=C.CUP_C):
    return np.stack([a * ((1 + c) * np.cos(t) - c * np.cos(3 * t)),
                     b * ((1 + c) * np.sin(t) + c * np.sin(3 * t))], -1)


def oval_d(t, a=C.CUP_A, b=C.CUP_B, c=C.CUP_C):
    return np.stack([a * (-(1 + c) * np.sin(t) + 3 * c * np.sin(3 * t)),
                     b * ((1 + c) * np.cos(t) + 3 * c * np.cos(3 * t))], -1)


def oval_dd(t, a=C.CUP_A, b=C.CUP_B, c=C.CUP_C):
    return np.stack([a * (-(1 + c) * np.cos(t) + 9 * c * np.cos(3 * t)),
                     b * (-(1 + c) * np.sin(t) - 9 * c * np.sin(3 * t))], -1)


def oval_n(t, **k):
    d = oval_d(t, **k)
    n = np.stack([d[..., 1], -d[..., 0]], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


_T = np.linspace(0, 2 * np.pi, 20001)
_S = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(oval(_T), axis=0), axis=1))])
OVAL_LEN = float(_S[-1])


def t_of_s(s):
    """Outline parameter at arc length s, measured from the rear, counter-clockwise."""
    s = np.asarray(s, float)
    k = np.floor(s / OVAL_LEN)
    return np.interp(s - k * OVAL_LEN, _S, _T) + 2 * np.pi * k


def s_of_t(t):
    t = np.asarray(t, float)
    k = np.floor(t / (2 * np.pi))
    return np.interp(t - 2 * np.pi * k, _T, _S) + OVAL_LEN * k


def t_even(n):
    return t_of_s(np.arange(n) / n * OVAL_LEN)


def t_at_z(z, rear=True):
    """Outline parameter on the rear (or front) side at height z."""
    t = np.linspace(-np.pi / 2, np.pi / 2, 20001)
    v = float(np.interp(z, oval(t)[:, 1], t))
    return v if rear else np.pi - v


def oval_coords(y, z, it=12):
    """Signed distance to the outline (negative inside) and the outline parameter.
    Valid outside the innermost ~18 mm, which is all this product needs."""
    y, z = np.asarray(y, float), np.asarray(z, float)
    t = np.arctan2(z / C.CUP_B, y / C.CUP_A)
    for _ in range(it):
        p, d, dd = oval(t), oval_d(t), oval_dd(t)
        ey, ez = y - p[..., 0], z - p[..., 1]
        f = ey * d[..., 0] + ez * d[..., 1]
        g = (d ** 2).sum(-1) - ey * dd[..., 0] - ez * dd[..., 1]
        t = t + np.clip(f / np.where(np.abs(g) < 1e-6, 1e-6, g), -.3, .3)
    p, n = oval(t), oval_n(t)
    return (y - p[..., 0]) * n[..., 0] + (z - p[..., 1]) * n[..., 1], t


# --- polylines and splines ---------------------------------------------------
def bspline(ctrl, n=200, deg=3):
    """Clamped B-spline through control points, n samples, uniform in parameter."""
    P = np.asarray(ctrl, float)
    m = len(P)
    knots = np.concatenate([np.zeros(deg), np.linspace(0, 1, m - deg + 1), np.ones(deg)])
    u = np.linspace(0, 1, n)
    u[-1] = 1 - 1e-12
    B = ((u[:, None] >= knots[None, :-1]) & (u[:, None] < knots[None, 1:])).astype(float)
    for d in range(1, deg + 1):
        a = knots[d:-1] - knots[:-d - 1]
        b = knots[d + 1:] - knots[1:-d]
        L = np.where(a > 0, (u[:, None] - knots[None, :-d - 1]) / np.where(a > 0, a, 1), 0)
        R = np.where(b > 0, (knots[None, d + 1:] - u[:, None]) / np.where(b > 0, b, 1), 0)
        B = L * B[:, :-1] + R * B[:, 1:]
    out = B @ P
    out[-1] = P[-1]
    return out


def arclen(P):
    return np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])


def resample(P, n, dens=None):
    """n points along polyline P; dens(x) in 0..1 raises local density."""
    P = np.asarray(P, float)
    s = arclen(P)
    if dens is not None:
        w = dens(s / s[-1])
        s = np.concatenate([[0], np.cumsum(np.diff(s) * .5 * (w[1:] + w[:-1]))])
    q = np.linspace(0, s[-1], n)
    return np.stack([np.interp(q, s, P[:, k]) for k in range(P.shape[1])], 1)


def corner(V, A, B, r, n=10):
    """Curvature-continuous corner at V between directions to A and B.
    r is the distance from V to where the blend starts."""
    V, A, B = (np.asarray(p, float) for p in (V, A, B))
    da, db = (A - V) / np.linalg.norm(A - V), (B - V) / np.linalg.norm(B - V)
    Q = [V + da * r, V + da * r * .62, V + da * r * .24, V + db * r * .24, V + db * r * .62, V + db * r]
    t = np.linspace(0, 1, n)[:, None]
    from math import comb
    return sum(comb(5, k) * t ** k * (1 - t) ** (5 - k) * Q[k] for k in range(6))


def rounded(pts, radii, n=10, closed=False):
    """Polyline with every vertex replaced by a curvature-continuous corner."""
    pts = [np.asarray(p, float) for p in pts]
    out = []
    m = len(pts)
    for i, (p, r) in enumerate(zip(pts, radii)):
        if (i in (0, m - 1) and not closed) or r <= 0:
            out.append(p[None])
        else:
            out.append(corner(p, pts[i - 1], pts[(i + 1) % m], r, n))
    return np.concatenate(out)


# --- faceplate surface -------------------------------------------------------
FACE_RHO = C.RIM_RHO - C.FACE_GAP           # outer wall of the faceplate
_e = oval(np.array([0.0, np.pi / 2])) + oval_n(np.array([0.0, np.pi / 2])) * FACE_RHO
FACE_A, FACE_B = float(_e[0, 0]), float(_e[1, 1])
_d = oval(np.array([np.pi / 4])) + oval_n(np.array([np.pi / 4])) * FACE_RHO
_Y2, _Z2 = (_d[0, 0] / FACE_A) ** 2, (_d[0, 1] / FACE_B) ** 2
FACE_K = float((_Y2 + _Z2 - 1) / (_Y2 * _Z2))


def face_w(y, z):
    """Height of the faceplate top. A smooth quartic that is level along the plate edge."""
    Y, Z = (np.asarray(y) / FACE_A) ** 2, (np.asarray(z) / FACE_B) ** 2
    return C.RIM_W + C.FACE_DOME * (1 - Y - Z + FACE_K * Y * Z)


def face_n(y, z):
    y, z = np.asarray(y, float), np.asarray(z, float)
    Y, Z = (y / FACE_A) ** 2, (z / FACE_B) ** 2
    gy = C.FACE_DOME * (2 * y / FACE_A ** 2) * (-1 + FACE_K * Z)
    gz = C.FACE_DOME * (2 * z / FACE_B ** 2) * (-1 + FACE_K * Y)
    n = np.stack([np.ones_like(gy), -gy, -gz], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


# --- headband path -----------------------------------------------------------
class Path:
    """Centre line of the headband in the x-z plane, defined by its curvature.

    s = 0 at the crown, +s towards the wearer's left (+x), -s towards the right.
    Curvature: flat crown, tighter shoulder, then a constant arc on which the
    slider travels. Integrating curvature keeps every reflection continuous.
    """
    def __init__(self, x_end, z_end, top, end_angle, low=1 / C.SLIDER_R, straight=C.BOW_STRAIGHT, blend=C.BOW_BLEND):
        self.low, self.straight, self.blend = low, straight, blend
        goal = np.array([np.radians(end_angle), x_end, top - z_end])
        p = np.array([130.0, .018, .012])           # length, shoulder and crown curvature
        for _ in range(60):
            r = self._shoot(p) - goal
            if np.abs(r).max() < 1e-10:
                break
            J = np.zeros((3, 3))
            for k in range(3):
                q = p.copy(); h = abs(p[k]) * 1e-5; q[k] += h
                J[:, k] = (self._shoot(q) - goal - r) / h
            p = p - np.linalg.solve(J, r)
        self.p, self.top = p, top
        self.S = p[0]
        self._tab(p)

    def kappa(self, s, p):
        S, ks, kt = p
        k = lerp(kt, ks, smooth(0, .62 * S, s))
        return lerp(k, self.low, smooth(S - self.straight - self.blend, S - self.straight, s))

    def _int(self, p, k=None):
        s = np.linspace(0, p[0], 4001)
        k = self.kappa(s, p) if k is None else k
        ds = s[1]
        cum = lambda f: np.concatenate([[0], np.cumsum((f[1:] + f[:-1]) * .5 * ds)])
        a = cum(k)
        return s, a, cum(np.cos(a)), cum(np.sin(a)), k

    def _shoot(self, p):
        s, a, x, d, k = self._int(p)
        return np.array([a[-1], x[-1], d[-1]])

    def _tab(self, p, k=None):
        self.s, self.a, self.x, self.d, self.k = self._int(p, k)

    def flexed(self, dx, arm):
        """Same strap length, opened by a clamp load until the tilt axis has moved out by dx.
        arm: vector from the strap end to the tilt axis at rest. Bending follows the moment
        of a force acting at the ear, so the crown opens most and the ends stay stiff."""
        import copy
        o = copy.copy(self)
        depth = self.d[-1] + abs(arm[1])
        M = (depth - self.d) / depth * (1 - smooth(self.S - self.straight - 14, self.S - self.straight, self.s))
        x0 = self.x[-1] + arm[0]

        def reach(m):
            o._tab(self.p, self.k - m * M)
            t = self.a[-1] - o.a[-1]                          # the end turns outwards by t
            return o.x[-1] + arm[0] * np.cos(t) - arm[1] * np.sin(t) - x0
        lo, hi = 0.0, float(self.k.max()) * .9
        for _ in range(60):
            m = (lo + hi) / 2
            lo, hi = (m, hi) if reach(m) < dx else (lo, m)
        reach((lo + hi) / 2)
        o.turn = float(np.degrees(self.a[-1] - o.a[-1]))
        return o

    def at(self, s):
        """Position (x, z), tangent (x, z) for increasing s, outward normal (x, z)."""
        s = np.asarray(s, float)
        u, g = np.abs(s), np.where(s < 0, -1.0, 1.0)
        a = np.interp(u, self.s, self.a)
        x, d = np.interp(u, self.s, self.x), np.interp(u, self.s, self.d)
        over = np.maximum(u - self.S, 0)            # continue on the slider arc
        a2 = a + over * self.low
        x = x + np.where(over > 0, (np.sin(a2) - np.sin(a)) / self.low, 0)
        d = d + np.where(over > 0, (np.cos(a) - np.cos(a2)) / self.low, 0)
        P = np.stack([g * x, self.top - d], -1)
        T = np.stack([np.cos(a2), -g * np.sin(a2)], -1)
        N = np.stack([g * np.sin(a2), np.cos(a2)], -1)
        return P, T, N

    def curvature(self, s):
        return np.interp(np.abs(s), self.s, self.k)


# --- assembly chain (rest pose, left side) -----------------------------------
def chain(lean=None, extend=None, cup_x=None):
    """World positions of tilt axis, swivel seam and sleeve end for the left side."""
    lean = C.LEAN if lean is None else lean
    extend = (C.EXTEND_REST if extend is None else extend) + C.SLIDER_STOP
    cup_x = C.CUP_X if cup_x is None else cup_x
    b = np.radians(lean)
    up = np.array([np.sin(b), np.cos(b)])
    pivot = np.array([cup_x + C.YOKE_W, C.CUP_Z + C.PIVOT_Z])
    seam = pivot + up * C.BARREL_TOP
    root = seam + up * (C.SWIVEL_GAP + C.COLLAR_H)       # slider leaves the collar here
    # from the collar upwards the slider follows the arc, curving towards the crown
    k = 1 / C.SLIDER_R
    a1 = b - extend * k                                  # lean at the sleeve end
    end = root + np.array([(np.cos(a1) - np.cos(b)) / k, (np.sin(b) - np.sin(a1)) / k])
    return dict(pivot=pivot, seam=seam, root=root, sleeve=end, lean=np.radians(lean), sleeve_lean=a1)


def rest_path():
    c = chain()
    return Path(c['sleeve'][0], c['sleeve'][1], C.TOP_Z - C.BOW_T_TOP / 2,
                90 + np.degrees(c['sleeve_lean']))
