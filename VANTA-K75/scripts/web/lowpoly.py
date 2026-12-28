"""Light version of the keyboard for the browser, about 1/25 of the triangles.

Same dimensions, profiles and mesh kernel as the master, but every part is reduced to the
surfaces that can be seen from above the desk, assembled or open. Everything is returned in
deck coordinates (mm). Each part knows its material and the layer it moves with.
"""
import math
import random
import numpy as np
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import config as C
from geometry import housing as H, internals as I, keycaps, layout as L, legends, switch as SW
from geometry.meshlib import (Mesh, Loop, Frame, IDENT, DECK2WORLD, PLAN2DECK, PLAN2WORLD, _grid_quads, circle, profile, ribbon,
                              rounded_poly, rrect, runs_end, runs_start, wall)
from motion import parts as MP

#  things that move on their own in the static mesh
LAYERS = ('UPPER_HOUSING', 'DIFFUSER', 'PLATE', 'GASKET_FRONT', 'GASKET_REAR', 'GASKET_LEFT', 'GASKET_RIGHT', 'FOAM_PLATE', 'PCB', 'FOAM_CASE',
          'LOWER_HOUSING', 'FASTENERS', 'STABILIZERS', 'STATUS_1', 'STATUS_2', 'STATUS_3')


class Part:
    """Triangles with corner normals, one material, one layer (or key)."""
    def __init__(self, name, material, P, N, layer=0):
        self.name, self.material, self.P, self.N, self.layer = name, material, np.asarray(P, float), np.asarray(N, float), layer

    def moved(self, x=0.0, y=0.0, z=0.0, name=None, layer=None):
        return Part(name or self.name, self.material, self.P + (x, y, z), self.N, self.layer if layer is None else layer)


def soup(M, mat=None):
    """Kernel mesh to triangles with exact corner normals, optionally one material only."""
    V, F, LN, mi = M.arrays()
    P, N, k = [], [], 0
    for f, m in zip(F, mi):
        n = len(f)
        if mat is None or m == mat:
            for i in range(1, n - 1):
                P.append((V[f[0]], V[f[i]], V[f[i + 1]])); N.append((LN[k], LN[k + i], LN[k + i + 1]))
        k += n
    return np.array(P), np.array(N)


def part(name, material, M, layer, mat=None):
    P, N = soup(M, mat)
    return Part(name, material, P, N, LAYERS.index(layer) if isinstance(layer, str) else layer)


def from_world(P, N):
    """World to deck coordinates."""
    A = DECK2WORLD.A
    return (P - DECK2WORLD.O) @ A, N @ A


def turn(P, N, M):
    M = np.array(M)
    return P @ M[:3, :3].T + M[:3, 3] / C.UNIT, N @ M[:3, :3].T


# --------------------------------------------------------------------- shading --
class Donor:
    """High-resolution surface that lends its normals to a coarse one."""
    def __init__(self, me):
        self.P, self.N, _ = MP.triangles(me)
        self.tree = BVHTree.FromPolygons(self.P.reshape(-1, 3).tolist(), np.arange(len(self.P) * 3).reshape(-1, 3).tolist())

    def lend(self, P):
        out = np.empty_like(P)
        for i, t in enumerate(P):
            c = t.mean(0); fn = np.cross(t[1] - t[0], t[2] - t[0]); fn /= max(np.linalg.norm(fn), 1e-12)
            for j in range(3):
                q = t[j] + (c - t[j]) * .02
                loc, _, k, _ = self.tree.find_nearest(Vector(q))
                a, b, d = self.P[k]; v0, v1, v2 = b - a, d - a, np.array(loc) - a
                d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1
                den = d00 * d11 - d01 * d01
                v = (d11 * d20 - d01 * d21) / den if abs(den) > 1e-14 else 0; w = (d00 * d21 - d01 * d20) / den if abs(den) > 1e-14 else 0
                n = self.N[k][0] * (1 - v - w) + self.N[k][1] * v + self.N[k][2] * w
                n /= max(np.linalg.norm(n), 1e-12)
                out[i, j] = n if n @ fn > .2 else fn
        # corners that meet in one point and point almost the same way share one normal
        Q, R = P.reshape(-1, 3), out.reshape(-1, 3); S = R.copy()
        _, inv = np.unique(np.round(Q / 1e-3).astype(np.int64), axis=0, return_inverse=True)
        order = np.argsort(inv.reshape(-1)); cuts = np.flatnonzero(np.diff(inv.reshape(-1)[order])) + 1
        for g in np.split(order, cuts):
            m = ((R[g] @ R[g].T) > .90).astype(float) @ R[g]
            S[g] = m / np.linalg.norm(m, axis=1, keepdims=True)
        return S.reshape(out.shape)


