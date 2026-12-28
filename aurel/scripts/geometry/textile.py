"""Woven textiles as real thread geometry (hair curves), positions in millimetres."""
import numpy as np
import config as C
from . import shapes as S
from . import headband as H
from .meshlib import Part, grid_normals, to_world, unit
from .glyphs import text_sdf

PITCH = .53                     # headband weave
PLY_R = .133
ACU = .42                       # acoustic cloth
ACU_R = .128


def _twist(P, N, pitch, off, ply, phase):
    """Split a yarn centre line into twisted plies."""
    T = unit(np.gradient(P, axis=0))
    E = unit(np.cross(T, N))
    s = S.arclen(P)
    out = []
    for k in range(ply):
        a = 2 * np.pi * (s / pitch + k / ply) + phase
        out.append(P + (E * np.cos(a)[:, None] * 1.12 + N * np.sin(a)[:, None] * .80) * off)
    return out


class Panel:
    """One face of the pillow band, addressed by (s along, a across) in millimetres."""
    def __init__(self, path, under):
        self.path, self.under = path, under
        self.ss = np.linspace(-C.TEXT_S, C.TEXT_S, 321)
        c = .5 if under else 0.0
        self.q = np.linspace(-.25, .25, 161)
        P = H.band_surface(path, self.ss[:, None], (c + (self.q if not under else -self.q))[None] % 1.0)
        d = np.linalg.norm(np.diff(P, axis=1), axis=2)
        A = np.concatenate([np.zeros((len(self.ss), 1)), np.cumsum(d, 1)], 1)
        self.A = A - A[:, 80:81]
        self.P = P
        G = grid_normals(P)
        up = np.stack([path.at(self.ss)[2][:, 0], 0 * self.ss, path.at(self.ss)[2][:, 1]], 1)
        sg = np.sign((G[:, 80] * up).sum()) * (-1 if under else 1)
        self.N = G * sg

    def half(self, s):
        return np.interp(s, self.ss, self.A[:, -1])

    def at(self, s, a):
        """Surface point and outward normal."""
        k = np.clip((s - self.ss[0]) / (self.ss[1] - self.ss[0]), 0, len(self.ss) - 1.001)
        i = k.astype(int); f = (k - i)[:, None]
        # invert the arc-length table row-wise
        A = self.A[i] * (1 - f) + self.A[i + 1] * f
        j = np.clip((A < a[:, None]).sum(1) - 1, 0, A.shape[1] - 2)
        r = np.arange(len(a))
        g = ((a - A[r, j]) / np.maximum(A[r, j + 1] - A[r, j], 1e-9))[:, None]
        L = lambda M: ((M[i, j] * (1 - g) + M[i, j + 1] * g) * (1 - f) + (M[i + 1, j] * (1 - g) + M[i + 1, j + 1] * g) * f)
        return L(self.P), unit(L(self.N))


def headband_weave(path, seed=3, per=5):
    """Two-ply plain weave on both faces. Returns strands, radius, tone per strand."""
    rng = np.random.default_rng(seed)
    strands, tone, rad = [], [], []
    amp = .148
    for under in (True, False):
        pan = Panel(path, under)
        nw = int(pan.A[:, -1].max() / PITCH)
        ns = int((H.BAND_END - .2) / PITCH)
        # warp: along the band, cut where the tapering edge crosses it
        n = 2 * ns * per + 1
        s = np.linspace(-ns, ns, n) * PITCH
        for i in range(-nw, nw + 1):
            a = np.full(n, i * PITCH) + .045 * np.interp(s, np.linspace(-80, 80, 40), rng.normal(0, 1, 40))
            ok = np.abs(a) < pan.half(s) - .25
            if ok.sum() < 12:
                continue
            k = np.nonzero(ok)[0]
            sk, ak = s[k[0]:k[-1] + 1], a[k[0]:k[-1] + 1]
            P, N = pan.at(sk, ak)
            h = amp * np.cos(np.pi * sk / PITCH + np.pi * i) + .145
            P = P + N * h[:, None]
            ph, tn = rng.uniform(0, 6.28), rng.normal(0, .8)
            for q in _twist(P, N, 1.40, .088, 2, ph):
                strands.append(q); tone.append(tn + rng.normal(0, .35)); rad.append(PLY_R)
        # weft: across the band
        for j in range(-ns, ns + 1):
            sj = j * PITCH + rng.normal(0, .02)
            hw = float(pan.half(sj)) - .12
            m = max(int(2 * hw / PITCH * per), 8)
            a = np.linspace(-hw, hw, m)
            P, N = pan.at(np.full(m, sj), a)
            h = -amp * np.cos(np.pi * a / PITCH + np.pi * j) + .145
            P = P + N * h[:, None]
            ph, tn = rng.uniform(0, 6.28), rng.normal(0, .8) - .25
            for q in _twist(P, N, 1.30, .088, 2, ph):
                strands.append(q); tone.append(tn + rng.normal(0, .35)); rad.append(PLY_R * 1.02)
    sizes = np.array([len(q) for q in strands])
    return strands, np.repeat(rad, sizes), np.clip(np.array(tone), -2, 2) * .5


