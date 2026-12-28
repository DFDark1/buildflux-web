"""Ear cushion: leather cover solved as a sheet over foam, plus seam, stitches and inner parts.

Surface address: i around the outline (closed, 0 = rear), j across the cover from the fold
edge at the outer seam, over the contact surface, to the inner seam at the lining.
CUP frame (w, y, z); the cushion occupies w < 0.

The cover is a sheet with slightly too much material near its seams, exactly like a flat
hide pulled over a ring. A position-based solver lets that surplus buckle over the foam:
wrinkles appear where leather is compressed, run across the direction of compression and
fade into the taut contact surface. Nothing about their spacing is prescribed.
"""
import hashlib
import inspect
import os
import numpy as np
import config as C
from . import shapes as S
from .meshlib import Part, grid_normals, to_world, unit

NU, NV = 832, 160
STITCH_AT = 2.25                # stitch line, mm from the fold edge
STITCH_PITCH = 3.05
CACHE = os.path.join(C.ROOT, 'assets', 'cache')

# section control points (rho, w), fold edge -> crest -> inner seam
SECT = np.array([(-2.35, -3.15), (-1.55, -3.75), (-.55, -5.0), (.85, -7.2), (1.6, -10.8), (1.5, -15.2), (.45, -19.4),
                 (-2.1, -22.4), (-6.2, -23.75), (-10.9, -23.8), (-15.2, -23.0), (-18.3, -20.6), (-20.1, -16.6),
                 (-20.95, -11.6), (-20.7, -7.4), (-19.5, -4.9)])
_sec = S.resample(S.bspline(SECT, 4000, 3), 3000)
SEC_LEN = float(S.arclen(_sec)[-1])


def thickness(t):
    """Depth scale around the outline: thicker behind the ear, plus slow natural variation."""
    return 1 + C.CUSHION_WEDGE / C.CUSHION_T * np.cos(t) + .007 * np.sin(2 * t + .7) + .004 * np.sin(3 * t + 2.1)


def stitch_count():
    return int(round((S.OVAL_LEN - 2 * np.pi * .9) / STITCH_PITCH))


def base(nu=NU, nv=NV):
    """Foam surface P[nu, nv, 3], arc length d across (mm) and outline parameter t."""
    d = np.linspace(0, SEC_LEN, nv)
    sec = np.stack([np.interp(d, S.arclen(_sec), _sec[:, k]) for k in (0, 1)], 1)
    T = np.gradient(sec, d, axis=0)
    nrm = unit(np.stack([-T[:, 1], T[:, 0]], 1))              # points away from the foam
    # the stitch line pulls the cover down into the foam
    sec = sec - nrm * (.40 * np.exp(-((d - STITCH_AT) / .66) ** 2))[:, None]
    t = S.t_even(nu)
    c, n = S.oval(t), S.oval_n(t)
    k = thickness(t)[:, None]
    w = sec[None, :, 1]
    deep = np.clip((-w - 3.6) / (C.CUSHION_T - 3.6), 0, None)
    w = np.broadcast_to(w - (k - 1) * C.CUSHION_T * deep, (nu, nv))
    rho = np.broadcast_to(sec[None, :, 0], (nu, nv))
    return np.concatenate([w[..., None], c[:, None] + n[:, None] * rho[..., None]], -1), d, t


def outward(P):
    """Unit normals pointing out of the foam."""
    G = grid_normals(P, cu=True)
    c = P.mean(1, keepdims=True)
    return -G if ((P - c) * G).sum() < 0 else G


def pnoise(rng, x, per, scale, octaves=3):
    """Smooth periodic noise in x (period per) with feature size scale, about -1..1."""
    out, amp = np.zeros_like(x, float), 1.0
    for _ in range(octaves):
        n = max(int(round(per / scale)), 3)
        v = rng.uniform(-1, 1, n)
        u = (x / per % 1) * n
        i = u.astype(int) % n
        f = u - np.floor(u)
        f = f * f * f * (f * (6 * f - 15) + 10)
        out += amp * (v[i] * (1 - f) + v[(i + 1) % n] * f)
        amp *= .55; scale *= .5
    return out


def _resize(A, nu, nv):
    """Periodic (axis 0) / clamped (axis 1) Catmull-Rom resampling."""
    def cr(p0, p1, p2, p3, t):
        return p1 + .5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)))
    m, n = A.shape[:2]
    u = np.arange(nu) / nu * m
    i = u.astype(int); f = (u - i).reshape(-1, *([1] * (A.ndim - 1)))
    A = cr(A[(i - 1) % m], A[i % m], A[(i + 1) % m], A[(i + 2) % m], f)
    v = np.linspace(0, n - 1, nv)
    j = np.minimum(v.astype(int), n - 2); f = (v - j).reshape(1, -1, *([1] * (A.ndim - 2)))
    return cr(A[:, np.maximum(j - 1, 0)], A[:, j], A[:, j + 1], A[:, np.minimum(j + 2, n - 1)], f)


