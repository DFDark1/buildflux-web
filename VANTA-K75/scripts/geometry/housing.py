"""CNC enclosure: upper and lower housing, status indicator, wordmark, USB-C,
feet, fasteners and identification plate. Millimetres throughout."""
import math
import numpy as np
import config as C
from geometry import layout as L
from geometry.meshlib import (Mesh, Loop, Frame, IDENT, DECK2WORLD, PLAN2WORLD, PLAN2DECK, at, _grid_quads,
                              circle, profile, rounded_poly, rrect, wall, runs_start, runs_end)

OUTER = rrect(C.CASE_W, C.CASE_D, C.CASE_CORNER_R, 14)
OUTER_LO = Loop(OUTER.at(-C.LOWER_STEP), OUTER.N, OUTER.edges)
CAVITY = rounded_poly([(-C.CAV_X, C.CAV_U[0]), (C.CAV_X, C.CAV_U[0]), (C.CAV_X, C.CAV_U[1]), (-C.CAV_X, C.CAV_U[1])], 2.5, 8)
TUB = rounded_poly([(-C.TUB_X, C.TUB_U[0]), (C.TUB_X, C.TUB_U[0]), (C.TUB_X, C.TUB_U[1]), (-C.TUB_X, C.TUB_U[1])], 6.0, 8)
#   underside view: x right, y' towards the front edge, h out of the case (down)
BOT = Frame((0, 0, C.BOTTOM_Z), [[1, 0, 0], [0, -1, 0], [0, 0, -1]])


def grow(loop, d):
    return Loop(loop.at(d), loop.N, loop.edges)


# ---------------------------------------------------------------- key wells --
def wells(seg=7):
    """Machined openings in the top face: five function-row windows and the
    main well, which is notched for the status indicator island."""
    g, c, r = C.U, C.WELL_CLEAR, C.WELL_R
    x0 = -C.GRID_W / 2
    out = []
    row0 = [k for k in L.KEYS if k["row"] == 0]
    groups, cur = [], [row0[0]]
    for a, b in zip(row0, row0[1:]):
        if b["start_u"] - a["start_u"] - a["width_u"] > 1e-6:
            groups.append(cur); cur = []
        cur.append(b)
    groups.append(cur)
    u = L.row_center_u(0)
    for grp in groups:
        a = x0 + grp[0]["start_u"] * g - c
        b = x0 + (grp[-1]["start_u"] + grp[-1]["width_u"]) * g + c
        out.append(rounded_poly([(a, u - g / 2 - c), (b, u - g / 2 - c), (b, u + g / 2 + c), (a, u + g / 2 + c)], r, seg))
    xa, xb = x0 - c, -x0 + c
    ua, ub = -C.GRID_D / 2 - c, L.row_center_u(1) + g / 2 + c
    xi = -x0 - g + c
    ui0, ui1 = L.row_center_u(5) + g / 2 + c, L.row_center_u(3) - g / 2 - c
    out.append(rounded_poly([(xa, ua), (xb, ua), (xb, ui0), (xi, ui0), (xi, ui1), (xb, ui1), (xb, ub), (xa, ub)],
                            [r, r, r, 2.0, 2.0, r, r, r], seg))
    island = ((xi + xb) / 2, (ui0 + ui1) / 2, xb - xi, ui1 - ui0)
    return out, island


def status_centres():
    _, (cx, cy, _, _) = wells()
    p = C.STATUS_SEG[0] + C.STATUS_DIV
    return [(cx + (i - 1) * p, cy) for i in range(3)]


# ------------------------------------------------------------------ wordmark --
def _letters(H=2.7, s=.44):
    W, a, sx = 2.9, .25, .5
    k = (W / 2 - a) / H
    yi = H - (W / 2 - sx) / k
    V = [(W / 2 - a, 0), (W / 2 + a, 0), (W, H), (W - sx, H), (W / 2, yi), (sx, H), (0, H)]
    A = [(x, H - y) for x, y in V][::-1]
    bar = [(W / 2 - .36, .46), (W / 2 + .36, .46), (W / 2 + .36, .80), (W / 2 - .36, .80)]
    w, s2, m = 2.4, .56, .62
    N = [(0, 0), (s, 0), (s, H - m), (w - s2, 0), (w, 0), (w, H), (w - s, H), (w - s, m), (s2, H), (0, H)]
    t = 2.5
    T = [(t / 2 - s / 2, 0), (t / 2 + s / 2, 0), (t / 2 + s / 2, H - s), (t, H - s), (t, H), (0, H), (0, H - s), (t / 2 - s / 2, H - s)]
    return dict(V=([V], W), A=([A, bar], W), N=([N], w), T=([T], t))


