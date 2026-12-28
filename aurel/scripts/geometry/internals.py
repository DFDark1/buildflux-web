"""Acoustic and electronic assembly behind the cushion. CUP frame (w, y, z), millimetres.

Order along +w: backing plate, mounting ring, cloth frame, baffle, diaphragm, coil,
basket, magnet, damping, rear chamber, main board / battery, support frame, shell.
"""
import numpy as np
import config as C
from . import shapes as S
from . import sdf as D
from .earcup import ring
from .glyphs import layout
from .meshlib import Part, grid_normals, obj, to_world, unit
from .yoke import lathe

NUI = 288
DRV = (0.0, 2.0)                # driver centre (y, z)


def _closed(p, prof, mat=0, nu=NUI, sharp=None):
    """Closed (rho, w) profile given as a list of smooth segments, counter-clockwise."""
    for seg in prof:
        m = mat
        if isinstance(seg, tuple) and isinstance(seg[1], int):
            seg, m = seg
        ring(p, seg, m, nu)


def _spots(r_off, degs):
    t = np.radians(np.asarray(degs, float))
    return S.oval(t) + S.oval_n(t) * r_off


MAG = (28, 90, 152, 208, 270, 332)
LOC = (0, 180)
FIX = S.oval(np.radians((42, 138, 222, 318))) * .700            # board, frame and chamber share these screws

_grid = {}


def _rho(y, z):
    """Distance to the cup outline, negative inside, from a fine lookup table."""
    if not _grid:
        g = np.arange(-60, 60.2, .2)
        Y, Z = np.meshgrid(g, g, indexing='ij')
        d, _ = S.oval_coords(Y, Z)
        _grid['d'] = np.where(np.hypot(Y / C.CUP_A, Z / C.CUP_B) < .45, -24.0, d)
    u, v = (np.asarray(y) + 60) / .2, (np.asarray(z) + 60) / .2
    i, j = np.clip(u.astype(int), 0, 599), np.clip(v.astype(int), 0, 599)
    a, b, d = u - i, v - j, _grid['d']
    return d[i, j] * (1 - a) * (1 - b) + d[i + 1, j] * a * (1 - b) + d[i, j + 1] * (1 - a) * b + d[i + 1, j + 1] * a * b


def backing(side):
    """Cushion backing plate with captive magnets and two locating pins.
    materials: 0 polymer, 1 magnet, 2 pin."""
    p = Part()
    a, b = -1.70, -1.04                                            # before CUSHION_SHIFT
    _closed(p, [[(-3.5, b), (-17.3, b)], [(-17.3, b), (-17.3, a)], [(-17.3, a), (-3.5, a)], [(-3.5, a), (-3.5, b)]])
    p2 = Part()
    for c in _spots(-9.8, MAG):
        lathe(p, [(2.75, b), (2.75, b + .12)], 48, 'w', (0, *c), 0)
        lathe(p, [(2.75, b + .12), (2.55, b + .22)], 48, 'w', (0, *c), 1)
        lathe(p, [(2.55, b + .22), (0, b + .22)], 48, 'w', (0, *c), 1)
    for c in _spots(-9.8, LOC):
        lathe(p, [(1.05, b), (1.05, b + 1.35)], 32, 'w', (0, *c), 2)
        lathe(p, [(1.05, b + 1.35), (.8, b + 1.6)], 32, 'w', (0, *c), 2)
        lathe(p, [(.8, b + 1.6), (0, b + 1.6)], 32, 'w', (0, *c), 2)
    p.transform(to_world(side), flip=side < 0)
    return p


def foam(side):
    """Memory-foam core of the cushion (seen when the cover is hidden or cut)."""
    from .cushion import base, outward
    B, d, t = base(208, 72)
    P = B - outward(B) * .85
    p = Part()
    G = grid_normals(P, cu=True, cv=True)
    flip = bool(((P - P.mean(1, keepdims=True)) * G).sum() < 0)
    p.grid(P, cu=True, cv=True, flip=flip)
    p.transform(to_world(side), flip=side < 0)
    return p


def mount_ring(side):
    """Chassis ring clipped into the shell, with pockets for the cushion magnets, steel seats
    at their bottom and two locating holes. materials: 0 polymer, 1 steel seat."""
    t, u = -.35, 1.15
    mag, loc = _spots(-9.8, MAG), _spots(-9.8, LOC)

    def f(w, y, z):
        r = _rho(y, z)
        plate = D.extrude(np.maximum(r + 2.5, -17.6 - r), w - (t + u) / 2, (u - t) / 2, .28)
        g = np.maximum(plate, np.where(w > .66, r + 3.35, -9.0))                # shoulder that sits on the shell
        skirt = D.extrude(np.abs(r + 4.05) - .70, w - 1.9, 1.3, .22)
        g = D.smin(g, skirt, .5)
        g = D.smin(g, D.extrude(np.abs(r + 16.7) - .55, w - .85, .46, .2), .3)   # stiffening bead
        for c in mag:
            g = np.maximum(g, -np.maximum(np.hypot(y - c[0], z - c[1]) - 2.95, w - .22))
        for c in loc:
            g = np.maximum(g, 1.28 - np.hypot(y - c[0], z - c[1]))
        return g
    A, B = C.CUP_A - 1.5, C.CUP_B - 1.5
    V, Q, N = D.polygonize(f, (t - .4, -A, -B), (3.6, A, B), .2, relax=1, block=10)
    p = Part()
    p.add(V, Q, N, mat=0)
    for c in mag:                                                          # seats face the ear (-w)
        lathe(p, [(0, .06), (2.70, .06)], 64, 'w', (0, *c), 1)
        lathe(p, [(2.70, .06), (2.70, .16)], 64, 'w', (0, *c), 1)
    p.transform(to_world(side), flip=side < 0)
    return p


