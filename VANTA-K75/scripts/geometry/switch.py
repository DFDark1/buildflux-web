"""Original VANTA linear Hall effect switch, MX footprint, contactless.

Origin: switch axis on the plate top face; h follows the keystroke axis.
The magnet rides in the stem, 4.55 mm above the sensor at rest and 0.75 mm at
full travel. There are no electrical contacts anywhere in the switch.
Every moving part is a separate mesh: stem + magnet translate, spring scales.
"""
import math
import numpy as np
import config as C
from geometry.keycaps import _ring, CROSS
from geometry.meshlib import (Mesh, IDENT, circle, rounded_poly, rrect, wall, profile, skin,
                              runs_start, runs_end, triangulate)

CAVITY_FLOOR = -3.0
WELL_FLOOR = -3.25
CEILING = 5.5
LED_Y = -4.9
MALE = .955                 # stem cross relative to the keycap socket
MAGNET = dict(r=1.5, h0=0.6, h1=4.0)
SPRING = dict(r=2.95, wire=0.17, h0=CAVITY_FLOOR, h1=6.05, coils=9.5)


def _box(M, cx, cy, w, d, h1, h0, top=None, bot=None, r=.12, mat=0):
    M.prism(rrect(w, d, r, 2, cx, cy), h1, h0, top, bot, mat=mat, seg=2)


def _wedge(M, x0, x1, pts, axis='y', mat=0):
    """Extrude a small (offset, height) polygon between x0 and x1."""
    P = np.asarray(pts, float)
    if np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1]) < 0:
        P = P[::-1]
    if axis == 'y':
        emb, nrm = (lambda s, Q: np.column_stack([np.full(len(Q), s), Q])), (lambda n: (0.0, n[0], n[1]))
    else:
        emb, nrm = (lambda s, Q: np.column_stack([Q[:, 0], np.full(len(Q), s), Q[:, 1]])), (lambda n: (n[0], 0.0, n[1]))
    for i in range(len(P)):
        a, b = P[i], P[(i + 1) % len(P)]
        n = np.array([(b - a)[1], -(b - a)[0]]); n /= np.linalg.norm(n)
        M.add(np.vstack([emb(x0, np.array([a, b])), emb(x1, np.array([b, a]))]), [nrm(n)] * 4, [(0, 1, 2, 3)], mat)
    Q, tri = triangulate(P)
    for s, sg in ((x0, -1.0), (x1, 1.0)):
        M.add(emb(s, Q), np.tile((sg, 0, 0) if axis == 'y' else (0, sg, 0), (len(Q), 1)), tri, mat)