# ------------------------------------------------------------ keycaps, legends --
def caps_and_legends(font):
    """One part per key; the layer number is the key number."""
    caps, texts, cache = [], [], {}
    keep = legends.SKIRT, legends.SOFT, legends.PROUD, font.res
    for i, k in enumerate(L.KEYS):
        kid = k['id']; homing = kid in ('F', 'J'); key = (k['width_u'], k['profile'], homing)
        if key not in cache:
            fine, S = keycaps.build(*key)
            d = Donor(fine.to_mesh('_fine', auto_normals=True, sharp_deg=44))
            P, _ = soup(keycaps.build(*key, res=keycaps.WEB)[0])
            cache[key] = P, d.lend(P), S, d
        P, N, S, d = cache[key]
        # the same small assembly tolerances as in the master
        rnd = random.Random('vanta-' + kid); j = lambda a: math.radians(rnd.uniform(-a, a)) / k['width_u']
        dx, dy = rnd.uniform(-.03, .03), rnd.uniform(-.03, .03)
        from mathutils import Euler, Matrix
        M = Matrix.Translation(((k['x'] + dx) * C.UNIT, (k['u'] + dy) * C.UNIT, C.CAP_SEAT * C.UNIT)) @ Euler((j(.10), j(.10), j(.14))).to_matrix().to_4x4()
        caps.append(Part('CAP_' + kid, k['group'], *turn(P, N, M), i))
        if k['legend']:
            legends.SKIRT = legends.SOFT = 0.0; legends.PROUD = .035; font.res, font.bold = 3, .022      # thin strokes lose weight in the edge smoothing
            me = legends.build('_l', k['legend'], S, font, None)
            legends.SKIRT, legends.SOFT, legends.PROUD, font.res = keep; font.bold = 0.0
            tp, tn, _ = MP.triangles(me); bpy.data.meshes.remove(me)
            up = np.cross(tp[:, 1] - tp[:, 0], tp[:, 2] - tp[:, 0])[:, 2] < 0
            tp[up] = tp[up][:, ::-1]
            gx, gy = S.grad(tp[..., 0], tp[..., 1]); tn = np.stack([-gx, -gy, np.ones_like(gx)], -1); tn /= np.linalg.norm(tn, axis=-1, keepdims=True)
            texts.append(Part('LEGEND_' + kid, 'accent_legend' if k['group'] == 'accent' else 'legend', *turn(tp, tn, M), i))
    return caps, texts