def cloth_frame(side):
    """Thin moulded frame that tensions the acoustic cloth."""
    p = Part()
    prof = [[(-17.85, -.42), (-18.0, -3.1)], [(-18.0, -3.1), (-18.7, -3.92)], [(-18.7, -3.92), (-19.5, -3.92)],
            [(-19.5, -3.92), (-19.3, -3.2)], [(-19.3, -3.2), (-19.0, -.42)], [(-19.0, -.42), (-17.85, -.42)]]
    _closed(p, prof)
    p.transform(to_world(side), flip=side < 0)
    return p


def baffle(side):
    """Front baffle. Perforated champagne grille in front of the driver, tuned vents around it.
    materials: 0 polymer, 1 grille."""
    w0, w1 = 1.35, 2.75
    cy, cz = DRV
    w0, w1 = 1.50, 2.90
    A, B = C.CUP_A - 5.2, C.CUP_B - 5.2
    vents = [(np.radians(a), 25.6) for a in range(0, 360, 12)]

    def plate(w, y, z):
        rho = _rho(y, z) + 5.2
        r = np.hypot(y - cy, z - cz)
        a = np.arctan2(z - cz, y - cy)
        f = D.extrude(np.maximum(rho, 21.2 - r), w - (w0 + w1) / 2, (w1 - w0) / 2, .25)
        rim = D.extrude(np.abs(r - 22.0) - .9, w - (w0 + w1) / 2, (w1 - w0) / 2 + .45, .3)
        f = D.smin(f, rim, .5)
        k = np.pi / 14
        q = (a + k / 2) % k - k / 2
        slot = np.hypot(np.maximum(np.abs(r - 26.6) - 1.5, 0), r * q) - .62
        f = np.maximum(f, -slot)
        lip = D.extrude(np.abs(rho + .8) - .8, w - 2.45, .92, .2)
        f = D.smin(f, lip, .4)
        for ang in (45, 135, 225, 315):
            c = S.oval(np.array([np.radians(ang)]))[0] * .80
            f = np.maximum(f, 1.15 - np.hypot(y - c[0], z - c[1]))
        return f
    V, Q, N = D.polygonize(plate, (w0 - 1, -A - 1, -B - 1), (w1 + 1, A + 1, B + 1), .27, relax=1, block=10)
    p = Part()
    p.add(V, Q, N, mat=0)
    # grille: hexagonal perforation, countersunk by a hair
    pt = 1.62

    def grille(w, y, z):
        y, z = y - cy, z - cz
        r = np.hypot(y, z)
        h = pt * np.sqrt(3) / 2
        zz = z / h
        d = None
        for o in (0, 1):
            j = 2 * np.round((zz - o) / 2) + o
            i = np.round(y / pt - .5 * o)
            e = np.hypot(y - (i + .5 * o) * pt, z - j * h)
            rc = np.hypot((i + .5 * o) * pt, j * h)
            e = np.where(rc < 19.4, e, 9.0)
            d = e if d is None else np.minimum(d, e)
        dome = 2.5 * (1 - (r / 21) ** 2)
        x = w - (w0 + .55) + dome
        f = np.maximum(r - 21.25, np.abs(x) - .28)
        return np.maximum(f, .52 - d)
    V, Q, N = D.polygonize(grille, (w0 - 2.6, cy - 21.6, cz - 21.6), (w0 + 1.2, cy + 21.6, cz + 21.6), .15, relax=1, block=10)
    p.add(V, Q, N, mat=1)
    p.transform(to_world(side), flip=side < 0)
    return p


def _drv(side, p):
    """Place driver parts, modelled about the w axis, at the driver centre."""
    p.V = [v + np.array([0, DRV[0], DRV[1]]) for v in p.V]
    p.transform(to_world(side), flip=side < 0)
    return p


W_D = 3.3                       # glue plane of the diaphragm


def diaphragm(side):
    """Moulded film: domed centre, ribbed annulus, half-roll surround. materials: 0 film, 1 surround."""
    p = Part()
    n = 900
    a = np.arange(n) / n * 2 * np.pi
    r = np.concatenate([np.linspace(0, 6.7, 34), np.linspace(6.75, 7.45, 12), np.linspace(7.5, 15.4, 60), np.linspace(15.45, 18.3, 34), np.linspace(18.35, 19.4, 5)])

    def h(R, A):
        dome = -2.15 * (1 - (R / 7.2) ** 2) - .25
        crease = .32 * np.exp(-((R - 7.1) / .22) ** 2)
        x = np.clip((R - 7.2) / 8.3, 0, 1)
        cone = -.25 - 1.55 * np.sin(np.pi * x) ** .9 * (1 - .25 * x)
        ribs = .085 * S.smooth(.10, .28, x) * (1 - S.smooth(.74, .94, x)) * np.sin(44 * A + 9.5 * x) ** 3
        y = np.clip((R - 15.45) / 2.85, 0, 1)
        roll = -1.02 * np.sqrt(np.maximum(1 - (2 * y - 1) ** 2, 0)) + .05 * np.sin(np.pi * y) ** 2 * np.sin(72 * A + 5.5 * y)
        z = np.where(R < 7.2, dome + crease, cone + ribs + crease)
        return np.where(R > 15.45, np.where(R < 18.3, roll, 0), z * (1 - S.smooth(15.0, 15.45, R)))
    A, R = np.meshgrid(a, r, indexing='ij')
    P = np.stack([W_D + h(R, A), np.cos(A) * R, np.sin(A) * R], -1)
    k = 106
    N = grid_normals(P, cu=True)
    U = np.append(a, 2 * np.pi)
    p.grid(P[:, :k + 1], cu=True, flip=True, N=N[:, :k + 1], mat=0, uv=(U, r[:k + 1] * .1))
    p.grid(P[:, k:], cu=True, flip=True, N=N[:, k:], mat=1, uv=(U, r[k:] * .1))
    back = P + np.array([.05, 0, 0])
    p.grid(back[:, :k + 1], cu=True, N=N[:, :k + 1], mat=0, uv=(U, r[:k + 1] * .1))
    p.grid(back[:, k:], cu=True, N=N[:, k:], mat=1, uv=(U, r[k:] * .1))
    return _drv(side, p)


