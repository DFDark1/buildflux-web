"""Yoke, tilt pivots, swivel and slider. YOKE frame: (w', y, z), origin on the tilt axis,
w' = w - YOKE_W, so the arch lies in the plane w' = 0 and the swivel axis is the z axis."""
import numpy as np
import config as C
from . import shapes as S
from . import sdf as D
from .meshlib import Part, unit, to_world

A = C.YOKE_AY + C.YOKE_T / 2            # centre line of the arch: half ellipse
B = C.YOKE_AZ + C.YOKE_T_TOP / 2
PIN_R = C.BARREL_R - .75         # swivel pin, bronze
SEAT = C.BARREL_TOP - .85        # the forged barrel ends here, a turned ring finishes it
HINGE = A + C.YOKE_T / 2 + .36   # outer face of the hinge, also finished by a turned ring


def _ellipse(y, z, it=8):
    """Signed distance to the arch centre line (positive outside) and its angle."""
    t = np.arctan2(z / B, y / A)
    for _ in range(it):
        c, s = np.cos(t), np.sin(t)
        ey, ez = y - A * c, z - B * s
        f = -ey * A * s + ez * B * c
        g = (A * s) ** 2 + (B * c) ** 2 + ey * A * c + ez * B * s
        t = t + np.clip(f / np.where(np.abs(g) < 1e-3, 1e-3, g), -.3, .3)
    c, s = np.cos(t), np.sin(t)
    n = np.hypot(B * c, A * s)
    return ((y - A * c) * B * c + (z - B * s) * A * s) / n, t


_cache = {}


def _coords(y, z):
    """Arch coordinates from a fine lookup table (the arch is planar, so 2-D is enough)."""
    if 'd' not in _cache:
        h = .1
        gy, gz = np.arange(-50, 50 + h, h), np.arange(-8, 50 + h, h)
        Y, Z = np.meshgrid(gy, gz, indexing='ij')
        d, t = _ellipse(Y, np.maximum(Z, 0) + 1e-9)
        # below the axis the arch runs straight down
        d = np.where(Z < 0, np.abs(Y) - A, d)
        t = np.where(Z < 0, np.where(Y > 0, 0, np.pi), t)
        _cache.update(d=d, t=t, h=h, y0=gy[0], z0=gz[0])
    q = _cache
    u, v = (y - q['y0']) / q['h'], (z - q['z0']) / q['h']
    i = np.clip(u.astype(int), 0, q['d'].shape[0] - 2); j = np.clip(v.astype(int), 0, q['d'].shape[1] - 2)
    a, b = u - i, v - j
    f = lambda T: (T[i, j] * (1 - a) * (1 - b) + T[i + 1, j] * a * (1 - b) + T[i, j + 1] * (1 - a) * b + T[i + 1, j + 1] * a * b)
    return f(q['d']), f(q['t'])


def _arch(w, y, z):
    d, t = _coords(y, z)
    top = np.sin(np.clip(t, 0, np.pi)) ** 1.5
    ht = S.lerp(C.YOKE_T, C.YOKE_T_TOP, top) / 2
    hw = S.lerp(C.YOKE_HW, C.YOKE_HW_TOP, top)
    d = d + .14 * (w / hw) ** 2                                   # slight transverse crown
    q = np.maximum(d - ht, np.abs(w) - hw)
    bev = ((d - ht) + (np.abs(w) - hw) + .66) * np.sqrt(.5)       # crisp 45 degree bevel, outer edges
    return np.where(d > 0, D.smax(q, bev, .09), D.rbox2(d, w, ht, hw, .7)), np.where(d > 0, bev - q, -1.0)


def _eye(w, y, z, s):
    """Forged hinge eye. It ends under the turned ring, so its front edge is never seen."""
    a, b = np.hypot(z, w) - C.EYE_R, np.maximum(s * y - (HINGE - 1.2), A - C.YOKE_T / 2 - s * y)
    q = np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0)   # round outside: blends without a crease
    return D.smax(q, (a + A - C.YOKE_T / 2 - s * y + .34) * np.sqrt(.5), .07)


def _barrel(w, y, z):
    return np.maximum(np.hypot(y, w) - C.BARREL_R, np.maximum(z - SEAT, B - z))