# ------------------------------------------------------------------- enclosure --
def upper():
    M = Mesh()
    out = rrect(C.CASE_W, C.CASE_D, C.CASE_CORNER_R, 6)
    runs = wall(C.TOP_W, C.SEAM_UP, ('c', C.TOP_CHAMFER, .20), ('c', .28, .08), 1, 1)
    M.loft(out, runs, PLAN2DECK, 0, ring_mat={1: 1, 2: 1, 3: 1})
    windows, _ = H.wells(3); holes = []
    wr = wall(C.TOP_W, C.SKIRT_GAP, ('c', C.WELL_CHAMFER, .10), None, -1, 1)
    for w in windows:
        M.loft(w, wr); holes.append(w.at(runs_start(wr)))
    for cx, cy in H.status_centres():
        s = rrect(*C.STATUS_SEG, .5, 2, cx, cy)
        M.loft(s, wall(C.TOP_W, C.TOP_W - 1.2, None, None, -1)); holes.append(s.at(0))
    M.fill(PLAN2DECK.pt(out.at(runs_start(runs)), C.TOP_W)[:, :2], holes, IDENT, C.TOP_W, 1)
    # wordmark as a flat inlay on the front wall
    W = Mesh(); y = -C.CASE_D / 2
    f = Frame(PLAN2DECK.pt((0, y), 0), np.column_stack([(1, 0, 0), PLAN2DECK.A[:, 2], -PLAN2DECK.A[:, 1]]))
    loops, w = H.wordmark_loops(1.0, .07)
    right = C.GRID_W / 2 - C.CAP_GAP / 2; cy = (C.TOP_W - C.TOP_CHAMFER + C.SEAM_UP) / 2 - 1.35
    for l in loops:
        W.fill(l.moved(right - w, cy).at(0), (), f, .03, 1)
    out = [part('HOUSING_Upper', 'upper', M, 'UPPER_HOUSING', 0), part('HOUSING_Chamfer', 'cut', M, 'UPPER_HOUSING', 1), part('BRAND_Wordmark', 'engraved', W, 'UPPER_HOUSING')]
    for i, (x, u) in enumerate(H.status_centres()):
        s = rrect(C.STATUS_SEG[0] - .05, C.STATUS_SEG[1] - .05, .475, 2, x, u)
        out.append(part(f'STATUS_{i + 1}', 'status', Mesh().fill(s.at(0), (), IDENT, C.TOP_W - C.STATUS_RECESS, 1), f'STATUS_{i + 1}'))
    return out


def lower():
    M = Mesh()
    base = rrect(C.CASE_W, C.CASE_D, C.CASE_CORNER_R, 6); lo = Loop(base.at(-C.LOWER_STEP), base.N, base.edges)
    cav = rounded_poly([(-C.CAV_X, C.CAV_U[0]), (C.CAV_X, C.CAV_U[0]), (C.CAV_X, C.CAV_U[1]), (-C.CAV_X, C.CAV_U[1])], 2.5, 2)
    tub = rounded_poly([(-C.TUB_X, C.TUB_U[0]), (C.TUB_X, C.TUB_U[0]), (C.TUB_X, C.TUB_U[1]), (-C.TUB_X, C.TUB_U[1])], 6.0, 3)
    b, s = .28, .08; t = s * math.tan(math.pi / 8); drop = C.SEAM_LO - b - .6
    tr = profile([(-(b + t), C.SEAM_LO), (-b, C.SEAM_LO), (0, C.SEAM_LO - b), (0, drop)], [0, s, s, 0], 1, 1)
    M.loft(lo, tr, PLAN2WORLD)
    c, s = C.BOTTOM_CHAMFER, .25; t = s * math.tan(math.pi / 8); zc = C.BOTTOM_Z + c
    br = profile([(0, zc + .8), (0, zc), (-c, C.BOTTOM_Z), (-(c + t), C.BOTTOM_Z)], [0, s, s, 0], 1, 1)
    M.loft(lo, br)
    A, B = PLAN2WORLD.pt(lo.at(0), drop), IDENT.pt(lo.at(0), zc + .8); n = len(lo); N3 = np.column_stack([lo.N, np.zeros(n)])
    M.add(np.stack([A, B]), np.stack([N3, N3]), _grid_quads(2, n, True))
    M.fill(lo.at(runs_end(br)), (), IDENT, C.BOTTOM_Z, -1)
    cr = wall(C.SEAM_LO, C.LEDGE_LO, ('c', .25, .05), None, -1, 1)
    M.fill(H.world_to_deck_xy(lo.at(runs_start(tr)), C.SEAM_LO), [cav.at(runs_start(cr))], DECK2WORLD, C.SEAM_LO, 1)
    M.loft(cav, cr, DECK2WORLD)
    M.fill(cav.at(0), [tub.at(0)], DECK2WORLD, C.LEDGE_LO, 1)
    M.loft(tub, wall(C.LEDGE_LO, C.FLOOR_W, None, None, -1), DECK2WORLD)
    M.fill(tub.at(0), (), DECK2WORLD, C.FLOOR_W, 1)
    return [Part('HOUSING_Lower', 'lower', *from_world(*soup(M)), LAYERS.index('LOWER_HOUSING'))]