def voice_coil(side):
    """Edge-wound copper coil on a thin former. materials: 0 copper, 1 former."""
    p = Part()
    turns, r0, h = 26, 7.12, .115
    w0 = W_D + .72
    n = 220
    lathe(p, [(6.98, w0 - .5), (6.98, w0 + turns * h + .25)], n, 'w', mat=1)
    for i in range(turns):
        c = w0 + (i + .5) * h
        a = np.linspace(-np.pi / 2, np.pi / 2, 6)
        lathe(p, np.stack([r0 + .055 * np.cos(a), c + .056 * np.sin(a)], 1), n, 'w', mat=0)
    lathe(p, [(6.98, w0 + turns * h + .25), (7.1, w0 + turns * h + .25)], n, 'w', mat=1)
    return _drv(side, p)


def basket(side):
    """Die-cast driver frame, six open windows, terminal tab. materials: 0 cast metal, 1 board, 2 solder."""
    w0 = W_D + .1

    def f(w, y, z):
        r = np.hypot(y, z)
        a = np.arctan2(z, y)
        fl = D.extrude(np.abs(r - 18.6) - 1.4, w - (w0 + .55), .55, .2)
        x = w - w0
        # spider: conical shell from the flange to the magnet seat
        g = 17.6 - (x - .9) * 1.62
        cone = np.maximum(np.abs(r - g) * .85 - .62, np.maximum(.6 - x, x - 5.6))
        k = np.pi / 3
        q = (a + k / 2) % k - k / 2
        win = np.maximum(np.hypot(np.maximum(np.abs(r - 13.9) - 1.7, 0), np.maximum(np.abs(r * q) - 3.9, 0)) - 1.0, -1)
        cone = D.smax(cone, -win, .5)
        seat = D.extrude(np.abs(r - 9.95) - .75, x - 5.0, 1.15, .25)
        g = D.smin(D.smin(fl, cone, .8), seat, .7)
        return np.maximum(np.maximum(g, 9.3 - r), w0 + .02 - w)
    V, Q, N = D.polygonize(f, (w0 - .4, -20.4, -20.4), (w0 + 6.6, 20.4, 20.4), .2, relax=1, block=10)
    p = Part()
    p.add(V, Q, N, mat=0)
    for s in (-1, 1):
        for m, (r, h) in ((1, (2.0, .5)), (2, (.62, .85))):
            lathe(p, [(r, w0 + 1.05), (r, w0 + 1.05 + h * .8), (r * .8, w0 + 1.05 + h), (0, w0 + 1.05 + h)], 32, 'w', (0, 17.9 * np.cos(np.radians(270 + s * 9)), 17.9 * np.sin(np.radians(270 + s * 9))), m)
    return _drv(side, p)


def magnet(side):
    """Neodymium motor: steel cup, ring magnet, pole piece with vent. materials: 0 plated steel, 1 magnet, 2 pole."""
    p = Part()
    w0 = W_D + 1.2
    L = lambda pr, m: lathe(p, pr, 160, 'w', mat=m)
    a, b = w0, w0 + 5.9
    L([(9.1, a), (9.1, b - .7)], 0); L([(9.1, b - .7), (8.4, b)], 0); L([(8.4, b), (6.2, b)], 0)
    L([(6.2, b), (6.0, b - .22)], 0); L([(6.0, b - .22), (1.9, b - .22)], 0); L([(1.9, b - .22), (1.7, b - .42)], 0)
    L([(1.7, b - .42), (1.7, a)], 0)
    L([(1.7, a + .1), (6.7, a + .1)][::1], 2)
    L([(6.7, a + .1), (6.7, a + 3.2)][::-1], 1)
    L([(7.7, a), (9.1, a)], 0)
    L([(7.7, a), (7.7, a + 3.2)], 0)
    L([(6.7, a + 3.2), (7.7, a + 3.2)], 1)
    return _drv(side, p)


def damping(side):
    """Open-cell foam ring that lines the rear chamber."""
    def f(w, y, z):
        r = np.hypot(y, z)
        g = D.extrude(np.abs(r - 15.0) - 3.3, w - 9.75, 1.30, .6)
        a = np.arctan2(z, y)
        k = np.pi / 4
        q = (a + k / 2) % k - k / 2
        return D.smax(g, .9 - np.hypot(r - 15.0, r * q), .4) + .05 * np.sin(1.9 * y + 1.1 * z) * np.sin(1.7 * z - .8 * w)
    V, Q, N = D.polygonize(f, (7.6, -21.5, -21.5), (12.4, 21.5, 21.5), .3, relax=1, block=10)
    p = Part()
    p.add(V, Q, N)
    return _drv(side, p)