def solve(seed, levels=((208, 40, 260), (416, 80, 260), (NU, NV, 240)), log=False):
    """Relax the leather sheet. Returns positions (NU, NV, 3)."""
    rng = np.random.default_rng(seed)
    st = np.random.default_rng(seed + 1000).bit_generator.state
    X = None
    for nu, nv, iters in levels:
        B, d, t = base(nu, nv)
        N = outward(B)
        u = np.arange(nu) / nu * S.OVAL_LEN
        r2 = np.random.default_rng(); r2.bit_generator.state = st            # same material on every level
        var = lambda sc: pnoise(r2, u, S.OVAL_LEN, sc)[:, None]
        # hand-poured foam is never flat: broad, shallow swells under the contact face
        x = np.linspace(0, 1, nv)[None]
        face = S.smooth(.12, .34, x) * (1 - S.smooth(.74, .94, x))
        swell = sum(a * pnoise(r2, (u[:, None] + sh * x * 60) % S.OVAL_LEN, S.OVAL_LEN, sc, 1) * np.cos(np.pi * k * x + ph)
                    for a, sc, sh, k, ph in ((.16, 34, .7, 1.4, .3), (.12, 21, -1.1, 2.2, 1.1), (.07, 13, 1.6, 3.1, 2.0)))
        B = B + N * (face * swell)[..., None]
        B, N = B.astype(np.float32), N.astype(np.float32)
        din = SEC_LEN - d
        # surplus material around the ring (fraction of length)
        eo = .088 * np.exp(-(np.maximum(d - STITCH_AT, 0) / 5.2) ** 1.25) * (1 + .55 * var(34) + .25 * var(9))
        eo = eo * (.30 + .70 * S.smooth(STITCH_AT + .2, STITCH_AT + 2.6, d))    # the hem is stitched flat
        ei = .080 * np.exp(-(np.maximum(din - .8, 0) / 8.5) ** 1.4) * (1 + .50 * var(30) + .30 * var(8))
        mid = .010 * (1 + .8 * var(40))
        eu = np.clip(eo + ei + mid, 0, .15) * np.ones((nu, nv))
        ev = (.004 + .010 * np.exp(-(d / 7) ** 2) + .010 * np.exp(-(din / 9) ** 2))[None] * (1 + .6 * var(22))
        nxt = (np.arange(nu) + 1) % nu
        n2 = (np.arange(nu) + 2) % nu
        ln = lambda a, b: np.linalg.norm(a - b, axis=-1, keepdims=True).astype(np.float32)
        Lu = ln(B[nxt], B) * (1 + eu[..., None]).astype(np.float32)
        Lv = ln(B[:, 1:], B[:, :-1]) * (1 + ev[:, 1:, None] + 0 * eu[:, 1:, None]).astype(np.float32)
        D1 = np.sqrt((Lu[:, :-1] ** 2 + Lv ** 2)); D2 = D1
        Bu = Lu + Lu[nxt]
        Bv = Lv[:, 1:] + Lv[:, :-1]
        if X is None:
            h = sum(a * pnoise(rng, u[:, None] + 7.3 * np.sin(d[None] * .13 + k), S.OVAL_LEN, sc, 2)
                    for k, (a, sc) in enumerate(((.05, 9), (.05, 5), (.04, 3))))
            X = (B + N * h[..., None]).astype(np.float32)
        else:
            X = _resize(X, nu, nv).astype(np.float32)
        # clamped rows: fold edge, stitch line, inner seam
        q = np.arange(nu) / nu * stitch_count()
        dip = .13 * (np.cos(np.pi * q) ** 8)                              # needle holes pull deeper
        js = int(round(STITCH_AT / SEC_LEN * (nv - 1)))
        pin = {0: B[:, 0], js: B[:, js] - N[:, js] * dip[:, None].astype(np.float32), nv - 1: B[:, -1]}
        ev_, od = np.arange(0, nu, 2), np.arange(1, nu, 2)
        q0 = np.nonzero(np.arange(nu) % 4 < 2)[0]; q1 = np.nonzero(np.arange(nu) % 4 >= 2)[0]
        # solver stiffness is scaled so every level behaves alike
        fine = nv / 160
        kf_out, kf_in = np.float32(.010), np.float32(.10)
        push = np.float32(.0016)

        def proj(a, b, L, ks, kc):
            v = b - a
            l = np.sqrt((v * v).sum(-1, keepdims=True))
            e = l - L
            return v * (e * np.where(e > 0, ks, kc) / np.maximum(l, 1e-6) * .5).astype(np.float32)
        for it in range(iters):
            for ix in (ev_, od):
                jx = nxt[ix]
                c = proj(X[ix], X[jx], Lu[ix], .9, .62); X[ix] += c; X[jx] -= c
            for a in (0, 1):
                m = X[:, a::2][:, :X[:, a + 1::2].shape[1]]
                w = X[:, a + 1::2]
                c = proj(m, w, Lv[:, a::2][:, :w.shape[1]], .9, .5); m += c; w -= c
            for ix in (ev_, od):
                jx = nxt[ix]
                c = proj(X[ix][:, :-1], X[jx][:, 1:], D1[ix], .25, .25)
                Y = X[ix]; Y[:, :-1] += c; X[ix] = Y; Y = X[jx]; Y[:, 1:] -= c; X[jx] = Y
                c = proj(X[ix][:, 1:], X[jx][:, :-1], D2[ix], .25, .25)
                Y = X[ix]; Y[:, 1:] += c; X[ix] = Y; Y = X[jx]; Y[:, :-1] -= c; X[jx] = Y
            kb = .10 + .16 * fine
            for ix in (q0, q1):
                jx = n2[ix]
                c = proj(X[ix], X[jx], Bu[ix], 0, kb); X[ix] += c; X[jx] -= c
            for g in (0, 1):
                j = np.nonzero(np.arange(nv - 2) % 4 // 2 == g)[0]
                c = proj(X[:, j], X[:, j + 2], Bv[:, j], 0, kb); X[:, j] += c; X[:, j + 2] -= c
            h = ((X - B) * N).sum(-1, keepdims=True)
            X += N * (push - h * np.where(h > 0, kf_out, kf_in)) + (B - X + N * h) * np.float32(.012)
            for j, v in pin.items():
                X[:, j] = v
        if log:
            h = ((X - B) * N).sum(-1)
            print(f'  level {nu}x{nv}: relief {h.min():+.2f} .. {h.max():+.2f} mm, rms {h.std():.3f}')
    return X.astype(float)


def cover(side, log=False):
    """Solved cover for one side, cached by the source of the solver."""
    os.makedirs(CACHE, exist_ok=True)
    src = ''.join(inspect.getsource(f) for f in (solve, base, thickness, pnoise, _resize)) + repr((SECT.tolist(), NU, NV, STITCH_AT, STITCH_PITCH, C.CUSHION_WEDGE, C.CUSHION_T, C.CUP_A, C.CUP_B, C.CUP_C))
    tag = hashlib.sha1(src.encode()).hexdigest()[:10]
    f = os.path.join(CACHE, f'leather_{"L" if side > 0 else "R"}_{tag}.npz')
    if os.path.exists(f):
        return np.load(f)['X'].astype(float)
    X = solve(11 if side > 0 else 29, log=log)
    np.savez_compressed(f, X=X.astype(np.float32))
    return X


def leather(side):
    """Leather cover mesh (add a level of subdivision when rendering)."""
    X = cover(side)
    G = grid_normals(X, cu=True)
    flip = bool(((X - X.mean(1, keepdims=True)) * G).sum() < 0)
    d = np.linspace(0, SEC_LEN, NV)
    U = np.arange(NU + 1) / NU * S.OVAL_LEN
    B, _, _ = base()
    h = ((X - B) * outward(B)).sum(-1)
    p = Part()
    p.grid(X, cu=True, flip=flip, uv=(U * .1, d * .1),
           attrs={'seam': np.broadcast_to(np.minimum(d, SEC_LEN - d) , (NU, NV)), 'relief': h})
    p.transform(to_world(side), flip=side < 0)
    return p


def skirt(side):
    """Narrow leather binding between the seam and the mounting plate."""
    p = Part()
    prof = S.resample(S.bspline([(-2.55, -3.45), (-1.75, -3.25), (-1.25, -2.4), (-1.35, -1.5), (-2.0, -1.02), (-3.4, -.95)], 400), 26)
    t = S.t_even(416)
    c, n = S.oval(t), S.oval_n(t)
    rng = np.random.default_rng(5 if side > 0 else 6)
    u = np.arange(416) / 416 * S.OVAL_LEN
    wob = .035 * pnoise(rng, u, S.OVAL_LEN, 7) + .02 * pnoise(rng, u, S.OVAL_LEN, 3)
    r = prof[None, :, 0] + wob[:, None] * np.sin(np.linspace(0, np.pi, 26))[None]
    P = np.concatenate([np.broadcast_to(prof[None, :, 1:2], (416, 26, 1)), c[:, None] + n[:, None] * r[..., None]], -1)
    G = grid_normals(P, cu=True)
    flip = bool((G[:, 12, 1:] * n).sum() < 0)
    d = S.arclen(prof)
    p.grid(P, cu=True, flip=flip, uv=(np.arange(417) / 416 * S.OVAL_LEN * .1, 8 + d * .1), attrs={'seam': np.broadcast_to(np.minimum(d, d[-1] - d), (416, 26)), 'relief': 0.0})
    p.transform(to_world(side), flip=side < 0)
    return p


def stitches(side, ply=3, r=.122, seg=17):
    """Real three-ply lock stitches lying in the seam. One closed tube per ply and stitch."""
    X = cover(side)
    N = outward(X)
    js = STITCH_AT / SEC_LEN * (NV - 1)
    j0 = int(js); f = js - j0
    n = stitch_count()
    rng = np.random.default_rng(77 + side)
    jit = lambda s: rng.normal(0, s, n)
    at = lambda q, A: _periodic(A[:, j0] * (1 - f) + A[:, j0 + 1] * f, q)
    across = unit(X[:, j0 + 2] - X[:, j0 - 2])
    tw = np.linspace(0, 1, seg)
    # stitch ends meet in the needle holes; spacing varies by a few hundredths
    c0 = np.arange(n) + jit(.018)
    c1 = np.roll(c0, -1).copy(); c1[-1] += n
    V, F, U, off = [], [], [], 0
    k = 7                                                                    # ring segments
    ang = np.arange(k) / k * 2 * np.pi
    turns = 2.35
    for a, b, sl, hgt, ph in zip(c0, c1, jit(.03), jit(.02), rng.uniform(0, 6.28, n)):
        q = (a + (b - a) * (.035 + .93 * tw)) / n * NU
        P, M, A = at(q, X), unit(at(q, N)), unit(_periodic(across, q))
        T = unit(np.gradient(P, axis=0))
        lift = (.60 + hgt) * np.sin(np.pi * tw) ** .36 - .24                 # rises out of the hole, lies flat
        P = P + M * lift[:, None] + A * ((tw - .5) * (.24 + sl))[:, None]    # slight lock-stitch slant
        T = unit(np.gradient(P, axis=0))
        E1 = unit(np.cross(M, T)); E2 = np.cross(T, E1)
        thin = .72 + .28 * np.sin(np.pi * tw) ** .35
        for y in range(ply):
            w = ph + y * 2 * np.pi / ply + turns * 2 * np.pi * tw
            c = P + (E1 * np.cos(w)[:, None] + E2 * np.sin(w)[:, None] * .86) * (r * 1.08 * thin)[:, None]
            Tc = unit(np.gradient(c, axis=0))
            e1 = unit(np.cross(M, Tc)); e2 = np.cross(Tc, e1)
            ring = c[:, None] + (e1[:, None] * np.cos(ang)[None, :, None] + e2[:, None] * np.sin(ang)[None, :, None]) * (r * thin)[:, None, None]
            V.append(ring.reshape(-1, 3))
            i, j = np.meshgrid(np.arange(seg - 1), np.arange(k), indexing='ij')
            j2 = (j + 1) % k
            F.append(np.stack([i * k + j, i * k + j2, (i + 1) * k + j2, (i + 1) * k + j], -1).reshape(-1, 4) + off)
            U.append(np.stack([np.repeat(tw * 3 + y, k), np.tile(ang / 6.283, seg)], 1))
            off += seg * k
    V, F, U = np.concatenate(V), np.concatenate(F), np.concatenate(U)
    p = Part()
    p.add(V, F, None, U * 1.0)
    # orient outwards
    fn = p.N[0].reshape(-1, 4, 3)[:, 0]
    cen = V.reshape(-1, k, 3).mean(1).repeat(k, 0)
    if ((V[F[:, 0]] - cen[F[:, 0]]) * fn).sum() < 0:
        p.F[0] = p.F[0][:, ::-1]; p.N[0] = -p.N[0]
    p.transform(to_world(side), flip=side < 0)
    return p


def _periodic(A, q):
    """Cubic lookup in a closed list of vectors."""
    m = len(A); i = np.floor(q).astype(int); f = (q - i)[:, None]
    p0, p1, p2, p3 = A[(i - 1) % m], A[i % m], A[(i + 1) % m], A[(i + 2) % m]
    return p1 + .5 * f * (p2 - p0 + f * (2 * p0 - 5 * p1 + 4 * p2 - p3 + f * (3 * (p1 - p2) + p3 - p0)))


if __name__ == '__main__':
    import sys
    cover(int(sys.argv[1]), log=True)