def fasteners():
    out = []; lay = LAYERS.index('FASTENERS')
    for x, y in C.FEET:
        lp = rrect(C.FOOT_SIZE[0], C.FOOT_SIZE[1], C.FOOT_SIZE[1] / 2 - 1e-3, 3, x, y)
        h = C.BOTTOM_Z + C.FOOT_RECESS - .02
        out.append(Part('FOOT', 'rubber', *from_world(*soup(Mesh().prism(lp, h, 0, None, ('c', .6, .1), seg=1))), lay))
    for x, y in C.SCREWS:
        z = C.BOTTOM_Z + C.SCREW_BORE_DEPTH - 1.35
        ln = round(C.plane_z(-62.4 if y < 0 else 63.0, C.SEAM_UP + 4.6) - C.BOTTOM_Z - C.SCREW_BORE_DEPTH, 1)
        out.append(Part('SCREW_Head', 'screw', *from_world(*soup(Mesh().prism(circle(C.SCREW_HEAD_D / 2, 12, x, y), z + 1.35, z, None, None))), lay))
        out.append(Part('SCREW_Thread', 'steel', *from_world(*soup(Mesh().prism(circle(1.2, 8, x, y), z + 1.35 + ln, z + 1.35, None, None, caps=(True, False)))), lay))
    return out


