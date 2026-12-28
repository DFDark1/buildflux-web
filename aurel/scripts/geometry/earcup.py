"""Aluminium ear cup: shell, floating faceplate, mounting ring. CUP frame (w, y, z)."""
import numpy as np
import config as C
from . import shapes as S
from .meshlib import Part, grid_faces, grid_normals, unit, to_world
from .stamp import Sheet, circle, stadium, bridge
from .glyphs import engraver

NU = 480
CELL = S.OVAL_LEN / NU                       # .63 mm
MIC_PITCH = 3 * CELL                        # distance between microphone holes: each keeps its own cells

# outer skin in (rho, w): crowned side wall flowing into the shoulder and rim
SKIN = [(-1.45, 1.30), (-0.80, 4.2), (0.12, 8.6), (0.14, 14.2), (-0.02, 18.6), (-0.75, 22.6),
        (-3.1, 25.7), (-5.4, 26.55), (C.RIM_RHO + .32, C.RIM_W)]


class Skin:
    """Outer surface of the shell, addressed by outline arc length s and profile arc length v."""
    def __init__(self, ctrl=SKIN):
        P = S.resample(S.bspline(ctrl, 4000, 3), 3000)
        self.v, self.rho, self.w = S.arclen(P), P[:, 0], P[:, 1]
        T = unit(np.gradient(P, self.v, axis=0))
        self.nr, self.nw = T[:, 1], -T[:, 0]
        self.L = self.v[-1]

    def __call__(self, s, v):
        s, v = np.broadcast_arrays(np.asarray(s, float), np.asarray(v, float))
        t = S.t_of_s(s)
        c, n = S.oval(t), S.oval_n(t)
        r, w = np.interp(v, self.v, self.rho), np.interp(v, self.v, self.w)
        a, b = np.interp(v, self.v, self.nr), np.interp(v, self.v, self.nw)
        P = np.concatenate([w[..., None], c + n * r[..., None]], -1)
        N = np.concatenate([b[..., None], n * a[..., None]], -1)
        return P, unit(N)

    def v_at_w(self, w):
        k = np.argmax(self.w)
        return float(np.interp(w, self.w[:k + 1], self.v[:k + 1]))


SK = Skin()


def ring(part, prof, mat=0, nu=NU, uv=False):
    """Sweep one smooth (rho, w) profile segment around the outline."""
    t = S.t_even(nu)
    c, n = S.oval(t), S.oval_n(t)
    prof = np.asarray(prof, float)
    P = np.concatenate([np.broadcast_to(prof[None, :, 1:2], (nu, len(prof), 1)),
                        c[:, None] + n[:, None] * prof[None, :, :1]], -1)
    d = unit(np.gradient(prof, S.arclen(prof), axis=0))
    N = np.concatenate([np.broadcast_to(-d[None, :, :1], (nu, len(prof), 1)), n[:, None] * d[None, :, 1:2]], -1)
    U = np.append(np.arange(nu) / nu, 1) * S.OVAL_LEN * .1
    part.grid(P, cu=True, N=N, mat=mat, uv=(U, S.arclen(prof) * .1) if uv else None)
    return P


def disc(part, rho, w, up=True, mat=0, nu=NU, rings=(1, .8, .55, .28, 0), hole=None):
    """Flat fill inside an offset outline."""
    t = S.t_even(nu)
    c = S.oval(t) + S.oval_n(t) * rho
    k = np.asarray(rings if hole is None else np.linspace(1, hole, 4), float)
    P = np.stack([np.concatenate([np.full((nu, 1), w), c * q], 1) for q in k], 1)
    part.grid(P, cu=True, flip=not up, N=np.broadcast_to([1.0, 0, 0], P.shape) , mat=mat)


def controls(side):
    """Positions on the shell. s = outline arc length from the rear; v on the side wall."""
    v = SK.v_at_w(C.YOKE_W)
    at = lambda z, rear=True: float(S.s_of_t(S.t_at_z(z, rear)))
    mid = lambda s: float((np.floor(s / CELL) + .5) * CELL)                    # centre of a grid cell
    q = dict(v=v, crown=at(C.CROWN_Z), pill=at(-15.8), power=at(-27.0), led=at(-32.6),
             usb=float(S.s_of_t(1.5 * np.pi)), mic_top=mid(S.s_of_t(np.radians(90 + 58))),
             mic_low=mid(S.s_of_t(np.radians(180 + 52))), mic_rear=mid(at(-41.5)))
    return q