def wordmark_loops(scale=1.0, r=.07):
    """Original VANTA wordmark: open, detached-bar A and optical spacing.
    Returns loops with the baseline at 0 and the left edge at 0, and the width."""
    G = _letters()
    x, out = 0.0, []
    for ch, gap in zip("VANTA", (0.08, .72, .66, .18, 0)):
        polys, w = G[ch]
        for p in polys:
            out.append(rounded_poly([((px + x) * scale, py * scale) for px, py in p], r * scale, 3))
        x += w + gap
    return out, x * scale


# ------------------------------------------------------------- upper housing --
def upper():
    """DECK frame. Returns the housing (0 anodised, 1 diamond-cut chamfer) and a
    separate mesh for the floor of the engraved wordmark, so it can be recoloured."""
    M, W = Mesh(), Mesh()
    runs = wall(C.TOP_W, C.SEAM_UP, ('c', C.TOP_CHAMFER, .20), ('c', .28, .08), 1, 4)
    dh = runs[0][0]
    k = int(np.argmax(np.abs(np.diff(dh[:, 1]))))
    e0 = OUTER.edges[0]
    M.loft(OUTER, runs, PLAN2DECK, 0, skip={(0, k, e0)}, ring_mat={i: 1 for i in range(1, 10)})
    _front_wordmark(M, W, dh[k][1], dh[k + 1][1], e0)

    windows, _ = wells()
    top_holes, bot_holes = [], []
    # the well walls run on below the ledge as a thin lip that seals light between key groups
    wr = wall(C.TOP_W, C.SKIRT_GAP, ('c', C.WELL_CHAMFER, .10), ('c', .12, .04), -1, 3)
    lr = wall(C.LEDGE_UP, C.SKIRT_GAP, None, ('c', .12, .04), 1, 2)
    for w in windows:
        lip = grow(w, C.SKIRT_T)
        M.loft(w, wr, IDENT, 0); M.loft(lip, lr, IDENT, 0)
        M.fill(lip.at(runs_end(lr)), [w.at(runs_end(wr))], IDENT, C.SKIRT_GAP, -1, 0)
        top_holes.append(w.at(runs_start(wr))); bot_holes.append(lip.at(0))
    sr = wall(C.TOP_W, C.LEDGE_UP, ('c', .16, .05), None, -1, 2)
    for cx, cy in status_centres():
        s = rrect(*C.STATUS_SEG, .5, 6, cx, cy)
        M.loft(s, sr, IDENT, 0)
        top_holes.append(s.at(runs_start(sr))); bot_holes.append(s.at(0))
    M.fill(PLAN2DECK.pt(OUTER.at(runs_start(runs)), C.TOP_W)[:, :2], top_holes, IDENT, C.TOP_W, 1, 0)

    # gasket ledge, cavity and seam face with alignment tongue
    bores = [(sx, (sy - C.DECK_Y0 + C.SEAM_UP * C.SIN) / C.COS) for sx, sy in C.SCREWS]
    M.fill(CAVITY.at(0), bot_holes + [circle(1.05, 24, *b).at(0) for b in bores], IDENT, C.LEDGE_UP, -1, 0)
    cr = wall(C.LEDGE_UP, C.SEAM_UP, None, ('c', .25, .05), -1, 2)
    M.loft(CAVITY, cr, IDENT, 0)
    t1, t2 = grow(CAVITY, 1.0), grow(CAVITY, 2.0)
    zt = C.SEAM_UP - 1.0
    M.fill(PLAN2DECK.pt(OUTER.at(runs_end(runs)), C.SEAM_UP)[:, :2], [t2.at(0)], IDENT, C.SEAM_UP, -1, 0)
    M.fill(t1.at(0), [CAVITY.at(runs_end(cr))], IDENT, C.SEAM_UP, -1, 0)
    a, b = wall(C.SEAM_UP, zt, None, ('c', .2, .04), 1, 2), wall(C.SEAM_UP, zt, None, ('c', .2, .04), -1, 2)
    M.loft(t2, a, IDENT, 0); M.loft(t1, b, IDENT, 0)
    M.fill(t2.at(runs_end(a)), [t1.at(runs_end(b))], IDENT, zt, -1, 0)

    # threaded bosses
    for sx, u in bores:
        f = at(sx, u, 0)
        zb = C.SEAM_UP + .02
        o, i = wall(C.LEDGE_UP, zb, None, ('c', .15, .04), 1, 2), wall(5.6, zb, None, ('c', .3, .04), -1, 2)
        co, ci = circle(C.BOSS_R, 32), circle(1.05, 24)
        M.loft(co, o, f, 0); M.loft(ci, i, f, 0)
        M.fill(co.at(runs_end(o)), [ci.at(runs_end(i))], f, zb, -1, 0)
        M.fill(ci.at(0), (), f, 5.6, -1, 0)
    return M, W