# ------------------------------------------------------------------- internals --
def internals():
    out = []
    top = lambda name, mat, lay, outline, h1, h0, holes: out.append(part(name, mat, Mesh().prism(outline, h1, h0, holes=[(h, None, None) for h in holes], caps=(True, False), seg=1), lay))
    sw = lambda s, r: [rrect(s, s, r, 1, k['x'], k['u']) for k in L.KEYS]
    st = lambda w, d, r, dy: [rrect(w, d, r, 1, k['x'] + s * k['stab'], k['u'] + dy) for k, s in I.STABS]
    sx, su = L.status_cell()
    # light film: only its upper side
    film = Mesh().fill(rrect(306.6, 119.8, 4, 2, 0, -.1).at(0), [h.at(0) for h in sw(15.9, .9) + st(7.6, 18.4, .8, -1.2)], IDENT, MP.FILM_T, 1)
    out.append(part('FILM_Backlight', 'film', film, 'DIFFUSER'))
    slots = [rrect(46, 1.4, .69, 2, x, 38.1) for x in (-90.5, -10.0, 71.5)]
    top('PLATE_Aluminium', 'plate', 'PLATE', I.plate_outline(1), 0, -C.PLATE_T, sw(14.0, .3) + st(6.9, 15.9, .5, -1.05) + [rrect(13.5, 3.4, 1.0, 2, sx, su)] + slots)
    h1 = -C.PLATE_T - .05
    top('FOAM_Plate', 'foam_top', 'FOAM_PLATE', I._sheet(152.6, (-60.0, 59.2), 5, 2), h1, h1 - C.FOAM_TOP_T, sw(14.8, 1.0) + st(8.0, 19.4, 1.0, .4) + [rrect(15, 6, 1.5, 2, sx, su)])
    top('FOAM_Case', 'foam_bot', 'FOAM_CASE', I._sheet(153.8, (-60.6, 59.6), 5, 2), C.FOAM_BOT_TOP, C.FOAM_BOT_TOP - C.FOAM_BOT_T,
        [rrect(34.0, 23.2, 2.0, 2, *I.MCU)] + [rrect(8, 8.5, 1.2, 2, x, u) for x, u in I.MUX])
    dots = Mesh()                                                # openings for the switch pegs, as dark spots
    for x, u in I.peg_centres():
        if abs(x - I.MCU[0]) > 17 or abs(u - I.MCU[1]) > 11.6:
            dots.fill(circle(1.45, 6, x, u).at(0), (), IDENT, C.FOAM_BOT_TOP + .03, 1)
    out.append(part('FOAM_Case_Holes', 'rubber', dots, 'FOAM_CASE'))
    # board with the parts that catch the light
    top('PCB_Board', 'mask', 'PCB', I._sheet(C.PCB_X, C.PCB_U, 5, 2), C.PCB_TOP, C.PCB_BOT, [])
    z = C.PCB_TOP

    def box(M, cx, cy, w, d, h):
        x0, x1, y0, y1 = cx - w / 2, cx + w / 2, cy - d / 2, cy + d / 2
        for a, b, n in (((x0, y0), (x1, y0), (0, -1, 0)), ((x1, y0), (x1, y1), (1, 0, 0)), ((x1, y1), (x0, y1), (0, 1, 0)), ((x0, y1), (x0, y0), (-1, 0, 0))):
            M.add([(*a, z), (*b, z), (*b, z + h), (*a, z + h)], [n] * 4, [(0, 1, 2, 3)])
        M.add([(x0, y0, z + h), (x1, y0, z + h), (x1, y1, z + h), (x0, y1, z + h)], [(0, 0, 1)] * 4, [(0, 1, 2, 3)])
    ic, led, lens, gold, tin, silk = (Mesh() for _ in range(6))
    for k in L.KEYS:
        x, u = k['x'], k['u']
        box(ic, x, u, 2.9, 1.3, 1.05); box(led, x, u + SW.LED_Y, 3.3, 2.8, .85); box(led, x + 6.95, u + 3.0, .5, 1.0, .4)
        lens.fill(circle(1.15, 8, x, u + SW.LED_Y).at(0), (), IDENT, z + .87, 1)
        for a, b in ((-.95, -1.05), (.95, -1.05), (0, 1.05)):
            tin.fill(rrect(.6, .7, .05, 1, x + a, u + b).P[::2], (), IDENT, z + .03, 1)
        for a in (-1, 1):
            for b in (-1, 1):
                p, q = x + a * 7.3, u + b * 7.3
                ribbon(silk, [(p - a * 1.6, q), (p, q), (p, q - b * 1.6)], .15, z + .04)
    for x, u in I.PCB_HOLES:
        gold.fill(circle(2.5, 16, x, u).at(0), [circle(1.25, 10, x, u).at(0)], IDENT, z + .03, 1)
    for h in I._stab_screws():
        c = h.P.mean(0); r = np.linalg.norm(h.P[0] - c); gold.fill(circle(r + .55, 12, *c).at(0), [circle(r, 10, *c).at(0)], IDENT, z + .03, 1)
    for n, m, M in (('PCB_Sensors', 'ic', ic), ('PCB_LEDs', 'ceramic', led), ('PCB_Lenses', 'led', lens), ('PCB_Gold', 'gold', gold), ('PCB_Lands', 'tin', tin), ('PCB_Silkscreen', 'silk', silk)):
        out.append(part(n, m, M, 'PCB'))
    # gaskets
    ln = C.TAB_LEN + 1.6
    for x, s in C.TABS[0]:
        a, b = (62.15, 64.7) if s < 0 else (62.15, 64.0)
        out.append(part('GASKET', 'gasket', Mesh().prism(rrect(ln, b - a, .5, 1, x, s * (a + b) / 2), C.LEDGE_UP, C.LEDGE_LO, None, None, caps=(True, False)), 'GASKET_FRONT' if s < 0 else 'GASKET_REAR'))
    for u, s in C.TABS[1]:
        a, b = 155.35, 157.4
        out.append(part('GASKET', 'gasket', Mesh().prism(rrect(b - a, ln, .5, 1, s * (a + b) / 2, u), C.LEDGE_UP, C.LEDGE_LO, None, None, caps=(True, False)), 'GASKET_LEFT' if s < 0 else 'GASKET_RIGHT'))
    # stabilisers
    for k in L.KEYS:
        if not k['stab']:
            continue
        for s in (-1, 1):
            x, u = k['x'] + s * k['stab'], k['u']
            M = Mesh(); M.prism(rrect(6.7, 13.4, .6, 1, x, u - .4), 1.9, -4.4, None, None, caps=(True, False)); M.prism(rrect(6.7, 10.6, .7, 1, x, u + .2), 5.6, 1.9, None, None, caps=(True, False))
            out.append(part('STAB_Housing', 'stab', M, 'STABILIZERS'))
            M = Mesh(); M.prism(rrect(3.75, 7.4, .45, 1, x, u), 6.25, 5.5, None, None, caps=(True, False)); _cross(M, x, u, 6.2)
            out.append(part('STAB_Stem', 'stem', M, 'STABILIZERS'))
        r, end, a = 1.9, -I.WIRE_PIVOT[0], np.linspace(0, math.pi / 2, 4); q = k['stab']
        left = [(-q, end), (-q, end - 4.0)] + [(-q + r - r * math.cos(b), r - r * math.sin(b)) for b in a]
        path = np.array(left + [(-x, u) for x, u in left[::-1]])
        W = Mesh().tube(np.column_stack([path[:, 0] + k['x'], path[:, 1] + k['u'] + I.WIRE_PIVOT[0], np.full(len(path), I.WIRE_PIVOT[1])]), .75, 6)
        out.append(part('STAB_Wire', 'steel', W, 'STABILIZERS'))
    return out