def housing(side, mats=None):
    """One-piece machined shell. materials: 0 satin, 1 polished edge, 2 recess, 3 inside."""
    p = Part()
    V = S.arclen(S.resample(np.stack([SK.v, 0 * SK.v], 1), 96))
    sh = Sheet(SK, np.arange(NU) / NU * S.OVAL_LEN, V, closed_s=S.OVAL_LEN)
    q = controls(side)
    info = {}
    if side < 0:
        info['crown'] = sh.cut(q['crown'], q['v'], circle(C.CROWN_POCKET_R, 160), edge=.22, chamfer=True, depth=2.4, mats=(0, 1, 2))
        for ch, ds in (('+', 9.9), ('-', -9.9)):                                 # volume marks beside the crown
            fn, _ = engraver(ch, 2.3, .18, .09, 0, .045)
            sh.patch(q['crown'] + ds, q['v'], .85, .85, .013, lambda a, b, f=fn: f(-side * b, a))
        info['pill'] = sh.cut(q['pill'], q['v'], stadium(3.1, 1.85, 144), edge=.16, chamfer=True, depth=1.3, mats=(0, 1, 2))
        info['power'] = sh.cut(q['power'], q['v'], circle(1.95, 72), edge=.16, chamfer=True, depth=1.3, mats=(0, 1, 2))
        info['led'] = sh.cut(q['led'], q['v'], circle(.42, 32), edge=.10, depth=.9, mats=(0, 0, 2), spread=(.08, .2, .4, .7), floor_r=.05)
        info['usb'] = sh.cut(q['usb'], q['v'], stadium(3.05, 1.72, 160), edge=.28, chamfer=True, depth=6.6, mats=(0, 1, 2))
    else:
        info['pill'] = sh.cut(q['crown'], q['v'], stadium(3.1, 1.85, 144), edge=.16, chamfer=True, depth=1.3, mats=(0, 1, 2))
    for rear in (True, False):                                                 # tilt bores, both on one axis
        sh.cut(float(S.s_of_t(S.t_at_z(C.PIVOT_Z, rear))), q['v'], circle(1.86, 56), edge=.10, depth=2.6, mats=(0, 0, 2),
               axis=(0, 1.0 if rear else -1.0, 0), spread=(.08, .2, .4, .7), floor_r=.05)
    for name in ('mic_top', 'mic_low', 'mic_rear'):
        for k in (-1, 0, 1):
            info[f'{name}{k}'] = sh.cut(q[name] + k * MIC_PITCH, q['v'], circle(.38, 28), edge=.09, depth=1.5, mats=(0, 0, 2),
                                        spread=(.06, .14, .24), floor_r=.05, n_edge=5)
    sh.into(p, 0)
    r, w, g = C.RIM_RHO, C.RIM_W, C.DECK_W
    c = .32
    ring(p, [(-1.90, .85), (-1.45, 1.30)], 1)                                    # rear edge, polished
    ring(p, [(-3.1, .85), (-1.90, .85)], 2)
    ring(p, [(r + c, w), (r, w - c)], 1)                                         # rim edge, polished
    ring(p, S.resample(S.rounded([(r, w - c), (r, g), (r - 7, g)], (0, .7, 0), 10), 40), 2)
    disc(p, r - 7, g, True, 2)
    # inside
    ins = S.resample(S.rounded([(-C.SHELL_T - 6 - 5, g - C.SHELL_T), (-C.SHELL_T - 2.2, g - C.SHELL_T),
                                (-3.1, 9.0), (-3.1, .85)], (0, 5.0, 5.0, 0), 16), 60)
    ring(p, ins, 3)
    if side < 0:                                                                # the USB-C pocket passes through the wall
        F, V = p.F[-1], p.V[-1]
        c = V[F - (p.nv - len(V))].mean(1)
        gone = (c[:, 2] < -40) & (np.hypot(np.maximum(np.abs(c[:, 1]) - 3.05, 0), c[:, 0] - C.YOKE_W) < 2.0)
        k = np.repeat(~gone, 4)
        p.nl -= int(gone.sum()) * 4
        p.F[-1], p.N[-1], p.UV[-1], p.M[-1] = F[~gone], p.N[-1][k], p.UV[-1][k], p.M[-1][~gone]
    disc(p, -C.SHELL_T - 11, g - C.SHELL_T, False, 3)
    p.transform(to_world(side), flip=side < 0)
    return p, info