def lower_housing():
    M = Mesh()
    # flange above the plate, notched for clips and for a removal tool
    a, n1, dp = 7.8, 2.6, .55
    pts = [(-a, -a), (-n1, -a), (-n1, -a + dp), (n1, -a + dp), (n1, -a), (a, -a),
           (a, -n1), (a - dp, -n1), (a - dp, n1), (a, n1), (a, a),
           (n1, a), (n1, a - dp), (-n1, a - dp), (-n1, a), (-a, a),
           (-a, n1), (-a + dp, n1), (-a + dp, -n1), (-a, -n1)]
    rad = [.8, .2, .2, .2, .2, .8, .2, .2, .2, .2] * 2
    fl = rounded_poly(pts, rad, 4)
    fr = wall(1.0, 0, ('c', .13, .04), None, 1, 2)
    M.loft(fl, fr)
    body = rrect(13.9, 13.9, 1.08, 6)
    M.fill(fl.at(0), [body.at(0)], IDENT, 0, -1)
    br = profile([(0, 0), (0, -3.1), (-.55, -4.9), (-1.0, -4.9)], [0, .4, .25, 0], 1, 3)
    M.loft(body, br)
    inner = rrect(12.1, 12.1, .6, 4)
    ir = wall(1.0, CAVITY_FLOOR, ('c', .15, .04), None, -1, 2)
    M.fill(fl.at(runs_start(fr)), [inner.at(runs_start(ir))], IDENT, 1.0, 1)
    M.loft(inner, ir)
    # underside: sensor pocket, LED window
    sensor, led = rrect(4.0, 3.4, .3, 3, 0, .1), rrect(3.9, 3.3, .3, 3, 0, LED_Y)
    M.fill(body.at(runs_end(br)), [sensor.at(0), led.at(0)], IDENT, -4.9, -1)
    M.loft(sensor, wall(-3.65, -4.9, None, None, -1)); M.fill(sensor.at(0), (), IDENT, -3.65, -1)
    M.loft(led, wall(CAVITY_FLOOR, -4.9, None, None, -1))
    # cavity floor with central guide tower
    tw, bore = circle(2.5, 40), circle(2.075, 40)
    M.fill(inner.at(0), [tw.at(0), led.at(0)], IDENT, CAVITY_FLOOR, 1)
    tr, bo = wall(1.0, CAVITY_FLOOR, ('f', .12), None, 1, 2), wall(1.0, WELL_FLOOR, ('c', .15, .04), None, -1, 2)
    M.loft(tw, tr); M.loft(bore, bo)
    M.fill(tw.at(runs_start(tr)), [bore.at(runs_start(bo))], IDENT, 1.0, 1)
    M.fill(bore.at(0), (), IDENT, WELL_FLOOR, 1)
    # stem guide rails
    for sx in (-1, 1):
        for sy in (-1, 1):
            _box(M, sx * 5.35, sy * 1.85, 1.1, .7, .9, CAVITY_FLOOR - .05, ('f', .1))
    # latch arms that hold the upper housing
    for sx in (-1, 1):
        for sy in (-1, 1):
            y = sy * 4.6
            prof = [(sx * 7.22, .9), (sx * 7.22, 2.9), (sx * 7.0, 3.25), (sx * 6.72, 3.25), (sx * 6.51, 2.95), (sx * 6.86, 2.5), (sx * 6.86, .9)]
            _wedge(M, y - 1.05, y + 1.05, [(p[0], p[1]) for p in prof], axis='x')
    # plate snap wedges, front and back
    for sy in (-1, 1):
        _wedge(M, -2.2, 2.2, [(sy * 6.9, -1.56), (sy * 7.32, -1.62), (sy * 7.32, -1.85), (sy * 6.9, -2.9)], axis='y')
    # locating pegs
    for sx in (-1, 1):
        M.prism(circle(.85, 24, sx * 5.08), -4.85, -6.9, None, ('c', .3, .06), caps=(False, True), seg=2)
    return M


