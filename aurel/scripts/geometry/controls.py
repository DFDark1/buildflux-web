"""Crown, buttons, USB-C, status light and microphone inserts.
Every control is built in its own frame: local z = travel / rotation axis (outwards),
local y = up the outline (s), local x completes a right-handed frame."""
import numpy as np
import config as C
from . import shapes as S
from . import sdf as D
from .earcup import SK
from .meshlib import Part, grid_faces, grid_normals, unit
from .stamp import stadium, circle, bridge
from .glyphs import text_sdf
from .yoke import lathe


def frame(info, side):
    """World-space rotation (columns x, y, z) and origin for a pocket. CUP -> mesh axes applied."""
    f = lambda v: np.array([side * v[0], v[1], v[2]])
    z = f(info['N'])
    s0, v0 = info['s'], info['v']
    a = SK(np.array([s0 - .01, s0 + .01]), np.array([v0, v0]))[0]
    y = unit(f(a[1] - a[0]))
    y = unit(y - (y @ z) * z)
    x = np.cross(y, z)
    return np.stack([x, y, z], 1), f(info['P'])


def crown(teeth=58, res=18):
    """Diamond-knurled volume crown. z = 0 is the shell surface; the pocket floor is at -2.4.
    materials: 0 knurl, 1 polished, 2 turned face, 3 shaft."""
    p = Part()
    R, top = C.CROWN_R, C.CROWN_PROUD
    n = teeth * res
    a = np.arange(n) / n * 2 * np.pi
    z = np.linspace(.10, top - .10, 132)
    A, Z = np.meshgrid(a, z, indexing='ij')
    pz = .92
    tri = lambda u: np.abs((u % 1) - .5) * 2
    g1, g2 = tri(teeth * A / (2 * np.pi) + Z / pz), tri(teeth * A / (2 * np.pi) - Z / pz)
    lim = lambda x, w: np.where(x < w, x / w * (1 - .5 * x / w) * 1.0, .5) * 2
    h = np.minimum(lim(g1, .72), lim(g2, .72))                             # truncated pyramids, eased crests
    r = R - .21 * (1 - h)
    c = .34                                                                 # the chamfers cut through the pattern
    r = np.minimum(r, R - c + (top - .10 - Z) * 1.0 + .02)
    r = np.minimum(r, R - c + (Z - .10) * 1.0 + .02)
    P = np.stack([np.cos(A) * r, np.sin(A) * r, Z], -1)
    p.grid(P, cu=True, mat=0, uv=(np.append(a, 2 * np.pi), z))
    L = lambda prof, mat, k=n: lathe(p, prof, 180, mat=mat)
    rt = R - c + .02
    L([(rt, top - .10), (rt - .10, top)], 1)
    L([(rt - .10, top), (rt - .62, top)], 1)                               # bright polished ring
    L([(rt - .62, top), (rt - .74, top - .11)], 1)
    L([(rt - .74, top - .11), (2.4, top - .19), (.6, top - .215), (0, top - .22)], 2)
    L([(R - .62, -2.15), (R - .62, -.02), ], 3)
    L([(R - .62, -.02), (rt, .10)], 1)
    L([(0, -2.15), (R - .62, -2.15)][::1], 3)
    return p


def button(kind, info, side, symbol=None):
    """Conformal key that follows the shell. materials: 0 satin top, 1 polished edge, 2 skirt.
    The outline is the pocket reduced by 0.17 mm; the top stands 0.32 mm proud."""
    Rm, O = frame(info, side)
    f = lambda P: np.stack([side * P[..., 0], P[..., 1], P[..., 2]], -1)
    loc = lambda P: (f(P) - O) @ Rm
    out = stadium(3.1, 1.85 - .17, 144) if kind == 'pill' else circle(1.95 - .17, 96)
    s0, v0 = info['s'], info['v']
    up, ch = .32, .20
    p = Part()

    def lay(o, h, tilt=None):
        q, d = out(o)
        P, N = SK(s0 + q[:, 0], v0 + q[:, 1])
        return P + N * h, N, d
    # top: rings into a dense field with the engraved symbol
    rings, norms = [], []
    offs = [-ch, -ch - .06, -ch - .16, -ch - .3]
    for o in offs:
        P, N, _ = lay(o, up)
        rings.append(P); norms.append(N)
    q_in = out(offs[-1])[0]
    hs, hv = np.abs(q_in).max(0) * (.86 if kind == 'pill' else .70)
    if kind == 'pill':
        hs, hv = 1.25, .92
    st = .022
    a, b = np.linspace(-hs, hs, int(2 * hs / st) + 1), np.linspace(-hv, hv, int(2 * hv / st) + 1)
    AA, BB = np.meshgrid(a, b, indexing='ij')
    P, N = SK(s0 + AA.ravel(), v0 + BB.ravel())
    if symbol:
        d, _ = text_sdf(symbol, 1.25, .15, 0)
        dist = d(-side * BB.ravel(), AA.ravel())                             # reads upright from behind
        m = np.clip((.028 - dist) / .056, 0, 1); m = m * m * (3 - 2 * m)
    else:
        m = np.zeros(AA.size)
    Q = (P + N * (up - .07 * m)[:, None]).reshape(*AA.shape, 3)
    G = grid_normals(Q); flat = (m == 0).reshape(AA.shape); G[flat] = N.reshape(*AA.shape, 3)[flat]
    fl = side < 0
    put = lambda V, F, Nn, mat, at=None: p.add(loc(V), F[:, ::-1] if fl else F, (f(Nn) @ Rm), None, mat, at)
    put(Q.reshape(-1, 3), grid_faces(*AA.shape), G.reshape(-1, 3), 0, {'engrave': m})
    na, nb = AA.shape
    e = [(i, 0) for i in range(na - 1)] + [(na - 1, j) for j in range(nb - 1)] + [(i, nb - 1) for i in range(na - 1, 0, -1)] + [(0, j) for j in range(nb - 1, 0, -1)]
    rim = np.array([(a[i], b[j]) for i, j in e])
    PR, NR = SK(s0 + rim[:, 0], v0 + rim[:, 1])
    T = bridge(q_in, rim, (0, 0))
    put(np.concatenate([rings[-1], PR + NR * up]), T, np.concatenate([norms[-1], NR]), 0, {'engrave': 0.0})
    M = len(q_in)
    put(np.stack(rings).reshape(-1, 3), grid_faces(len(rings), M, cv=True, flip=True), np.stack(norms).reshape(-1, 3), 0, {'engrave': 0.0})
    # polished edge and skirt
    P0, N0, d = lay(0, up - ch)
    o3 = unit(lay(.01, 0)[0] - lay(-.01, 0)[0])
    put(np.stack([P0, rings[0]]).reshape(-1, 3), grid_faces(2, M, cv=True, flip=True), np.stack([unit(N0 + o3)] * 2).reshape(-1, 3), 1, {'engrave': 0.0})
    put(np.stack([P0 - N0 * .78, P0]).reshape(-1, 3), grid_faces(2, M, cv=True, flip=True), np.stack([o3, o3]).reshape(-1, 3), 2, {'engrave': 0.0})
    return p