def _front_wordmark(M, W, h1, h0, e0):
    """Replace the flat front wall panel with one carrying the engraving."""
    y = -C.CASE_D / 2
    f = Frame(PLAN2DECK.pt((0, y), 0), np.column_stack([(1, 0, 0), PLAN2DECK.A[:, 2], -PLAN2DECK.A[:, 1]]))
    xa, xb = OUTER.P[e0][0], OUTER.P[e0 + 1][0]
    loops, w = wordmark_loops()
    right = C.GRID_W / 2 - C.CAP_GAP / 2                 # aligned with the last keycap edge
    cy = (C.TOP_W - C.TOP_CHAMFER + C.SEAM_UP) / 2 - 1.35
    loops = [l.moved(right - w, cy) for l in loops]
    er = wall(0, -.24, ('c', .05, .015), None, -1, 2)
    M.fill([(xa, h0), (xb, h0), (xb, h1), (xa, h1)], [l.at(runs_start(er)) for l in loops], f, 0, 1, 0)
    for l in loops:
        M.loft(l, er, f, 0)
        W.fill(l.at(0), (), f, -.24, 1, 0)


# ------------------------------------------------------------- lower housing --
def lower():
    """WORLD frame. Materials: 0 anodised."""
    M = Mesh()
    b, s = .28, .08
    t = s * math.tan(math.pi / 8)
    drop = C.SEAM_LO - b - .6
    tr = profile([(-(b + t), C.SEAM_LO), (-b, C.SEAM_LO), (0, C.SEAM_LO - b), (0, drop)], [0, s, s, 0], 1, 3)
    M.loft(OUTER_LO, tr, PLAN2WORLD, 0)
    c, s = C.BOTTOM_CHAMFER, .25
    t = s * math.tan(math.pi / 8)
    zc = C.BOTTOM_Z + c
    br = profile([(0, zc + .8), (0, zc), (-c, C.BOTTOM_Z), (-(c + t), C.BOTTOM_Z)], [0, s, s, 0], 1, 4)
    M.loft(OUTER_LO, br, IDENT, 0)
    A, B = PLAN2WORLD.pt(OUTER_LO.at(0), drop), IDENT.pt(OUTER_LO.at(0), zc + .8)
    n = len(OUTER_LO)
    N3 = np.column_stack([OUTER_LO.N, np.zeros(n)])
    e2 = OUTER_LO.edges[2]
    q = _grid_quads(2, n, True)
    M.add(np.stack([A, B]), np.stack([N3, N3]), q[[i for i in range(n) if i != e2]], 0)
    _rear_port(M, A[e2], A[e2 + 1], zc + .8)

    # seam rim with groove for the tongue
    g1, g2 = grow(CAVITY, .85), grow(CAVITY, 2.15)
    zg = C.SEAM_LO - 1.35
    cr = wall(C.SEAM_LO, C.LEDGE_LO, ('c', .25, .05), None, -1, 2)
    M.fill(world_to_deck_xy(OUTER_LO.at(runs_start(tr)), C.SEAM_LO), [g2.at(0)], DECK2WORLD, C.SEAM_LO, 1, 0)
    M.fill(g1.at(0), [CAVITY.at(runs_start(cr))], DECK2WORLD, C.SEAM_LO, 1, 0)
    M.loft(g2, wall(C.SEAM_LO, zg, None, None, -1), DECK2WORLD, 0)
    M.loft(g1, wall(C.SEAM_LO, zg, None, None, 1), DECK2WORLD, 0)
    M.fill(g2.at(0), [g1.at(0)], DECK2WORLD, zg, 1, 0)
    M.loft(CAVITY, cr, DECK2WORLD, 0)

    # gasket ledge, PCB tub and connector bay
    hw, ua, ub, wb = C.USB_BAY
    xl, xr, ut = C.USB_X - hw, C.USB_X + hw, C.TUB_U[1]
    e = TUB.edges[2]
    P = TUB.P
    notch = np.vstack([P[:e + 1], [(xr, ut), (xr, ub), (xl, ub), (xl, ut)], P[e + 1:]])
    bite = np.vstack([P[:e + 1], [(xr, ut), (xr, ua), (xl, ua), (xl, ut)], P[e + 1:]])
    tunnels = [world_to_deck_xy(circle(1.35, 24, sx, sy).at(0), C.LEDGE_LO) for sx, sy in C.SCREWS]
    M.fill(CAVITY.at(0), [notch] + tunnels, DECK2WORLD, C.LEDGE_LO, 1, 0)
    M.loft(TUB, wall(C.LEDGE_LO, C.FLOOR_W, None, None, -1), DECK2WORLD, 0, skip={(0, 0, e)})
    M.fill(bite, (), DECK2WORLD, C.FLOOR_W, 1, 0)

    def quad(pts, nrm):
        M.add(DECK2WORLD.pt([(p[0], p[1]) for p in pts], 0) + np.outer([p[2] for p in pts], DECK2WORLD.A[:, 2]),
              np.tile(DECK2WORLD.nr(nrm), (4, 1)), [(0, 1, 2, 3)], 0)
    hi, fl = C.LEDGE_LO, C.FLOOR_W
    quad([(P[e][0], ut, hi), (xr, ut, hi), (xr, ut, fl), (P[e][0], ut, fl)], (0, -1, 0))
    quad([(xl, ut, hi), (P[e + 1][0], ut, hi), (P[e + 1][0], ut, fl), (xl, ut, fl)], (0, -1, 0))
    for x, sgn in ((xr, -1), (xl, 1)):
        quad([(x, ut, hi), (x, ub, hi), (x, ub, fl), (x, ut, fl)], (sgn, 0, 0))
        quad([(x, ut, fl), (x, ub, fl), (x, ub, wb), (x, ut, wb)], (sgn, 0, 0))
        quad([(x, ua, fl), (x, ut, fl), (x, ut, wb), (x, ua, wb)], (sgn, 0, 0))
    quad([(xl, ua, fl), (xr, ua, fl), (xr, ua, wb), (xl, ua, wb)], (0, 1, 0))
    quad([(xl, ua, wb), (xr, ua, wb), (xr, ub, wb), (xl, ub, wb)], (0, 0, 1))
    # rear face of the bay with the opening for the connector shell
    f = Frame((0, ub, 0), np.column_stack([(1, 0, 0), (0, 0, 1), (0, -1, 0)]))
    fw = Frame(DECK2WORLD.pt(f.O[:2], f.O[2]), DECK2WORLD.A @ f.A)
    M.fill([(xl, wb), (xr, wb), (xr, fl), (xr, hi), (xl, hi), (xl, fl)], [_shell_loop(.12).at(0)], fw, 0, 1, 0)

    # bosses and screw tunnels
    for sx, sy in C.SCREWS:
        zt = C.SEAM_LO - .02
        o = wall(zt, C.LEDGE_LO - .5, ('c', .15, .04), None, 1, 2)
        co, ci = circle(C.BOSS_R, 32, sx, sy), circle(1.35, 24, sx, sy)
        M.loft(co, o, PLAN2WORLD, 0)
        M.fill(co.at(runs_start(o)), [ci.at(0)], PLAN2WORLD, zt, 1, 0)
        a, b = PLAN2WORLD.pt(ci.at(0), zt), IDENT.pt(ci.at(0), C.BOTTOM_Z + C.SCREW_BORE_DEPTH)
        nn = np.column_stack([-ci.N, np.zeros(len(ci))])
        M.add(np.stack([a, b]), np.stack([nn, nn]), _grid_quads(2, len(ci), True), 0)
    _underside(M, runs_end(br))
    return M