def headband_fuzz(path, count=15000, seed=9):
    """Loose fibre ends, only visible at grazing angles."""
    rng = np.random.default_rng(seed)
    out = []
    for under, n in ((True, int(count * .62)), (False, int(count * .38))):
        pan = Panel(path, under)
        s = rng.uniform(-H.BAND_END + 4, H.BAND_END - 4, n)
        a = rng.uniform(-1, 1, n) * (pan.half(s) - .3)
        P, N = pan.at(s, a)
        T = unit(rng.normal(0, 1, (n, 3)))
        T = unit(T - (T * N).sum(1, keepdims=True) * N)
        L = rng.gamma(2.2, .20, n)[:, None] + .18
        B = unit(np.cross(N, T))
        c = rng.normal(0, .5, n)[:, None]
        t = np.linspace(0, 1, 5)[None, :, None]
        lift = rng.uniform(.25, .75, n)[:, None, None]
        Q = P[:, None] + N[:, None] * (.18 + L[:, None] * lift * (t - .45 * t * t)) + T[:, None] * L[:, None] * t * .8 + (B * c)[:, None] * L[:, None] * t * t * .5
        out.append(Q)
    Q = np.concatenate(out)
    r = np.tile(np.array([.0075, .007, .006, .005, .003]), len(Q))
    return Q, r, rng.normal(0, .4, len(Q)) + .3


def piping(path, r=.82, k=14):
    """Leather-bound edge cord along both sides of the band."""
    p = Part()
    s = np.linspace(-H.BAND_END, H.BAND_END, 321)
    a = np.arange(k) / k * 2 * np.pi
    out = S.lerp(C.CORD_OUT, -.10, S.smooth(.45, .92, np.abs(s) / C.TEXT_S))[:, None]   # tucked in at the clasps
    for sg, q in ((1, .25), (-1, .75)):
        c = H.band_surface(path, s, np.full(len(s), q))
        P0, T2, N2 = path.at(s)
        T = np.stack([T2[:, 0], 0 * s, T2[:, 1]], 1)
        N = np.stack([N2[:, 0], 0 * s, N2[:, 1]], 1)
        B = np.broadcast_to([0.0, 1.0, 0.0], N.shape)
        c = c + B * sg * out
        ring = c[:, None] + (B[:, None] * np.cos(a)[None, :, None] + N[:, None] * np.sin(a)[None, :, None]) * r
        G = grid_normals(ring, cv=True)
        flip = bool(((ring - c[:, None]) * G).sum() < 0)
        p.grid(ring, cv=True, flip=flip, uv=(s * .1 + (20 if sg > 0 else 40), np.append(a, 2 * np.pi) * r * .1),
               attrs={'seam': np.full((len(s), k), 9.0), 'relief': 0.0})
    return p


# --- acoustic cloth ----------------------------------------------------------
CLOTH_RHO = -19.0


def cloth_height(y, z, side):
    """Tensioned cloth, dished towards the driver, with a softly recessed L or R."""
    r2 = (y / (C.CUP_A + CLOTH_RHO)) ** 2 + (z / (C.CUP_B + CLOTH_RHO)) ** 2
    d, _ = text_sdf('L' if side > 0 else 'R', 13.5, 1.9, 0)
    q = d(-side * y, z)
    m = 1 - S.smooth(-.28, .28, q)
    return -4.02 + 1.05 * np.clip(1 - r2, 0, 1) + .34 * (1 - S.smooth(-.55, .55, q)), m


def acoustic_weave(side, seed=5, per=4):
    rng = np.random.default_rng(seed + side)
    A, B = C.CUP_A + CLOTH_RHO, C.CUP_B + CLOTH_RHO
    strands, tone = [], []
    amp = .105
    for axis, (U, W) in ((0, (B, A)), (1, (A, B))):
        n = int(W / ACU)
        for i in range(-n, n + 1):
            c = i * ACU + rng.normal(0, .012)
            half = U * np.sqrt(max(1 - (c / W) ** 2, 0)) + .3
            m = int(2 * half / ACU * per)
            if m < 8:
                continue
            u = np.linspace(-half, half, m)
            cc = np.full(m, c)
            y, z = (cc, u) if axis == 0 else (u, cc)
            w, mask = cloth_height(y, z, side)
            h = amp * np.cos(np.pi * u / ACU + np.pi * i + (0 if axis == 0 else np.pi))
            P = np.stack([w - h, y, z], 1)
            strands.append(P); tone.append(np.full(m, rng.normal(0, .5)) * (1 - mask * .5) + mask * 2.2)
    t = np.concatenate(tone)
    W2 = to_world(side)
    return [W2(q) for q in strands], ACU_R, t