def yoke_field(w, y, z, parts=False):
    fa, ea = _arch(w, y, z)
    f = np.maximum(fa, -z - 1.0)
    for s in (-1, 1):
        f = D.smin(f, _eye(w, y, z, s), 1.8)
    fb = _barrel(w, y, z)
    d = _coords(y, z)[0]
    k = S.smooth(-1.7, 1.5, d)                                      # flare on the outside only
    f = np.minimum(f, fb) * (1 - k) + D.smin(f, fb, 8.0) * k
    f = D.smax(f, np.abs(w) - C.BARREL_R - .02, .5)
    f = np.maximum(f, z - SEAT)
    f = np.maximum(f, -np.maximum(np.hypot(y, w) - PIN_R - .10, C.BARREL_TOP - 2.2 - z))   # bore for the swivel pin
    r = np.hypot(z, w)
    for s in (-1, 1):                                             # through bore and seat for the pivot caps
        f = np.maximum(f, -np.maximum(r - 1.85, 20 - s * y))
        f = np.maximum(f, -np.maximum(r - 2.55, (HINGE - .55) - s * y))
    if not parts:
        return f
    # > 0 where a polished bevel is the active surface; fades where forms melt together
    return f, ea - 5 * np.maximum(fa, 0)


def yoke(side, h=.13):
    V, Q, N = D.polygonize(yoke_field, (-5.0, -A - 3.2, -5.4), (5.0, A + 3.2, C.BARREL_TOP + .6), h, relax=3)
    edge = yoke_field(*V.T, parts=True)[1]
    p = Part()
    p.add(V, Q, N, attrs={'edge': np.clip(edge, -.3, .3)})
    # turned swivel ring
    R, t = C.BARREL_R - .03, C.BARREL_TOP
    for pr in ([(R - .5, SEAT), (R, SEAT)], [(R, SEAT), (R, t - .26)], [(R, t - .26), (R - .26, t)], [(R - .26, t), (PIN_R + .10, t)], [(PIN_R + .10, t), (PIN_R + .10, SEAT - .6)]):
        n0 = p.nl
        _lathe(p, pr, 160)
        p.A['edge'].append((n0, np.full(p.nl - n0, .3)))
    # turned hinge rings: side, polished bevel, flat face up to the retaining ring of the pivot
    R, t = C.EYE_R + .03, HINGE
    for s in (-1, 1):
        for pr, e in (([(R, t - 1.3), (R, t - .36)], -.3), ([(R, t - .36), (R - .36, t)], .3), ([(R - .36, t), (2.60, t)], -.3)):
            n0 = p.nl
            _lathe(p, pr, 192, 'y', flip=s < 0)
            p.A['edge'].append((n0, np.full(p.nl - n0, e)))
    p.transform(to_world(side), flip=side < 0)
    return p


def _lathe(part, prof, n=96, axis='z', c=(0, 0, 0), mat=0, flip=False):
    """Revolve (r, h) profile segments around an axis through c. flip: mirrored at the plane y = 0."""
    a = np.arange(n) / n * 2 * np.pi
    prof = np.asarray(prof, float)
    r, h = prof[:, 0], prof[:, 1]
    d = unit(np.gradient(prof, S.arclen(prof), axis=0)) if len(prof) > 1 else None
    ca, sa = np.cos(a)[:, None], np.sin(a)[:, None]
    one = np.ones((n, 1))
    if axis == 'z':      # (w, y) plane, ccw about z
        P = np.stack([c[0] + ca * r, c[1] + sa * r, c[2] + one * h], -1)
        N = np.stack([ca * d[:, 1], sa * d[:, 1], -one * d[:, 0]], -1)
    elif axis == 'y':    # (z, w) plane, ccw about y
        P = np.stack([c[0] + sa * r, c[1] + one * h, c[2] + ca * r], -1)
        N = np.stack([sa * d[:, 1], -one * d[:, 0], ca * d[:, 1]], -1)
    else:                # axis w: (y, z) plane
        P = np.stack([c[0] + one * h, c[1] + ca * r, c[2] + sa * r], -1)
        N = np.stack([-one * d[:, 0], ca * d[:, 1], sa * d[:, 1]], -1)
    if flip:
        P, N = P * (1, -1, 1), N * (1, -1, 1)
    part.grid(P, cu=True, N=-N if flip else N, flip=flip, mat=mat)