def faceplate(side, word='AUREL'):
    """Floating plate. materials: 0 turned face, 1 polished edge, 2 rear, 3 engraving field."""
    p = Part()
    nu = NU
    t = S.t_even(nu)
    c0, n0 = S.oval(t), S.oval_n(t)
    R = S.FACE_RHO
    off = [C.FACE_CH, C.FACE_CH + .12, C.FACE_CH + .35, C.FACE_CH + .8, 1.9, 3.0, 4.4, 6.0, 7.8]
    rings = [c0 + n0 * (R - o) for o in off]
    rings += [rings[-1] * k for k in np.linspace(1, 0, 22)[1:]]
    Q = np.stack(rings, 1)                                                        # (nu, m, 2)
    surf = lambda y, z: np.stack([S.face_w(y, z), y, z], -1)
    P, N = surf(Q[..., 0], Q[..., 1]), S.face_n(Q[..., 0], Q[..., 1])
    keep = np.ones((nu, Q.shape[1] - 1), bool)
    # wordmark field, lower third
    yc, zc = 0.0, -25.5
    hgt = 2.15
    fn, width = engraver(word, hgt, .235, .15, tracking=.62, mirror=side < 0)
    hy, hz = width / 2 + .5, hgt / 2 + .45
    y, z = Q[..., 0], Q[..., 1]
    ins = (np.abs(y - yc) < hy + .5) & (np.abs(z - zc) < hz + .5)
    ii, jj = np.nonzero(ins)
    i0, i1, j0, j1 = ii.min() - 2, ii.max() + 2, jj.min() - 1, jj.max() + 2
    keep[i0:i1, j0:j1] = False
    F = grid_faces(nu, Q.shape[1], cu=True)
    # block boundary, counter-clockwise in (y, z)
    loop = [(i, j0) for i in range(i0, i1)] + [(i1, j) for j in range(j0, j1)] + \
           [(i, j1) for i in range(i1, i0, -1)] + [(i0, j) for j in range(j1, j0, -1)]
    L = np.array([Q[i % nu, j] for i, j in loop])
    ar = np.sum(L[:, 0] * np.roll(L[:, 1], -1) - L[:, 1] * np.roll(L[:, 0], -1))
    if ar < 0:
        L = L[::-1]
    uvp = lambda q: q * .1
    p.add(P.reshape(-1, 3), F[keep.ravel()], N.reshape(-1, 3), uvp(Q.reshape(-1, 2)), 0, {'engrave': 0.0})
    step = .02
    a, b = np.linspace(-hy, hy, int(2 * hy / step) + 1), np.linspace(-hz, hz, int(2 * hz / step) + 1)
    A, B = np.meshgrid(a, b, indexing='ij')
    h, mask = fn(A.ravel(), B.ravel())
    yy, zz = yc + A.ravel(), zc + B.ravel()
    Pp, Nn = surf(yy, zz), S.face_n(yy, zz)
    D = (Pp + Nn * h[:, None]).reshape(*A.shape, 3)
    G = grid_normals(D)
    flat = (np.abs(h) < 1e-7).reshape(A.shape)
    G[flat] = Nn.reshape(*A.shape, 3)[flat]
    p.add(D.reshape(-1, 3), grid_faces(*A.shape), G.reshape(-1, 3), uvp(np.stack([yy, zz], 1)), 0, {'engrave': mask})
    na, nb = A.shape
    e = [(i, 0) for i in range(na - 1)] + [(na - 1, j) for j in range(nb - 1)] + \
        [(i, nb - 1) for i in range(na - 1, 0, -1)] + [(0, j) for j in range(nb - 1, 0, -1)]
    rim = np.array([(yc + a[i], zc + b[j]) for i, j in e])
    T = bridge(L, rim, (yc, zc))
    X = np.concatenate([L, rim])
    p.add(surf(X[:, 0], X[:, 1]), T, S.face_n(X[:, 0], X[:, 1]), uvp(X), 0, {'engrave': 0.0})
    # edge, side wall, rear
    w = C.RIM_W
    ring(p, [(R, w - C.FACE_CH), (R - C.FACE_CH, w)], 1, nu)
    ring(p, [(R - .25, w - C.FACE_T), (R, w - C.FACE_T + .25), (R, w - C.FACE_CH)], 1, nu)
    disc(p, R - .25, w - C.FACE_T, False, 2, nu)
    p.transform(to_world(side), flip=side < 0)
    return p


def standoffs(side):
    """Hidden supports that carry the faceplate: four posts on a shallow spider."""
    p = Part()
    a = np.arange(48) / 48 * 2 * np.pi
    for y, z in ((-15, 24), (15, 24), (-15, -20), (15, -20)):
        prof = [(3.4, C.DECK_W + .03), (3.4, C.DECK_W + .5), (2.1, C.DECK_W + .9), (2.1, C.RIM_W - C.FACE_T - .03)]
        for k in range(3):
            q = np.array(prof[k:k + 2])
            P = np.stack([np.broadcast_to(q[None, :, 1], (48, 2)), y + np.cos(a)[:, None] * q[None, :, 0], z + np.sin(a)[:, None] * q[None, :, 0]], -1)
            p.grid(P, cu=True)
    p.transform(to_world(side), flip=side < 0)
    return p