def chamber(side):
    """Sealed rear volume with stiffening ribs and a tuned port. materials: 0 polymer, 1 port insert."""
    w0, w1 = 3.6, 13.0

    def f(w, y, z):
        r = np.hypot(y, z)
        a = np.arctan2(z, y)
        x = w - w0
        ro = 23.6 - S.smooth(4.2, 9.4, x) * 3.4
        outer = D.smax(D.smax(r - ro, w - w1, 3.4), w0 - w, .3)
        inner = D.smax(r - (ro - 1.15), w - (w1 - 1.15), 2.6)
        g = np.maximum(outer, -inner)
        fl = D.extrude(np.abs(r - 23.6) - 1.7, w - (w0 + .6), .6, .25)
        g = D.smin(g, fl, .7)
        k = np.pi / 8
        q = (a + k / 2) % k - k / 2
        rib = np.maximum(np.maximum(np.abs(r * q) - .42, w - w1 - .55), np.maximum(5.5 - r, r - (ro + .7)))
        rib = np.maximum(rib, -inner)
        g = D.smin(g, rib, .3)
        hub = D.extrude(np.abs(r - 4.6) - .9, w - (w1 + .1), .75, .25)
        g = D.smin(g, hub, .5)
        g = np.maximum(g, 3.2 - r + np.maximum(w1 - 4 - w, 0) * 9)
        port = np.hypot(y - 13.0, z + 11.5) - 2.1
        g = np.maximum(D.smin(g, D.extrude(port - .9, w - (w1 - .3), .9, .3), .5), -port)
        # cable port along the driver leads
        a0, a1 = np.array((5.2, .3, -17.0)), np.array((11.8, 9.0, -27.4))
        d = a1 - a0
        t = np.clip(((w - a0[0]) * d[0] + (y - a0[1]) * d[1] + (z - a0[2]) * d[2]) / (d @ d), 0, 1)
        return np.maximum(g, 2.8 - np.sqrt((w - a0[0] - t * d[0]) ** 2 + (y - a0[1] - t * d[1]) ** 2 + (z - a0[2] - t * d[2]) ** 2))
    V, Q, N = D.polygonize(f, (w0 - .5, -26, -26), (w1 + 1.6, 26, 26), .2, relax=1, block=10)
    p = Part()
    p.add(V, Q, N, mat=0)
    lathe(p, [(2.1, w1 - .4), (0, w1 - .4)][::-1], 40, 'w', (0, 13.0, -11.5), 1)
    return _drv(side, p)


def frame(side):
    """Machined magnesium mid-frame that ties board, chamber and shell together."""
    w0, w1 = 13.4, 18.6
    A, B = C.CUP_A - 5.2, C.CUP_B - 5.2
    posts = list(FIX)

    def f(w, y, z):
        e = np.hypot(y / A, z / B)
        rho = (e - 1) * np.hypot(y, z) / np.maximum(e, 1e-6)
        mid = (w0 + w1) / 2
        band = D.chamfer_extrude(np.abs(rho + 1.1) - 1.1, w - mid, (w1 - w0) / 2, .3)
        r = np.hypot(y - DRV[0], z - DRV[1])
        hub = D.chamfer_extrude(np.abs(r - 11.5) - 1.5, w - (w1 - .8), .8, .25)
        g = np.minimum(band, hub)
        for ang in (0, 60, 120, 180, 240, 300):
            ca, sa = np.cos(np.radians(ang + 90)), np.sin(np.radians(ang + 90))
            u, v = (y - DRV[0]) * ca + (z - DRV[1]) * sa, -(y - DRV[0]) * sa + (z - DRV[1]) * ca
            arm = np.maximum(np.maximum(np.abs(v) - 1.25, 11.5 - u), rho + .6)
            g = D.smin(g, D.extrude(arm, w - (w1 - .8), .8, .25), 1.1)
        for c in posts:
            e = c / np.hypot(*c)                                           # rib that ties the post to the band
            u, v = y * e[0] + z * e[1], -y * e[1] + z * e[0]
            g = D.smin(g, D.extrude(np.maximum(np.maximum(np.abs(v) - 1.2, np.hypot(*c) - u), rho + .6), w - (w1 - .8), .8, .25), .8)
        g = np.maximum(g, D.chamfer_extrude(rho, w - mid, (w1 - w0) / 2, .3))   # the blends must not swell the machined outside
        for c in posts:
            g = D.smin(g, D.extrude(np.hypot(y - c[0], z - c[1]) - 2.6, w - 17.0, 1.95, .3), .8)
        for c in posts:
            q = np.hypot(y - c[0], z - c[1])
            g = np.maximum(g, 1.12 - q)
        g = np.maximum(g, np.where(rho < -2.3, 15.05 - w, -9.0))              # nothing below the board's top face
        return np.maximum(g, -D.rbox2(y, z + 47, 6.4, 5.6, .8))              # room for the USB-C receptacle
    V, Q, N = D.polygonize(f, (w0 - .8, -A - 1, -B - 1), (w1 + 1, A + 1, B + 1), .15, relax=1, block=10)
    p = Part()
    p.add(V, Q, N)
    p.transform(to_world(side), flip=side < 0)
    return p


def frame_screws(side):
    """Four socket screws. materials: 0 steel, 1 socket."""
    p = Part()
    for c in FIX:
        L = lambda pr, m: lathe(p, pr, 40, 'w', (0, *c), m)
        L([(1.0, 13.3), (1.0, 19.05)], 0); L([(1.0, 19.05), (1.95, 19.05)], 0); L([(1.95, 19.05), (1.95, 20.1)], 0); L([(1.95, 20.1), (1.7, 20.35)], 0)
        L([(1.7, 20.35), (.95, 20.35)], 0); L([(.95, 20.35), (.85, 19.5)], 1); L([(.85, 19.5), (0, 19.5)], 1)
    p.transform(to_world(side), flip=side < 0)
    return p