def world_to_deck_xy(P, w):
    return PLAN2DECK.pt(P, w)[:, :2]


def _shell_loop(extra=0.0):
    """USB-C shell outline in (x, w)."""
    w, h = C.USB_SHELL
    return rrect(w + 2 * extra, h + 2 * extra, h / 2 + extra - 1e-3, 10, C.USB_X, C.USB_W)


def _rear_port(M, Pa, Pb, z0):
    """Rear wall panel with the bevelled recess and connector opening."""
    y = C.CASE_D / 2 - C.LOWER_STEP
    f = Frame((0, y, 0), np.column_stack([(-1, 0, 0), (0, 0, 1), (0, 1, 0)]))
    rec = rrect(*C.USB_RECESS, C.USB_RECESS[1] / 2 - 1e-3, 14, C.USB_X, C.USB_W)

    def on_wall(P):
        u = (y - C.DECK_Y0 + P[:, 1] * C.SIN) / C.COS
        return DECK2WORLD.pt(np.column_stack([P[:, 0], u]), P[:, 1])
    inside = lambda P, u: DECK2WORLD.pt(np.column_stack([P[:, 0], np.full(len(P), u)]), P[:, 1])
    c = .45
    r0, r1 = on_wall(rec.at(c)), on_wall(rec.at(0)) - DECK2WORLD.A[:, 1] * c
    r2 = inside(rec.at(0), C.USB_FLOOR_U)
    nin = DECK2WORLD.nr(np.column_stack([-rec.N[:, 0], np.zeros(len(rec)), -rec.N[:, 1]]))
    nch = DECK2WORLD.nr(np.column_stack([-rec.N[:, 0], np.ones(len(rec)), -rec.N[:, 1]]))
    q = _grid_quads(2, len(rec), True)
    M.add(np.stack([r0, r1]), np.stack([nch, nch]), q, 0)
    M.add(np.stack([r1, r2]), np.stack([nin, nin]), q, 0)
    M.fill([(-Pa[0], z0), (-Pb[0], z0), (-Pb[0], Pb[2]), (-Pa[0], Pa[2])],
           [np.column_stack([-r0[:, 0], r0[:, 2]])], f, 0, 1, 0)
    sh = _shell_loop(.12)
    ff = Frame((0, C.USB_FLOOR_U, 0), np.column_stack([(-1, 0, 0), (0, 0, 1), (0, 1, 0)]))
    fw = Frame(DECK2WORLD.pt(ff.O[:2], ff.O[2]), DECK2WORLD.A @ ff.A)
    neg = lambda P: np.column_stack([-P[:, 0], P[:, 1]])
    M.fill(neg(rec.at(0)), [neg(sh.at(0))], fw, 0, 1, 0)
    a, b = inside(sh.at(0), C.USB_FLOOR_U), inside(sh.at(0), C.USB_BAY[2])
    ns = DECK2WORLD.nr(np.column_stack([-sh.N[:, 0], np.zeros(len(sh)), -sh.N[:, 1]]))
    M.add(np.stack([a, b]), np.stack([ns, ns]), _grid_quads(2, len(sh), True), 0)


