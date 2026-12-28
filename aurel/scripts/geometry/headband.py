"""Headband: tapering aluminium bow, spring core, suspended textile band and its end links.

Everything is a function of a Path, so the relaxed and the opened (worn) shape come from
the same code with identical topology. World coordinates (x, y, z).
"""
from math import comb
import numpy as np
import config as C
from . import shapes as S
from . import sdf as D
from .meshlib import Part, grid_normals, unit


def sweep(path, s, b, n):
    """Section coordinates (b across, n outward) at stations s -> world points (len(s), k, 3)."""
    P, T, N = path.at(s)
    x = P[:, None, 0] + N[:, None, 0] * n
    z = P[:, None, 1] + N[:, None, 1] * n
    return np.stack([x, np.broadcast_to(b, x.shape), z], -1)


def bow_dims(s, L):
    u = np.abs(s) / L
    W = S.lerp(C.BOW_HW_TOP, C.BOW_HW_END, S.smooth(.10, 1.0, u))
    t = S.lerp(C.BOW_T_TOP, C.BOW_T_END, S.smooth(.50, .97, u))
    ct = S.lerp(C.BOW_CROWN, 1.15, S.smooth(.45, 1.0, u))          # crown of the upper face
    cb = S.lerp(-C.BOW_CROWN, 1.05, S.smooth(.45, .95, u))         # hollow below, convex at the ends
    tip = 1 - S.smooth(.30, .74, u)
    bev = .16 + .78 * tip                                          # polished bevel, tapering to a point
    rnd = S.smooth(.76, .97, u)
    return W, t, ct, cb, bev, rnd


def bow_strips(s, L):
    """Half cross-section of the bow at stations s, from the centre of the top to the centre of the
    underside: top, upper edge, flank, lower edge, underside. Each strip maps k (0..1) to b across
    and n outward. Towards the sliders all joints are smooth; at the crown the upper edge is a facet."""
    W, t, ct, cb, bev, rnd = (v[:, None] for v in bow_dims(s, L))
    r1, r2 = np.maximum(bev, 2.3 * rnd), np.maximum(.42, 2.3 * rnd)
    top = lambda b: t / 2 - ct * (b / W) ** 2
    bot = lambda b: -t / 2 + cb * (b / W) ** 2
    b1, b2 = W - r1, W - r2
    n1, n2 = top(W) - r1, bot(W) + r2                               # ends of the flank
    m = S.smooth(.56, .80, np.abs(s) / L)[:, None]

    def corner(k, bf, nf, slope, nw):
        """From the face point (bf, nf) to the flank at nw, continuous in direction and curvature."""
        v = nf + slope * (W - bf)                                   # where the face would meet the flank
        K = [comb(5, i) * k ** i * (1 - k) ** (5 - i) for i in range(6)]
        c = (1, .62, .24)
        return (W + sum(K[i] * (bf - W) * c[i] for i in range(3)),
                v + sum(K[i] * (nf - v) * c[i] + K[5 - i] * (nw - v) * c[i] for i in range(3)))

    def upper(k):
        b, n = corner(k, b1, top(b1), -2 * ct * b1 / W ** 2, n1)
        return S.lerp(S.lerp(b1, W, k), b, m), S.lerp(S.lerp(top(b1), n1, k), n, m)
    return [lambda k: (b1 * k, top(b1 * k)), upper, lambda k: (W + 0 * k, S.lerp(n1, n2, k)),
            lambda k: corner(1 - k, b2, bot(b2), 2 * cb * b2 / W ** 2, n2), lambda k: (b2 * (1 - k), bot(b2 * (1 - k)))]