def upper_housing():
    """Translucent polycarbonate shell with real wall thickness."""
    M = Mesh()
    ring = lambda w, d, r: _ring(w, d, r, 0.0, 6, 6, 12)
    A, An = ring(13.6, 14.0, 1.0)
    B, Bn = ring(10.4, 11.6, 1.3)
    z3 = lambda P, z: np.column_stack([P, np.full(len(P), z)])
    rings = [z3(A - .12 * An, 1.02), z3(A - .03 * An, 1.05), z3(A, 1.14), z3(A, 1.6), z3(A, 2.0)]
    for f, z in ((.012, 2.18), (.045, 2.38), (.11, 2.64), (.3, 3.35), (.5, 4.1), (.7, 4.85), (.88, 5.52), (.97, 5.86), (1, 5.98)):
        rings.append(z3(A + (B - A) * f, z))
    for a in np.linspace(0, math.pi / 2, 6)[1:]:
        rings.append(z3(B - .5 * (1 - math.cos(a)) * Bn, 5.98 + .62 * math.sin(a)))
    ref = np.zeros((len(rings), len(A), 3)); ref[..., :2] = An[None]; ref[..., 2] = .3
    skin(M, rings, ref)
    top = B - .5 * Bn
    op = rrect(7.45, 7.45, 1.05, 6)
    wr = wall(6.6, CEILING, ('c', .16, .05), None, -1, 2)
    M.fill(top, [op.at(runs_start(wr))], IDENT, 6.6, 1)
    M.loft(op, wr)
    Ia, In = ring(11.9, 12.2, .8)
    Ib, _ = ring(8.9, 10.1, 1.0)
    skin(M, [z3(Ia, 1.02), z3(Ia, 2.1), z3(Ia + (Ib - Ia) * .08, 2.6), z3(Ia + (Ib - Ia) * .5, 4.05), z3(Ia + (Ib - Ia) * .93, 5.3), z3(Ib, CEILING)],
         np.dstack([np.tile(-In[None], (6, 1, 1)), np.full((6, len(In)), -.2)]))
    # light guide above the LED, one piece with the roof
    lens = rrect(4.4, 1.3, .62, 6, 0, -4.35)
    lr = wall(CEILING, -1.2, None, ('f', .55), 1, 5)
    M.fill(Ib, [op.at(0), lens.at(0)], IDENT, CEILING, -1)
    M.loft(lens, lr)
    M.fill(lens.at(runs_end(lr)), (), IDENT, -1.2, -1)
    M.fill(A - .12 * An, [Ia], IDENT, 1.02, -1)
    # moulded wordmark on the rear shoulder
    from geometry.housing import wordmark_loops
    loops, w = wordmark_loops(.27, .07)
    for l in loops:
        M.prism(l.moved(-w / 2, 4.12), 6.67, 6.58, ('c', .015, .004), caps=(True, False), seg=1)
    return M


def stem():
    """Burnt-orange POM slider: MX cross in a square dust collar."""
    M = Mesh()
    male = [(x * MALE, y * MALE) for x, y in CROSS]
    cross = rounded_poly(male, .17, 4)
    M.prism(cross, C.STEM_TOP, 6.35, ('c', .13, .04), None, caps=(True, False), seg=2)
    co, ci = rrect(6.9, 6.9, .95, 6), rrect(5.9, 5.9, .55, 6)
    o, i = wall(9.6, CEILING - .05, ('f', .14), None, 1, 3), wall(9.6, 6.35, ('f', .10), None, -1, 3)
    M.loft(co, o); M.loft(ci, i)
    M.fill(co.at(runs_start(o)), [ci.at(runs_start(i))], IDENT, 9.6, 1)
    M.fill(ci.at(0), [cross.at(0)], IDENT, 6.35, 1)
    # retaining shoulder and hollow underside
    sh = rrect(9.0, 7.3, .7, 5)
    s = wall(CEILING - .05, 2.6, ('c', .13, .03), ('c', .2, .05), 1, 2)
    rec, pole = circle(3.28, 40), circle(1.975, 40)
    M.loft(sh, s)
    M.fill(sh.at(runs_start(s)), [co.at(0)], IDENT, CEILING - .05, 1)
    M.fill(sh.at(runs_end(s)), [rec.at(0)], IDENT, 2.6, -1)
    M.loft(rec, wall(6.08, 2.6, None, None, -1))
    M.fill(rec.at(0), [pole.at(0)], IDENT, 6.08, -1)
    mb = circle(MAGNET["r"] + .02, 36)
    p, b = wall(6.08, 1.6, None, ('c', .18, .05), 1, 2), wall(4.05, 1.6, None, ('c', .1, .03), -1, 2)
    M.loft(pole, p); M.loft(mb, b)
    M.fill(pole.at(runs_end(p)), [mb.at(runs_end(b))], IDENT, 1.6, -1)
    M.fill(mb.at(0), (), IDENT, 4.05, -1)
    # slider legs running between the housing rails
    for sx in (-1, 1):
        _box(M, sx * 5.0, 0, 1.25, 2.7, 2.95, .85, ('f', .15), ('f', .3), r=.32)
    return M