def _cross(M, x, u, z0):
    P = np.array(keycaps.CROSS) * SW.MALE + (x, u)
    for i in range(len(P)):                                      # flat sides of the cross
        a, b = P[i], P[(i + 1) % len(P)]; n = np.array([(b - a)[1], -(b - a)[0]]); n /= np.linalg.norm(n)
        M.add([(*a, z0), (*b, z0), (*b, C.STEM_TOP), (*a, C.STEM_TOP)], [(*n, 0)] * 4, [(0, 1, 2, 3)])
    M.fill(P, (), IDENT, C.STEM_TOP, 1)


# --------------------------------------------------------------------- switch --
def switch():
    """One switch, origin at its axis on the plate. Drawn 82 times as instances."""
    lo = Mesh()
    lo.prism(rrect(15.6, 15.6, .8, 1), 1.0, 0, None, None, caps=(True, False))
    lo.loft(rrect(13.9, 13.9, 1.08, 1), profile([(0, 0), (0, -3.1), (-1.0, -4.9)], [0, 0, 0], 1, 1))
    up = Mesh(); a, b = rrect(13.6, 14.0, 1.0, 2), rrect(10.4, 11.6, 1.3, 2)
    z3 = lambda P, z: np.column_stack([P, np.full(len(P), z)])
    R = np.stack([z3(a.P, 1.0), z3(a.P, 2.2), z3(b.P, 5.98), z3(b.at(-.5), 6.6)])
    n = len(a); slope = lambda N, w: np.column_stack([N, np.full(n, w)]) / math.hypot(1, w)
    NN = np.stack([slope(a.N, 0), slope(a.N, .2), slope(b.N, .5), slope(b.N, 2.0)])
    up.add(R, NN, _grid_quads(4, n, True))
    op = rrect(7.45, 7.45, 1.05, 2)
    up.fill(b.at(-.5), [op.at(0)], IDENT, 6.6, 1); up.loft(op, wall(6.6, 5.4, None, None, -1))
    st = Mesh(); co, ci = rrect(6.9, 6.9, .95, 1), rrect(5.9, 5.9, .55, 1)
    st.loft(co, wall(9.6, 5.4, None, None, 1)); st.loft(ci, wall(9.6, 6.35, None, None, -1))
    st.fill(co.at(0), [ci.at(0)], IDENT, 9.6, 1); st.fill(ci.at(0), (), IDENT, 6.35, 1); _cross(st, 0, 0, 6.35)
    return [part('SW_Lower', 'nylon', lo, 0), part('SW_Upper', 'pc', up, 0), part('SW_Stem', 'stem', st, 0)]