def foot_loop(d=0.0, cx=0.0, cy=0.0):
    return rrect(C.FOOT_SIZE[0] + 2 * d, C.FOOT_SIZE[1] + 2 * d, C.FOOT_SIZE[1] / 2 + d - 1e-3, 12, cx, cy)


def _underside(M, d_edge):
    holes = []
    e = ('c', .30, .08)

    def recess(loop, depth, floor_holes=()):
        r = wall(0, -depth, e, None, -1, 3)
        M.loft(loop, r, BOT, 0)
        M.fill(loop.at(0), floor_holes, BOT, -depth, 1, 0)
        holes.append(loop.at(runs_start(r)))
    for x, y in C.SCREWS:
        recess(circle(C.SCREW_BORE_D / 2, 40, x, -y), C.SCREW_BORE_DEPTH, [circle(1.35, 24, x, -y, phase=0).at(0)])
    for x, y in C.FEET:
        recess(foot_loop(.12, x, -y), C.FOOT_RECESS)
    recess(rrect(C.ID_PLATE[0] + .24, C.ID_PLATE[1] + .24, 3.12, 10), C.ID_PLATE_RECESS)
    o = OUTER_LO.at(d_edge)
    M.fill(np.column_stack([o[:, 0], -o[:, 1]])[::-1], holes, BOT, 0, 1, 0)


# ------------------------------------------------------------ small hardware --
def status_diffuser():
    """One translucent segment, origin at the top face of the housing."""
    s = rrect(C.STATUS_SEG[0] - .05, C.STATUS_SEG[1] - .05, .475, 6)
    return Mesh().prism(s, -C.STATUS_RECESS, -4.2, ('f', .12), None, seg=3)