def magnet():
    return Mesh().prism(circle(MAGNET["r"], 40), MAGNET["h1"], MAGNET["h0"], ('f', .16), ('f', .16), seg=4)


def spring():
    """Closed-end compression spring. Origin at its seat, so it can be scaled."""
    S = SPRING
    H = (S["h1"] - S["h0"]) - 2 * S["wire"]
    n = int(S["coils"] * 36)
    t = np.linspace(0, 1, n + 1)
    e = .115                                # dead coil fraction at each end
    p = S["wire"] * 2 * 1.02 / (1 / S["coils"])   # height gained per unit t at closed pitch
    z = np.where(t < e, p * t, np.where(t > 1 - e, H - p * (1 - t), 0))
    mid = (t >= e) & (t <= 1 - e)
    q = (t[mid] - e) / (1 - 2 * e)
    z[mid] = p * e + (H - 2 * p * e) * (q + .04 * np.sin(2 * math.pi * q) * -1)
    a = 2 * math.pi * S["coils"] * t
    path = np.column_stack([S["r"] * np.cos(a), S["r"] * np.sin(a), z + S["wire"]])
    return Mesh().tube(path, S["wire"], 10)


def sensor():
    """SOT-23 linear Hall sensor. Origin on the PCB. 0 body, 1 leads, 2 marking."""
    M = Mesh()
    b = rrect(2.9, 1.3, .22, 3)
    r = profile([(-.1, 1.05), (-.05, 1.05), (0, .6), (0, .5), (-.05, .1), (-.2, .1)], [0, .04, 0, 0, .03, 0], 1, 2)
    M.loft(b, r)
    M.fill(b.at(-.1), (), IDENT, 1.05, 1); M.fill(b.at(-.2), (), IDENT, .1, -1)
    for x, s in ((-.95, -1), (.95, -1), (0, 1)):
        pts = [(s * .6, .62), (s * .88, .62), (s * .95, .52), (s * .95, .14), (s * 1.2, .14), (s * 1.2, 0), (s * .82, 0), (s * .82, .46), (s * .78, .5), (s * .6, .5)]
        _lead(M, x, pts)
    M.prism(circle(.13, 14, -1.1, -.38), 1.056, 1.04, mat=2, caps=(True, False))
    return M


def _lead(M, x, pts, w=.4, mat=1):
    P = np.asarray(pts, float)
    if np.sum(P[:, 0] * np.roll(P[:, 1], -1) - np.roll(P[:, 0], -1) * P[:, 1]) < 0:
        P = P[::-1]
    Q, tri = triangulate(P)
    for s in (-1, 1):
        M.add(np.column_stack([np.full(len(Q), x + s * w / 2), Q]), np.tile([s, 0, 0.0], (len(Q), 1)), tri, mat)
    for i in range(len(P)):
        a, b = P[i], P[(i + 1) % len(P)]
        n = np.array([(b - a)[1], -(b - a)[0]]); n /= np.linalg.norm(n)
        M.add([(x - w / 2, *a), (x + w / 2, *a), (x + w / 2, *b), (x - w / 2, *b)], [(0, *n)] * 4, [(0, 1, 2, 3)], mat)


def led():
    """Top-emitting RGB LED. 0 body, 1 lens, 2 pads."""
    M = Mesh()
    b, w = rrect(3.3, 2.8, .2, 2), circle(1.15, 28)
    M.prism(b, .85, .05, ('c', .06, .02), None, [(w, ('c', .1, .03), None)], seg=1)
    M.fill(w.at(0), (), IDENT, .72, 1, 1)
    for sx in (-1, 1):
        for sy in (-1, 1):
            M.prism(rrect(.55, .8, .05, 1, sx * 1.62, sy * .8), .16, 0, mat=2, caps=(True, False), seg=1)
    return M