def _tube(p, prof2, n, half, r, mat):
    """Sweep (offset, z) profile around a stadium in the local x-y plane (long axis = y)."""
    o = stadium(half, r, n, vertical=True)
    prof2 = np.asarray(prof2, float)
    d2 = unit(np.gradient(prof2, S.arclen(prof2), axis=0))
    Q, N = [], []
    for (off, z), (a, b) in zip(prof2, d2):
        q, d = o(off)
        Q.append(np.concatenate([q, np.full((n, 1), z)], 1)); N.append(np.concatenate([d * b, np.full((n, 1), -a)], 1))
    p.add(np.stack(Q).reshape(-1, 3), grid_faces(len(Q), n, cv=True, flip=True), np.stack(N).reshape(-1, 3), None, mat)


def _box(p, c, h, mat, ch=.0):
    c, h = np.asarray(c, float), np.asarray(h, float)
    V = np.array([(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]) * h + c
    F = np.array([(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
    p.add(V, F, mat=mat, flat=True)


def usb_c():
    """Receptacle in its pocket. z = 0 is the shell surface, the opening faces +z.
    materials: 0 nickel shell, 1 tongue, 2 contacts, 3 insulator."""
    p = Part()
    n = 160
    half, r = 2.89, 1.28                       # 8.34 x 2.56 mm inside
    z0, z1 = -6.45, -.62
    _tube(p, [(.30, z0), (.30, z1 - .06)], n, half, r, 0)
    _tube(p, [(.30, z1 - .06), (.24, z1)], n, half, r, 0)
    _tube(p, [(.24, z1), (.07, z1)], n, half, r, 0)
    _tube(p, [(.07, z1), (0, z1 - .09)], n, half, r, 0)
    _tube(p, [(0, z1 - .09), (0, z0)], n, half, r, 0)
    o = stadium(half, r, n, vertical=True)(0)[0]
    R = np.stack([np.concatenate([o * k, np.full((n, 1), z0 + .7)], 1) for k in (1, .5, 0)])
    p.add(R.reshape(-1, 3), grid_faces(3, n, cv=True, flip=True), np.broadcast_to([0, 0, 1.0], (3 * n, 3)), None, 3)
    # tongue with a rounded nose, 6.69 x 0.70 mm
    tz = z1 - .55
    f = lambda x, y, z: D.smax(D.rbox2(x, y, .35, 3.345, .12), np.abs(z - (z0 + tz) / 2) - (tz - z0) / 2, .16)
    V, Q, N = D.polygonize(f, (-.6, -3.7, z0 + .3), (.6, 3.7, tz + .2), .07, relax=1)
    p.add(V, Q, N, None, 1)
    for s in (-1, 1):
        for i in range(12):
            _box(p, (s * .345, (i - 5.5) * .5, tz - 1.75), (.018, .125, 1.35), 2)
    return p


def led_lens():
    p = Part()
    lathe(p, [(.37, -.6), (.37, -.10), (.30, -.045), (.15, -.02), (0, -.015)], 40)
    return p


def mic_mesh():
    """Woven steel insert at the bottom of a microphone bore."""
    p = Part()
    lathe(p, [(.355, -.95), (.355, -.80)], 28)
    lathe(p, [(.355, -.80), (0, -.80)], 28)
    return p