lathe = _lathe


def pivots(side):
    """Bronze bushings between cup and yoke, domed caps and their polished retaining rings.
    materials: 0 bushing, 1 cap, 2 ring."""
    p = Part()
    face = HINGE
    for s in (-1, 1):
        f = Part()
        L = lambda pr, m: _lathe(f, pr, 128, 'y', mat=m)
        L([(1.75, 37.0), (1.75, face - .35)], 0)
        # ring covers the seat edge
        L([(2.98, face - .10), (2.98, face + .03)], 2)
        L([(2.98, face + .03), (2.90, face + .09)], 2)
        L([(2.90, face + .09), (2.44, face + .09)], 2)
        L([(2.44, face + .09), (2.36, face + .01)], 2)
        L([(2.36, face + .01), (2.36, face - .20)], 2)
        # shallow dome set just below the ring
        r = np.linspace(2.36, 0, 14)
        L(np.stack([r, face - .13 + .27 * (1 - (r / 2.36) ** 2)], 1), 1)
        if s < 0:
            f.transform(lambda P: P * np.array([1, -1, 1]), flip=True)
        off = p.nv
        for F, N, U, M in zip(f.F, f.N, f.UV, f.M):
            p.F.append(F + off); p.N.append(N); p.UV.append(U); p.M.append(M); p.nl += F.size
        p.V += f.V; p.nv += f.nv
    p.transform(to_world(side), flip=side < 0)
    return p


def slider_frame(u):
    """Slider centre line above the swivel: arc of radius SLIDER_R that starts vertical and
    curves towards the crown (-w). u = length. Returns (w, z) and tangent."""
    k = 1 / C.SLIDER_R
    a = u * k
    return np.stack([-(1 - np.cos(a)) / k, np.sin(a) / k], -1), np.stack([-np.sin(a), np.cos(a)], -1)


def slider(side, length=33.0):
    """Collar and slider blade. Origin on the tilt axis like the yoke, at the swivel seam height.
    materials: 0 satin collar, 1 polished edge, 2 blade, 3 accent washer."""
    p = Part()
    z0 = C.BARREL_TOP + C.SWIVEL_GAP
    _lathe(p, [(PIN_R, C.BARREL_TOP - 1.0), (PIN_R, z0 + .4)], 96, mat=3)
    _lathe(p, [(0, C.BARREL_TOP - 1.0), (PIN_R, C.BARREL_TOP - 1.0)], 96, mat=3)
    _lathe(p, [(0, z0), (C.BARREL_R - .28, z0)][::-1], 96, mat=0)
    _lathe(p, [(C.BARREL_R - .28, z0), (C.BARREL_R, z0 + .28)], 96, mat=1)
    H, R = C.COLLAR_H, C.BARREL_R
    n = 96
    a = np.arange(n) / n * 2 * np.pi
    c, s = np.cos(a), np.sin(a)
    _lathe(p, [(R, z0 + .28), (R, z0 + H - .42)], 96, mat=0)
    _lathe(p, [(R, z0 + H - .42), (R - .42, z0 + H)], 96, mat=1)
    _lathe(p, [(R - .42, z0 + H), (1.2, z0 + H)], 96, mat=0)
    # blade on the slider arc
    u = np.linspace(0, length, 60)
    g, T = slider_frame(u)
    # full section where it can ever be seen, then a thin spring tongue inside the bow
    tp = S.lerp(1.0, .34, S.smooth(C.EXTEND_MAX - 1, C.EXTEND_MAX + 4, u))
    X = (C.SLIDER_HX * np.sign(c) * np.abs(c) ** (2 / 3.2))[:, None] * tp
    Y = (C.SLIDER_HY * np.sign(s) * np.abs(s) ** (2 / 3.2))[:, None] * S.lerp(1.0, .72, S.smooth(C.EXTEND_MAX - 1, C.EXTEND_MAX + 4, u))
    zr = z0 + H
    nw, nz = T[:, 1], -T[:, 0]
    P = np.stack([g[None, :, 0] + X * nw[None], Y, zr + g[None, :, 1] + X * nz[None]], -1)
    uv = (np.append(a, 2 * np.pi), u * .1)
    p.grid(P, cu=True, mat=2, uv=uv)
    p.transform(to_world(side), flip=side < 0)
    return p