# --- main board --------------------------------------------------------------
PW0, PW1 = 14.0, 14.9
RHO_B = -8.6


def _box(p, c, h, mat, bev=0.0):
    """Axis-aligned box in the CUP frame, c = (w, y, z) centre, h = half sizes, bevelled top."""
    (cw, cy, cz), (hw, hy, hz) = c, h
    if bev <= 0:
        lv = [(-hw, hy, hz), (hw, hy, hz)]
    else:
        lv = [(-hw, hy, hz), (hw - bev, hy, hz), (hw, hy - bev, hz - bev)]
    V = np.array([(cw + w, cy + sy * y, cz + sz * z) for w, y, z in lv for sy, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    F = [(4 * k + i, 4 * k + (i + 1) % 4, 4 * k + 4 + (i + 1) % 4, 4 * k + 4 + i) for k in range(len(lv) - 1) for i in range(4)]
    n = len(V)
    F += [(n - 4, n - 3, n - 2, n - 1), (3, 2, 1, 0)]
    p.add(V, np.array(F), mat=mat, flat=True)


def _path(p, pts, width, w, mat):
    """Flat trace of constant width along a polyline in the (y, z) plane."""
    P = np.asarray(pts, float)
    d = unit(np.diff(P, axis=0))
    n = np.stack([-d[:, 1], d[:, 0]], 1)
    m = np.concatenate([n[:1], unit(n[:-1] + n[1:]), n[-1:]])
    k = np.concatenate([[1], 1 / np.maximum((m[1:-1] * n[:-1]).sum(1), .5), [1]])
    L, R = P + m * (k * width / 2)[:, None], P - m * (k * width / 2)[:, None]
    V = np.stack([R, L], 1).reshape(-1, 2)
    V = np.concatenate([np.full((len(V), 1), w), V], 1)
    i = np.arange(len(P) - 1) * 2
    p.add(V, np.stack([i, i + 2, i + 3, i + 1], 1), np.broadcast_to([1.0, 0, 0], V.shape), None, mat)


def _text(p, txt, at, height, w, mat, stroke=.13, mirror=False, rot=False):
    gl, width = layout(txt, height / 1.0, .3)
    sg = -1 if mirror else 1
    for ox, st in gl:
        for s in st:
            if s[0] == 'l':
                q = np.array([(s[1] + ox, s[2] - .5), (s[3] + ox, s[4] - .5)]) * height
                if np.allclose(q[0], q[1]):
                    q[1, 0] += .02
            else:
                a = np.radians(np.linspace(s[4], s[5], max(int(abs(s[5] - s[4]) / 20), 3)))
                q = np.stack([s[1] + ox + s[3] * np.cos(a), s[2] - .5 + s[3] * np.sin(a)], 1) * height
            if rot:
                q = np.stack([-q[:, 1], q[:, 0]], 1)
            q = q * (sg, 1) + at
            _path(p, q, stroke, w, mat)


def board(side, seed=4):
    """Main board of the right cup, component side facing the shell.
    materials: 0 mask, 1 trace under mask, 2 gold, 3 silkscreen, 4 epoxy, 5 shield, 6 ceramic, 7 resistor,
               8 tin, 9 connector, 10 laser mark."""
    rng = np.random.default_rng(seed)
    p = Part()
    mir = side < 0                                                 # text must read correctly from outside
    B = _BoardShape()
    # substrate: outline with central opening for the chamber hub and a USB notch
    V, Q, N = D.polygonize(lambda w, y, z: D.extrude(B.f(y, z), w - (PW0 + PW1) / 2, (PW1 - PW0) / 2, .06), (PW0 - .4, -36, -46), (PW1 + .4, 36, 46), .3, relax=1, block=10)
    p.add(V, Q, N, mat=0)
    top = PW1 + .012
    # gold rim around the mounting holes and a ground ring along the edge
    for c in B.holes:
        lathe(p, [(2.15, top), (1.46, top)], 48, 'w', (0, *c), 2)
    t = S.t_even(360)
    e = S.oval(t) + S.oval_n(t) * (RHO_B - 1.1)
    for k0, k1 in ((8, 52), (68, 112), (128, 172), (188, 232), (290, 352)):
        _path(p, e[k0:k1], .32, top, 2)
    pads = []
    # components: (kind, y, z, half y, half z, height)
    big = [('soc', -13.6, 24.5, 4.6, 4.6, .95), ('shield', 11.6, 26.0, 6.6, 5.2, 1.35), ('ic', -21.5, 6.5, 3.0, 2.4, .85), ('ic', 21.8, 8.6, 2.5, 2.5, .8),
           ('ic', -20.8, -14.5, 3.4, 2.6, .9), ('ic', 20.6, -12.0, 2.2, 3.0, .8), ('xtal', -5.0, 32.6, 1.6, 1.25, .75), ('conn', -14.5, -30.0, 4.4, 1.7, 1.5),
           ('conn', 13.5, -31.0, 3.4, 1.7, 1.5), ('mems', 4.6, 34.2, 1.75, 1.3, 1.0), ('ind', 25.2, -17.6, 1.5, 1.5, 1.2), ('ind', -25.6, -4.0, 1.5, 1.5, 1.2), ('ic', 0.2, 25.0, 1.4, 1.4, .6)]
    taken = [(y, z, a + .5, b + .5) for _, y, z, a, b, _ in big] + [(y, z, 3.5, 3.5) for y, z in B.holes]
    for kind, y, z, a, b, h in big:
        c = (top + h / 2 + .05, y, z)
        if kind in ('soc', 'ic'):
            _box(p, c, (h / 2, a, b), 4, .07)
            tw = top + h + .062
            lathe(p, [(.32, tw), (0, tw)], 20, 'w', (0, y - (a - .8) * (-1 if mir else 1), z + b - .8), 10)
            if kind == 'soc':
                _text(p, 'AUREL', (y, z + .9), 1.15, tw, 10, .11, mir); _text(p, 'A1 2607', (y, z - 1.1), .85, tw, 10, .09, mir)
            else:
                _text(p, rng.choice(['DA7', 'PM3', 'NC24', 'HF08', 'Q16']), (y, z), min(b * .5, 1.0), tw, 10, .09, mir)
                # leads
                m = int(b * 2 / .5)
                for s in (-1, 1):
                    for i in range(m):
                        zz = z + (i - (m - 1) / 2) * .5
                        _box(p, (top + .06, y + s * (a + .22), zz), (.06, .24, .12), 8)
            pads.append((y, z, a, b))
        elif kind == 'shield':
            _box(p, c, (h / 2, a, b), 5, .18)
            for i in range(-3, 4):
                for s in (-1, 1):
                    _box(p, (top + .25, y + i * 1.9, z + s * (b + .06)), (.25, .5, .07), 5)
            _text(p, 'H1-RF', (y, z), 1.5, top + h + .062, 10, .12, mir)
        elif kind == 'xtal':
            _box(p, c, (h / 2, a, b), 5, .15)
        elif kind == 'mems':
            _box(p, c, (h / 2, a, b), 5, .1); lathe(p, [(.28, top + h + .06), (0, top + h + .06)], 20, 'w', (0, y + .6, z), 4)
        elif kind == 'ind':
            _box(p, c, (h / 2, a, b), 4, .3)
            for s in (-1, 1):
                _box(p, (top + .2, y + s * (a + .1), z), (.2, .22, b * .7), 8)
        else:
            _box(p, c, (h / 2, a, b), 9, .1)
            _box(p, (top + h * .62, y, z - .35), (h * .45, a - .5, b - .75), 4)
            m = int(a * 2 / .8)
            for i in range(m):
                _box(p, (top + .1, y + (i - (m - 1) / 2) * .8, z + b + .25), (.09, .16, .38), 8)
    free = lambda y, z, a, b: all(abs(y - q[0]) > a + q[2] or abs(z - q[1]) > b + q[3] for q in taken) and \
        max(B.f(np.array([y + i * a, y + i * a]), np.array([z - b, z + b])).max() for i in (-1, 1)) < -.9
    # passives cluster around the active parts
    k = 0
    for _ in range(4000):
        if k >= 128:
            break
        q = big[rng.integers(0, len(big))]
        ang = rng.uniform(0, 6.283)
        d = rng.gamma(2.0, 1.5)
        y = np.round((q[1] + np.cos(ang) * (q[3] + 1.3 + d)) / .6) * .6
        z = np.round((q[2] + np.sin(ang) * (q[4] + 1.3 + d)) / .6) * .6
        hor = rng.random() < .5
        L, W, H = ((.5, .26, .26), (.8, .42, .42))[int(rng.random() < .3)]
        a, b = (L, W) if hor else (W, L)
        if not free(y, z, a + .12, b + .12):
            continue
        taken.append((y, z, a + .14, b + .14)); k += 1
        mt = 6 if rng.random() < .62 else 7
        h = H if mt == 6 else H * .62
        body = (h, a * (.62 if hor else 1), b * (1 if hor else .62))
        _box(p, (top + h + .03, y, z), body, mt, .03)
        for s in (-1, 1):
            c = (top + h + .03, y + s * a * .80 * hor, z + s * b * .80 * (not hor))
            _box(p, c, (h * 1.03, a * (.21 if hor else 1.03), b * (1.03 if hor else .21)), 8, .03)
    # traces: parallel buses that leave a part, turn by 45 degrees and end in vias
    vias = []

    def clear(P):
        """Part of a polyline before it comes too close to a fixing hole."""
        for i in range(len(P) - 1):
            if min(float(D.segment2(np.array(h[0]), np.array(h[1]), P[i], P[i + 1])) for h in B.holes) < 2.6:
                return P[:i + 1]
        return P

    def bus(y, z, dy, dz, n, turn, l1, l2, l3, pitch=.36):
        d = np.array([dy, dz], float); s = np.array([-dz, dy], float)
        tt = unit(d + s * turn)
        for i in range(n):
            o = (i - (n - 1) / 2) * pitch
            a0 = np.array([y, z]) + s * o
            a1 = a0 + d * (l1 + o * turn * .4142)
            a2 = a1 + tt * l2
            a3 = a2 + d * (l3 + rng.uniform(0, 1.4))
            P = np.array([a0, a1, a2, a3])
            f = B.f(P[:, 0], P[:, 1])
            if f.max() > -.8:
                m = int(np.argmax(f > -.8))
                if m < 2:
                    continue
                P = P[:m]
            P = clear(P)
            if len(P) < 2:
                continue
            _path(p, P, .15, top - .004, 1); vias.append(P[-1])
    for (y, z, a, b) in pads:
        for dy, dz, ext, n in ((1, 0, a, int(b * 3.4)), (-1, 0, a, int(b * 3.4)), (0, 1, b, int(a * 3.4)), (0, -1, b, int(a * 3.4))):
            bus(y + dy * ext, z + dz * ext, dy, dz, min(n, 12), rng.choice([-1, 1]), rng.uniform(.8, 2.2), rng.uniform(1.5, 6), rng.uniform(2, 9))
    for y0, sg in ((-29, 1), (29, -1)):
        for i in range(7):
            P = np.array([(y0 * .985 + sg * i * .36, 14 - i * .15), (y0 * .985 + sg * i * .36, -8 + i * .15), (y0 * .985 + sg * (i * .36 + 3), -11 + i * .3), (y0 * .985 + sg * (i * .36 + 3), -17.5)])
            P = clear(P)
            if len(P) > 1 and B.f(P[:, 0], P[:, 1]).max() < -.6:
                _path(p, P, .15, top - .004, 1); vias.append(P[-1])
    for v in vias:
        lathe(p, [(.24, top + .001), (.10, top + .001)], 14, 'w', (0, *v), 2)
    for i in range(9):
        c = (-4.0 + i * 1.0, -37.6)
        lathe(p, [(.32, top + .002), (0, top + .002)], 18, 'w', (0, *c), 2)
    # folded antenna in the crown of the board
    an = [(-10 + i * 1.5 + (0 if j == 0 else 0), 38.6 + (1.9 if (i + j) % 2 else 0)) for i in range(14) for j in (0, 1)]
    an = [q for q in an if B.f(np.array([q[0]]), np.array([q[1]]))[0] < -.7]
    _path(p, an, .34, top, 2)
    # lettering
    T = lambda s, y, z, h=1.2: _text(p, s, (y, z), h, top + .004, 3, .12, mir)
    T('AUREL H1 MAIN', 0, -34.8, 1.45); T('REV A', 0, 19.2, 1.0); T('J1 USB', -14.5, -26.9, .95); T('J2 DRV', 13.5, -27.9, .95)
    T('U1', -13.6, 31.0, .9); T('MIC', 8.2, 35.6, .9); T('NC', 25.4, 13.0, .9)
    p.transform(to_world(side), flip=side < 0)
    return p


class _BoardShape:
    def __init__(self):
        self.holes = FIX

    def f(self, y, z):
        A, B = C.CUP_A + RHO_B, C.CUP_B + RHO_B
        e = np.hypot(y / A, z / B)
        rho = (e - 1) * np.hypot(y, z) / np.maximum(e, 1e-6)
        r = np.hypot(y - DRV[0], z - DRV[1])
        g = D.smax(rho, 13.8 - r, .3)
        g = D.smax(g, -D.rbox2(y, z + 45, 5.6, 5.2, .8), .4)       # notch for the USB-C receptacle
        for c in self.holes:                                       # fixing ears
            g = D.smin(g, np.hypot(y - c[0], z - c[1]) - 2.75, 1.6)
        for c in self.holes:
            g = np.maximum(g, 1.42 - np.hypot(y - c[0], z - c[1]))
        return g


def battery(side):
    """Lithium pouch cell of the left cup. materials: 0 foil, 1 tape, 2 print, 3 board, 4 tin."""
    p = Part()
    w0, h = 14.05, 1.35
    f = lambda w, y, z: D.extrude(D.rbox2(y, z, 17.5, 24.0, 3.2), w - (w0 + h), h, .8) + .035 * np.sin(.5 * y) * np.sin(.42 * z)
    V, Q, N = D.polygonize(f, (w0 - .6, -18.5, -25.0), (w0 + 2 * h + .6, 18.5, 25.0), .3, relax=1, block=10)
    p.add(V, Q, N, mat=0)
    top = w0 + 2 * h + .05
    _box(p, (w0 + h, 0, 22.6), (h + .09, 17.7, 2.6), 1, .3)
    _box(p, (w0 + 1.0, 0, 27.4), (.40, 12, 2.0), 3)
    for i in (-9, -3, 3, 9):
        _box(p, (w0 + 1.48, i, 27.4), (.08, .9, 1.0), 4)
    mir = side < 0
    _text(p, 'AUREL', (0, 6.5), 2.6, top + .03, 2, .24, mir); _text(p, '3.85 V  2.9 WH', (0, 1.2), 1.6, top + .03, 2, .16, mir)
    _text(p, 'LI-PO CELL', (0, -3.0), 1.6, top + .03, 2, .16, mir); _text(p, '+', (-12, -18), 2.6, top + .03, 2, .24, mir); _text(p, '-', (12, -18), 2.6, top + .03, 2, .24, mir)
    p.transform(to_world(side), flip=side < 0)
    return p


def _tube(pts, r, n=10):
    P = S.resample(S.bspline(pts, 120, 3), 60)
    T = unit(np.gradient(P, axis=0))
    e = unit(np.cross(T, np.where(np.abs(T[:, :1]) > .9, 1, 0) * np.array([[0, 1.0, 0]]) + np.where(np.abs(T[:, :1]) > .9, 0, 1) * np.array([[1.0, 0, 0]])))
    g = np.cross(T, e)
    a = np.arange(n) / n * 2 * np.pi
    return P[:, None] + (e[:, None] * np.cos(a)[None, :, None] + g[:, None] * np.sin(a)[None, :, None]) * r


def leads(side):
    """Twisted pair from the driver terminals, ending in a small plug. materials: 0 light, 1 dark, 2 plug."""
    p = Part()
    c = np.array(DRV) + 17.9 * np.array([np.cos(np.radians(270)), np.sin(np.radians(270))])
    base = np.array([(W_D + 2.0, c[0], c[1]), (7.0, c[0] + 1, c[1] - 2.5), (9.4, c[0] + 5, c[1] - 6.6), (11.4, c[0] + 9.3, c[1] - 11.4), (12.2, c[0] + 12.0, c[1] - 15.0)])
    P = S.resample(S.bspline(base, 200, 3), 90)
    T = unit(np.gradient(P, axis=0)); e = unit(np.cross(T, [1.0, .3, 0])); g = np.cross(T, e)
    s = np.linspace(0, 1, 90)
    a = np.arange(10) / 10 * 2 * np.pi
    for k, ph in ((0, 0), (1, np.pi)):
        sp = .42 + 2.3 * (1 - S.smooth(0, .16, s))
        Q = P + (e * np.cos(s * 38 + ph)[:, None] + g * np.sin(s * 38 + ph)[:, None]) * sp[:, None]
        t = unit(np.gradient(Q, axis=0)); u = unit(np.cross(t, [1.0, .3, 0])); v = np.cross(t, u)
        R = Q[:, None] + (u[:, None] * np.cos(a)[None, :, None] + v[:, None] * np.sin(a)[None, :, None]) * .40
        G = grid_normals(R, cv=True)
        p.grid(R, cv=True, flip=bool(((R - Q[:, None]) * G).sum() < 0), mat=k)
    q = P[-1]
    _box(p, (q[0] + .1, q[1] + .8, q[2] - .9), (.9, 1.9, 1.5), 2, .2)
    p.transform(to_world(side), flip=side < 0)
    return p


def materials(M):
    from materials import library as L
    pl = L.plain
    return dict(
        poly=M['chassis'], magnetseat=pl('AUR_Metal_MagnetSeat', '6E675D', .34, 1.), pin=M['accent'],
        foam=L.foam(), grille=L.metal('AUR_Metal_Grille', 'metal_face', .27, relief=.6), film=L.film(), surround=L.surround(),
        copper=pl('AUR_Copper_Coil', 'C77B4E', .26, 1.), former=pl('AUR_Polyimide', 'A5692C', .38), cast=L.metal('AUR_Metal_Cast', 'shadow', .40, relief=1.6),
        steel=pl('AUR_Metal_PlatedSteel', 'BDB8AF', .20, 1.), neo=pl('AUR_Metal_Neodymium', '8B8781', .30, 1.), felt=L.felt(),
        shell=L.polymer('AUR_Polymer_Chamber', c='4A433B', r=.44), frame=L.metal('AUR_Metal_Magnesium', 'metal_main', .36, relief=1.3),
        mask=L.solder_mask(), trace=pl('AUR_PCB_Trace', '5A4830', .36, .35), gold=M['gold'], silk=pl('AUR_PCB_Silkscreen', 'D9D2C4', .6),
        epoxy=pl('AUR_PCB_Epoxy', '161514', .42), can=pl('AUR_Metal_Shield', 'B4AEA4', .30, 1.), ceramic=pl('AUR_PCB_Ceramic', '8F765A', .5),
        resistor=pl('AUR_PCB_Resistor', '1B1A1A', .35), tin=pl('AUR_Metal_Tin', 'C9C5BD', .28, 1.), conn=pl('AUR_PCB_Connector', 'CFC5B2', .5), laser=pl('AUR_PCB_LaserMark', '8C877E', .6),
        foil=pl('AUR_Battery_Foil', 'A9A59D', .34, 1.), tape=pl('AUR_Battery_Tape', 'B98A3E', .30), wire1=pl('AUR_Wire_Light', 'CDBFA6', .45), wire2=pl('AUR_Wire_Dark', '4B4038', .45))


def assemble(s, n, r, col, M, rig, info):
    X = materials(M)
    A, E, F = col['ACOUSTICS'], col['ELECTRONICS'], col['FASTENERS']
    I, Q = col[f'EARCUP_{n}/Internal'], col[f'EARCUP_{n}/Cushion']
    k = (s * C.CUSHION_SHIFT, 0, 0)
    add = lambda name, part, mats, c, layer, loc=(0, 0, 0): obj(f'{name}_{n}', part.build(f'{name}_{n}', [X[m] for m in mats]), c, r[layer], loc)
    add('Cushion_Backing', backing(s), ['poly', 'steel', 'pin'], Q, 'Cushion', k)
    o = add('Cushion_Foam', foam(s), ['foam'], Q, 'Cushion', k)
    add('ChassisRing', mount_ring(s), ['poly', 'magnetseat'], Q, 'MountRing')
    add('AcousticCloth_Frame', cloth_frame(s), ['poly'], A, 'Mesh')
    add('Baffle', baffle(s), ['poly', 'grille'], A, 'Baffle')
    add('Driver_Diaphragm', diaphragm(s), ['film', 'surround'], A, 'Diaphragm')
    add('Driver_VoiceCoil', voice_coil(s), ['copper', 'former'], A, 'VoiceCoil')
    add('Driver_Basket', basket(s), ['cast', 'mask', 'tin'], A, 'Basket')
    add('Driver_Leads', leads(s), ['wire1', 'wire2', 'conn'], E, 'Basket')
    add('Driver_Magnet', magnet(s), ['steel', 'neo', 'steel'], A, 'Magnet')
    add('Damping_Ring', damping(s), ['felt'], A, 'Damping')
    add('AcousticChamber', chamber(s), ['shell', 'poly'], A, 'Chamber')
    if s < 0:
        add('MainBoard', board(s), ['mask', 'trace', 'gold', 'silk', 'epoxy', 'can', 'ceramic', 'resistor', 'tin', 'conn', 'laser'], E, 'Board')
    else:
        add('Battery', battery(s), ['foil', 'tape', 'silk', 'mask', 'tin'], E, 'Battery')
    add('SupportFrame', frame(s), ['frame'], I, 'Frame')
    add('SupportFrame_Screws', frame_screws(s), ['steel', 'epoxy'], F, 'Frame')