def bow(path, ns=361):
    """Main bow. The polished bevel along both upper edges tapers out like the facet on a watch
    lug; the attribute `edge` fades its finish. materials: 0 satin and bevel, 1 polished end
    chamfer, 2 end faces, 3 inner recess."""
    L = path.S
    cut = .32                                                       # end chamfer
    x = np.linspace(-1, 1, ns)
    s = (L - cut) * np.sign(x) * (np.abs(x) * .72 + .28 * (1 - (1 - np.abs(x)) ** 2.2))
    q = np.linspace(0, 1, 15)
    seg, h = [], 1e-4
    for f, k, mat in zip(bow_strips(s, L), (q ** .85, q, np.linspace(0, 1, 7), q, 1 - q[::-1] ** .85), (0, 1, 0, 0, 0)):
        (b, n), (b_, n_), (b0, n0) = f(k[None]), f(k[None] + h), f(k[None] - h)
        seg.append((b, n, b_ - b0, n_ - n0, mat))                   # position and direction along the strip
    p = Part()
    U = S.arclen(np.stack([s, 0 * s], 1)) * .1
    fade = .03 - .06 * S.smooth(.58, .74, np.abs(s) / L)
    out3 = path.at(s)[2]
    for side in (1, -1):
        for b, n, db, dn, mat in seg:
            P = sweep(path, s, side * b, n)
            N = unit(np.cross(np.gradient(P, axis=0), np.stack([out3[:, :1] * dn, side * db, out3[:, 1:] * dn], -1)))
            uv = (U, np.linspace(0, float(np.abs(np.diff(b[ns // 2])).sum() + np.abs(np.diff(n[ns // 2])).sum()), b.shape[1]) * .1 + (0 if side > 0 else 5))
            e = np.repeat(fade[:, None], b.shape[1], 1) if mat == 1 else np.full(P.shape[:2], -.3)
            p.grid(P, N=N, flip=side < 0, mat=0, uv=uv, attrs={'edge': e})
    # end faces with the slider mouth
    hx, hy = C.SLIDER_HX + .22, C.SLIDER_HY + .22
    for e, flip in ((-1, True), (1, False)):
        i = 0 if e < 0 else ns - 1
        half = [np.stack([b[i], n[i]], 1) for b, n, *_ in seg]
        R = np.concatenate([h[:-1] for h in half[:-1]] + [half[-1]])
        loop = np.concatenate([R, (R[::-1] * (-1, 1))[1:-1]])
        a = np.arctan2(loop[:, 0] / hy, loop[:, 1] / hx)
        cc, ss = np.cos(a), np.sin(a)
        mouth = np.stack([hy * np.sign(ss) * np.abs(ss) ** (2 / 3.2), hx * np.sign(cc) * np.abs(cc) ** (2 / 3.2)], 1)
        dl = np.roll(loop, -1, 0) - np.roll(loop, 1, 0)
        nl = unit(np.stack([-dl[:, 1], dl[:, 0]], 1))
        nl *= np.sign((nl * loop).sum()) or 1
        inset = loop - nl * cut
        se = np.array([e * L])
        P = np.stack([sweep(path, s[i:i + 1], loop[None, :, 0], loop[None, :, 1])[0], sweep(path, se, inset[None, :, 0], inset[None, :, 1])[0]])
        T = path.at(se)[1][0]
        out = np.array([T[0], 0, T[1]]) * e
        side3 = unit(sweep(path, se, (loop + nl)[None, :, 0], (loop + nl)[None, :, 1])[0] - sweep(path, se, loop[None, :, 0], loop[None, :, 1])[0])
        Nc = np.stack([unit(side3 + out)] * 2)
        p.grid(P, cv=True, N=Nc if not flip else -Nc, flip=flip, mat=1)
        G = np.stack([inset, inset * .985 + mouth * .015, mouth * 1.06, mouth], 0)
        P = np.stack([sweep(path, se, g[None, :, 0], g[None, :, 1])[0] for g in G])
        deep = P[-1] - out * 5.0
        N = np.broadcast_to(out, P.shape)
        p.grid(P, cv=True, N=N if not flip else -N, flip=flip, mat=2)
        Q = np.stack([P[-1], deep])
        cen = Q.mean((0, 1))
        nn = cen - Q; nn -= (nn @ out)[..., None] * out; nn = unit(nn)
        p.grid(Q, cv=True, N=nn if not flip else -nn, flip=flip, mat=3)
    return p


def spring(path, ns=241):
    """Spring-steel core, seated in the hollow under the bow."""
    p = Part()
    s = np.linspace(-C.TEXT_S - 2, C.TEXT_S + 2, ns)
    W, t, ct, cb, *_ = bow_dims(s, path.S)
    hw = S.lerp(6.2, 4.2, S.smooth(.25, .72, np.abs(s) / path.S))
    k = np.linspace(-1, 1, 13)
    b = hw[:, None] * k
    base = (-t / 2)[:, None] + cb[:, None] * (b / W[:, None]) ** 2
    low = base - .55 * (1 - np.abs(k) ** 14 * .9)
    p.grid(sweep(path, s, b, low), flip=True, uv=(s * .1, k * .6))
    for sgn in (-1, 1):
        j = 0 if sgn < 0 else -1
        e = np.stack([base[:, j] + .02, low[:, j]], 1)
        p.grid(sweep(path, s, np.repeat(b[:, j:j + 1] if j == 0 else b[:, -1:], 2, 1), e), flip=sgn > 0)
    return p


# --- suspended textile band --------------------------------------------------
def band_dims(s):
    u = np.clip(np.abs(s) / C.TEXT_S, 0, 1)
    gap = .55 + (C.TEXT_GAP - .55) * (1 - u ** 2) ** 1.35            # crescent between bow and band
    t = S.lerp(C.TEXT_T, 2.5, S.smooth(.35, 1.0, u))
    W = S.lerp(C.TEXT_HW, C.TEXT_HW_END, S.smooth(.12, 1.02, u))
    return gap, t, W


def band_section(s, q, L):
    """Closed pillow section. q in [0, 1): 0 = centre of the top, 0.5 = centre of the underside.
    Returns b, n (relative to the bow centre line)."""
    gap, t, W = band_dims(s)
    tb = bow_dims(s, L)[1]
    a = q * 2 * np.pi
    sa, ca = np.sin(a), np.cos(a)
    e = 2 / 2.55
    b = W * np.sign(sa) * np.abs(sa) ** e
    v = np.sign(ca) * np.abs(ca) ** (2 / 2.2)
    x = np.abs(b / W)
    n = np.where(v > 0, v * .30 * t, v * .70 * t)                     # flat above, full below
    sag = .55 * x ** 2 * (1 - np.clip(np.abs(s) / C.TEXT_S, 0, 1) ** 2)   # edges hug the head less
    return b, -tb / 2 - gap - .30 * t + n - sag * .6


def band_surface(path, s, q):
    """World points of the textile surface for matching arrays s, q (mm, 0..1)."""
    s, q = np.broadcast_arrays(np.asarray(s, float), np.asarray(q, float))
    b, n = band_section(s, q, path.S)
    P, T, N = path.at(s)
    return np.stack([P[..., 0] + N[..., 0] * n, b, P[..., 1] + N[..., 1] * n], -1)


BAND_END = C.TEXT_S - 3.7        # the band ends inside the clasps


def band_core(path, ns=181, nq=96, inset=.0):
    """Padded body under the weave."""
    p = Part()
    s = np.linspace(-BAND_END, BAND_END, ns)
    q = np.arange(nq) / nq
    P = band_surface(path, s[:, None], q[None])
    N = grid_normals(P, cv=True)
    c = P.mean(1, keepdims=True)
    flip = bool(((P - c) * N).sum() < 0)
    if inset:
        P = P - (N if not flip else -N) * inset
    p.grid(P, cv=True, N=N, flip=flip, uv=(s * .1, np.append(q, 1) * 6))
    return p


_clasp_cache = {}


def _clasp_field(L):
    """Flat space (u along, b across, n outwards): a thin plate that grips the band end and
    curves up to meet the bow, with two countersunk screws."""
    s0 = C.TEXT_S
    gap, t, W = (float(v[0]) for v in band_dims(np.array([s0])))
    tb = float(bow_dims(np.array([s0]), L)[1][0])
    under = -tb / 2 - gap - t                                       # underside of the band end
    hw = C.TEXT_HW_END + .95

    def f(u, b, n, parts=False):
        x = u - s0
        # underside ramps from the band thickness up to the bow
        e = S.smooth(-7.0, 9.5, x)
        low = S.lerp(under - .85, -tb / 2 - .75, e) + .22 * (b / hw) ** 2
        w = hw - .9 * S.smooth(-2, 9, x)
        plan = np.maximum(D.rbox2(x + 3.4, b, 12.8, w, 3.0), -7.0 - x)
        a_, b_ = plan, low - n
        q = np.maximum(a_, np.maximum(b_, n - (-tb / 2 + .5)))
        bev = (a_ + b_ + .46) * np.sqrt(.5)
        g = D.smax(q, bev, .08)
        for sg in (-1, 1):
            r = np.hypot(x + 2.3, b - sg * 4.0)
            g = np.maximum(g, -np.maximum(r - 1.28, n - (low + .34)))
        # mouth for the band
        g = np.maximum(g, -np.maximum(D.rbox2(b, n - (under + (t + gap) / 2), C.TEXT_HW_END + .12, (t + gap) / 2 + .1, 1.1), x + 5.2))
        return (g, bev - q) if parts else g
    f.screw = lambda: S.lerp(under - .85, -tb / 2 - .75, float(S.smooth(-7.0, 9.5, -2.3))) + .22 * (4.0 / hw) ** 2
    return f, under, hw


def clasps(path):
    """Clamp plates at both band ends. materials: 0 satin with bevel, 1 screw, 2 socket."""
    L = path.S
    if 'v' not in _clasp_cache:
        f, under, hw = _clasp_field(L)
        V, Q, N = D.polygonize(f, (C.TEXT_S - 8.2, -hw - 1, under - 3), (C.TEXT_S + 10.4, hw + 1, 0.0), .13, relax=2)
        _clasp_cache['v'] = (V, Q, N, np.clip(f(*V.T, parts=True)[1], -.3, .3), f.screw())
    V, Q, N, edge, under = _clasp_cache['v']
    p = Part()

    def bend(V, e):
        P, T, Nn = path.at(e * V[:, 0])
        return np.stack([P[:, 0] + Nn[:, 0] * V[:, 2], V[:, 1], P[:, 1] + Nn[:, 1] * V[:, 2]], -1)
    a = np.arange(40) / 40 * 2 * np.pi
    for e in (-1, 1):
        W = bend(V, e)
        G = (bend(V + N * .01, e) - W) / .01
        p.add(W, Q if e > 0 else Q[:, ::-1], unit(G), attrs={'edge': edge})
        for sg in (-1, 1):
            c = np.array([C.TEXT_S - 2.3, sg * 4.0, 0])
            n0 = under + .05
            for (r0, h0), (r1, h1), mat in (((0, .22), (.44, .22), 2), ((.44, .22), (.46, .0), 2), ((.46, 0), (1.02, .0), 1), ((1.02, 0), (1.14, .12), 1), ((1.14, .12), (1.14, .6), 1)):
                R = []
                for r, h in ((r0, h0), (r1, h1)):
                    hexa = 1.0 if r > .5 else .93 + .07 * np.cos(6 * a)
                    R.append(np.stack([c[0] + np.cos(a) * r * hexa, c[1] + np.sin(a) * r * hexa, np.full(40, n0 + h)], 1))
                R = np.stack(R)
                P = bend(R.reshape(-1, 3), e).reshape(2, 40, 3)
                nn = np.cross(R[1, 0] - R[0, 0], R[0, 1] - R[0, 0])
                rr = R[:, 0, 0] - c[0]
                want = np.array([0, 0, -1.0]) if abs(h1 - h0) < 1e-6 else (np.array([np.sign(1 if r1 >= 1 else -1), 0, 0]))
                fl = (nn @ want) < 0
                p.grid(P, cv=True, flip=bool(fl) ^ (e < 0), mat=mat)
    return p