def screw(length):
    """Low-profile hex socket screw. Origin on the head face, axis along -h."""
    M = Mesh()
    head, hexa = circle(C.SCREW_HEAD_D / 2, 48), rounded_poly([(1.155 * math.cos(math.radians(a)), 1.155 * math.sin(math.radians(a))) for a in range(0, 360, 60)], .06, 2)
    M.prism(head, 0, -1.35, ('f', .28), None, [(hexa, ('c', .10, .03), None)], caps=(True, False))
    M.fill(hexa.at(0), (), IDENT, -.95, 1)
    M.fill(head.at(0), (), IDENT, -1.35, -1)
    # rolled thread
    seg = 24
    a = np.arange(seg) * 2 * math.pi / seg
    pitch, V, N = .45, [], []
    m = int(length / pitch * 6)
    for i in range(m + 1):
        z = -1.35 - length * i / m
        ph = (z / pitch) * 2 * math.pi
        r = 1.16 + .09 * np.sin(a + ph)
        if i in (0, m):
            r = np.full(seg, 1.0)
        V.append(np.column_stack([r * np.cos(a), r * np.sin(a), np.full(seg, z)]))
        N.append(np.column_stack([np.cos(a), np.sin(a), np.zeros(seg)]))
    M.add(np.stack(V), np.stack(N), _grid_quads(m + 1, seg, True), 1)
    M.fill(circle(1.0, seg).at(0), (), IDENT, -1.35 - length, -1, 1)
    return M


def foot():
    """Moulded rubber foot. Origin on its contact face, h towards the case."""
    M = Mesh()
    H = C.BOTTOM_Z + C.FOOT_RECESS - .02
    lp = foot_loop()
    inner = grow(lp, -1.9)
    # recessed grip field with moulded ribs
    zf = .38
    o, i = wall(H, 0, ('f', .15), ('f', .7), 1, 5), wall(zf, 0, None, ('f', .22), -1, 3)
    M.loft(lp, o); M.loft(inner, i)
    M.fill(lp.at(runs_start(o)), (), IDENT, H, 1)
    M.fill(lp.at(runs_end(o)), [inner.at(runs_end(i))], IDENT, 0, -1)
    M.fill(inner.at(0), (), IDENT, zf, -1)
    half = C.FOOT_SIZE[0] / 2 - 4.2
    for i in range(-15, 16):
        x = i * 1.55
        if abs(x) < half:
            M.prism(rrect(.62, 3.7, .28, 3, x, 0), zf + .05, .06, None, ('f', .18), caps=(False, True), seg=3)
    return M


def id_plate():
    """Origin at the centre of its visible face."""
    return Mesh().prism(rrect(*C.ID_PLATE, 3.0, 10), 0, -C.ID_PLATE_T, ('c', .22, .05), None)


def usb_c():
    """Receptacle, DECK frame. Materials: 0 shell, 1 insulator, 2 contacts."""
    M = Mesh()
    f = Frame((0, 0, 0), np.column_stack([(-1, 0, 0), (0, 0, 1), (0, 1, 0)]))
    w, h = C.USB_SHELL
    u1, u0 = C.USB_MOUTH_U, C.USB_MOUTH_U - C.USB_LEN
    o = rrect(w, h, h / 2 - 1e-3, 12, -C.USB_X, C.USB_W)
    i = rrect(w - .6, h - .6, h / 2 - .3 - 1e-3, 12, -C.USB_X, C.USB_W)
    M.prism(o, u1, u0, ('f', .12), None, [(i, ('c', .12, .03), None)], frame=f, caps=(True, True), seg=3)
    M.fill(i.at(0), (), f, u0 + 1.0, 1, 1)
    tongue = rrect(6.69, .70, .12, 3, -C.USB_X, C.USB_W)
    M.prism(tongue, u1 - .75, u0 + 1.0, ('f', .10), None, frame=f, mat=1, caps=(True, False), seg=3)
    base = rrect(6.9, 1.35, .2, 3, -C.USB_X, C.USB_W)
    M.prism(base, u1 - 4.6, u0 + 1.0, ('c', .15, .03), None, frame=f, mat=1, caps=(True, False), seg=3)
    for side in (-1, 1):
        for j in range(12):
            x = -C.USB_X + (j - 5.5) * .5
            c = rrect(.25, .06, .02, 1, x, C.USB_W + side * .355)
            M.prism(c, u1 - 1.25 - (.0 if j % 3 else -.25), u1 - 4.6, frame=f, mat=2, caps=(True, False), seg=1)
    # solder tabs up to the PCB
    for sx in (-1, 1):
        for uu in (u0 + 1.6, u1 - 3.2):
            M.prism(rrect(.35, 1.3, .08, 2, C.USB_X + sx * (w / 2 - .02), uu), C.PCB_BOT - .01, C.USB_W, frame=IDENT, mat=0)
    return M
