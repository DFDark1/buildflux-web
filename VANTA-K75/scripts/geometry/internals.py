"""Plate, gaskets, damping, PCB and stabilisers. DECK frame, millimetres."""
import math
import random
import numpy as np
import config as C
from geometry import layout as L
from geometry import switch as SW
from geometry.keycaps import CROSS
from geometry.meshlib import (Mesh, IDENT, circle, rounded_poly, rrect, wall, profile, ribbon,
                              runs_start, runs_end)

STABS = [(k, s) for k in L.KEYS if k["stab"] for s in (-1, 1)]
TAB_END = dict(front=-63.9, back=63.3, side=156.9)
PCB_HOLES = [(x, 38.1) for x in (-130.97, -50.0, 30.96, 111.92)]


def switch_holes(size, r, seg=3):
    return [rrect(size, size, r, seg, k["x"], k["u"]) for k in L.KEYS]


def stab_holes(w, d, r, dy=-.4):
    return [rrect(w, d, r, 3, k["x"] + s * k["stab"], k["u"] + dy) for k, s in STABS]


# --------------------------------------------------------------------- plate --
def plate_outline(seg=5):
    X, (u0, u1), r = C.PLATE_X, C.PLATE_U, 5.0
    h = C.TAB_LEN / 2
    P, R = [(-X, u0)], [r]

    def tab(a, b, c, d):
        P.extend([a, b, c, d]); R.extend([.7, 1.0, 1.0, .7])
    xs = sorted(x for x, s in C.TABS[0] if s < 0)
    us = sorted(u for u, s in C.TABS[1] if s < 0)
    for x in xs:
        e = TAB_END["front"]; tab((x - h, u0), (x - h, e), (x + h, e), (x + h, u0))
    P.append((X, u0)); R.append(r)
    for u in us:
        e = TAB_END["side"]; tab((X, u - h), (e, u - h), (e, u + h), (X, u + h))
    P.append((X, u1)); R.append(r)
    for x in xs[::-1]:
        e = TAB_END["back"]; tab((x + h, u1), (x + h, e), (x - h, e), (x - h, u1))
    P.append((-X, u1)); R.append(r)
    for u in us[::-1]:
        e = TAB_END["side"]; tab((-X, u + h), (-e, u + h), (-e, u - h), (-X, u - h))
    return rounded_poly(P, R, seg)


def plate():
    e = ('c', .12, .03)
    holes = switch_holes(14.0, .3) + stab_holes(6.9, 15.9, .5, -1.05)     # front end clears the swinging wire
    sx, su = L.status_cell()
    holes.append(rrect(13.5, 3.4, 1.0, 4, sx, su))
    # flex cuts in the free band between function and number rows
    for x in (-90.5, -10.0, 71.5):
        holes.append(rrect(46, 1.4, .69, 5, x, 38.1))
    for x, u in PCB_HOLES:
        holes.append(circle(2.0, 24, x, u))
    return Mesh().prism(plate_outline(), 0, -C.PLATE_T, e, e, [(h, e, None) for h in holes], seg=2)


def gasket(kind):
    """Silicone sock over one plate tab. kind: front, back, side (+x)."""
    M = Mesh()
    if kind == "side":
        a, b, end = 155.35, 157.4, TAB_END["side"]
    elif kind == "front":
        a, b, end = 62.15, 64.7, -TAB_END["front"]
    else:
        a, b, end = 62.15, 64.0, TAB_END["back"]
    ln, d, c = C.TAB_LEN + 1.6, b - a, (a + b) / 2
    e = ('f', .28)
    M.prism(rrect(ln, d, .5, 4, 0, c), C.LEDGE_UP, 0.02, e, None, seg=3)
    M.prism(rrect(ln, d, .5, 4, 0, c), -C.PLATE_T - .02, C.LEDGE_LO, None, e, seg=3)
    M.prism(rrect(ln, b - end - .02, .1, 2, 0, (b + end + .02) / 2), .02, -C.PLATE_T - .02, caps=(False, False), seg=1)
    return M


# ------------------------------------------------------------------- damping --
def _sheet(x, u, r, seg=6):
    return rounded_poly([(-x, u[0]), (x, u[0]), (x, u[1]), (-x, u[1])], r, seg)


def foam_top():
    h1 = -C.PLATE_T - .05
    holes = switch_holes(14.8, 1.0) + stab_holes(8.0, 19.4, 1.0, .4) + [circle(2.6, 20, x, u) for x, u in PCB_HOLES]
    sx, su = L.status_cell()
    holes.append(rrect(15, 6, 1.5, 4, sx, su))
    e = ('f', .18)
    return Mesh().prism(_sheet(152.6, (-60.0, 59.2), 5), h1, h1 - C.FOAM_TOP_T, e, e, [(h, e, None) for h in holes], seg=2)


# component placement on the underside, shared by the PCB and the foam cut-outs
_mid = lambda a, b: (L.row_center_u(a) + L.row_center_u(b)) / 2      # free lane between two key rows
MCU = (-19.05, _mid(1, 2))
MUX = [(-114.3, _mid(1, 2)), (-66.7, _mid(2, 3)), (28.6, _mid(2, 3)), (76.2, _mid(1, 2)), (114.3, _mid(3, 4))]


def foam_bottom():
    hw, ua, _, _ = C.USB_BAY
    xl, xr = C.USB_X - hw - .4, C.USB_X + hw + .4
    X, u0, u1 = 153.8, -60.6, 59.6
    lp = rounded_poly([(-X, u0), (X, u0), (X, u1), (xr, u1), (xr, ua - 1), (xl, ua - 1), (xl, u1), (-X, u1)],
                      [5, 5, 5, .8, 1.2, 1.2, .8, 5], 6)
    cw, cd = 34.0, 23.2                 # window around the controller and its passives
    holes = [rrect(cw, cd, 2.0, 5, *MCU)] + [rrect(8, 8.5, 1.2, 4, x, u) for x, u in MUX]
    holes += [circle(1.5, 14, x, u) for x, u in peg_centres() if abs(x - MCU[0]) > cw / 2 or abs(u - MCU[1]) > cd / 2]
    e = ('f', .2)
    h1 = C.FOAM_BOT_TOP
    return Mesh().prism(lp, h1, h1 - C.FOAM_BOT_T, e, e, [(h, ('f', .12), None) for h in holes], seg=2)


# ----------------------------------------------------------------------- PCB --
def pcb_outline():
    X, (u0, u1) = C.PCB_X, C.PCB_U
    a, b = C.USB_X - 6.2, C.USB_X + 6.2
    return rounded_poly([(-X, u0), (X, u0), (X, u1), (b, u1), (b, 63.6), (a, 63.6), (a, u1), (-X, u1)],
                        [5, 5, 5, .8, .8, .8, .8, 5], 6)


def peg_centres():
    return [(k["x"] + s * 5.08, k["u"]) for k in L.KEYS for s in (-1, 1)]


def _pegs():
    return [circle(.92, 16, x, u) for x, u in peg_centres()]


def decoupling(n=26):
    """Passives around the controller: on a 1.6 mm grid, clear of pegs and parts."""
    rnd, out, tries = random.Random(3), [], 0
    while len(out) < n and tries < 4000:
        tries += 1
        x = MCU[0] + round(rnd.uniform(-15, 15) / 1.6) * 1.6
        u = MCU[1] + round(rnd.uniform(-10, 10) / 1.6) * 1.6
        if abs(x - MCU[0]) < 6.2 and abs(u - MCU[1]) < 6.2:
            continue
        if abs(x - MCU[0] + 9.5) < 2.6 and abs(u - MCU[1] - 1) < 2.4:
            continue
        if any(math.hypot(x - a, u - b) < 1.9 for a, b in peg_centres()) or any(max(abs(x - a), abs(u - b)) < 1.5 for a, b, _ in out):
            continue
        out.append((x, u, rnd.choice((0, math.pi / 2))))
    return out


def _stab_screws():
    out = []
    for k, s in STABS:
        x = k["x"] + s * k["stab"]
        out += [circle(1.55, 20, x, k["u"] - 7.0), circle(2.0, 20, x, k["u"] + 8.0)]
    return out


def pcb():
    """0 solder mask, 1 laminate edge."""
    M = Mesh()
    lp = pcb_outline()
    holes = _pegs() + _stab_screws() + [circle(1.2, 24, x, u) for x, u in PCB_HOLES]
    r = wall(C.PCB_TOP, C.PCB_BOT, ('c', .06, .02), ('c', .06, .02), 1, 1)
    M.loft(lp, r, IDENT, 1)
    hr = wall(C.PCB_TOP, C.PCB_BOT, None, None, -1)
    for h in holes:
        M.loft(h, hr, IDENT, 1)
    H = [h.at(0) for h in holes]
    M.fill(lp.at(runs_start(r)), H, IDENT, C.PCB_TOP, 1, 0)
    M.fill(lp.at(runs_end(r)), H, IDENT, C.PCB_BOT, -1, 0)
    return M


def traces():
    """Copper under black mask: visible as slightly raised, slightly lighter lines."""
    rnd = random.Random(75)
    M = Mesh()
    zt, zb = C.PCB_TOP + .018, C.PCB_BOT - .018
    rows = [L.row_center_u(i) for i in range(6)]
    gaps = [(rows[0] + rows[1]) / 2] + [(rows[i] + rows[i + 1]) / 2 for i in range(1, 5)] + [rows[5] - 8.9]
    pitch, w = .55, .20

    def bus(u, n, x0, x1, z, up):
        xs = sorted(rnd.uniform(x0 + 15, x1 - 15) for _ in range(5))
        off = 0.0
        jogs = []
        for x in xs:
            step = rnd.choice((-1, 1)) * pitch
            if abs(off + step) > .7:
                step = -step
            jogs.append((x, step)); off += step
        for i in range(n):
            y = u + (i - (n - 1) / 2) * pitch
            pts = [(x0 + i * .9, y)]
            for x, s in jogs:
                k = -i * abs(s) * .42 if s > 0 else i * abs(s) * .42
                pts += [(x + k, y), (x + k + abs(s), y + s)]
                y += s
            pts.append((x1 - i * .7, y))
            ribbon(M, pts, w, z, up)
    for i, u in enumerate(gaps):
        bus(u, 5 if i else 7, -148, 146, zt, 1)
        bus(u + .3, 6, -147, 147, zb, -1)
    for k in L.KEYS:
        x, u, i = k["x"], k["u"], k["row"]
        g = gaps[i]
        # sensor supply pair to the front bus, output to the rear
        for sx in (-1, 1):
            ribbon(M, [(x + sx * .95, u - 1.1), (x + sx * .95, u - 2.2), (x + sx * 2.9, u - 4.15), (x + sx * 2.9, g + 1.6 + .3 * (sx > 0))], .22, zt)
        ribbon(M, [(x, u + 1.1), (x, u + 3.4), (x + 1.6, u + 5.0), (x + 1.6, u + 7.4)], .16, zt)
        # LED data hop to the next key
        ribbon(M, [(x + 1.7, u - 5.7), (x + 3.2, u - 5.7), (x + 4.3, u - 6.8), (x + 9.0, u - 6.8)], .16, zt)
        ribbon(M, [(x - 6.4, u + 3.0), (x - 6.4, u - 2.0), (x - 4.6, u - 3.8), (x - 4.6, u - 7.0)], .16, zb, -1)
    # columns of the sensor matrix on the underside, running to the multiplexers
    for i in range(15):
        x = -C.GRID_W / 2 + (i + 1) * C.U
        for j in range(2):
            xx = x + (j - .5) * pitch
            ribbon(M, [(xx, 55), (xx, 20 - j), (xx + 1.2, 18.8 - j), (xx + 1.2, -18 - j), (xx, -19.2 - j), (xx, -54)], .18, zb, -1)
    # fan-out of the controller
    mx, mu = MCU
    for s in range(4):
        a = s * math.pi / 2
        ca, sa = math.cos(a), math.sin(a)
        for j in range(12):
            t = (j - 5.5) * .5
            reach = 7.2 + abs(t) * .9
            p = [(4.3, t), (5.0 + abs(t) * .35, t), (reach, t * 1.75), (reach + 5.5, t * 1.75)]
            ribbon(M, [(mx + px * ca - py * sa, mu + px * sa + py * ca) for px, py in p], .16, zb, -1)
    return M


def gold():
    """Exposed gold: mounting pads, programming pads, sensor and LED lands."""
    M = Mesh()
    zt, zb = C.PCB_TOP + .024, C.PCB_BOT - .024
    for x, u in PCB_HOLES:
        for z, s in ((zt, 1), (zb, -1)):
            M.fill(circle(2.5, 32, x, u).at(0), [circle(1.25, 24, x, u).at(0)], IDENT, z, s)
        for a in range(8):
            c = (x + 1.9 * math.cos(a * math.pi / 4), u + 1.9 * math.sin(a * math.pi / 4))
    for h in _stab_screws():
        c = h.P.mean(0); r = np.linalg.norm(h.P[0] - c)
        M.fill(circle(r + .55, 24, *c).at(0), [circle(r + .03, 20, *c).at(0)], IDENT, zt, 1)
    for j in range(10):
        M.fill(circle(.75, 20, MCU[0] + 24 + (j % 5) * 2.54, MCU[1] + (j // 5) * 2.54).at(0), (), IDENT, zb, -1)
    for k in L.KEYS:
        for x, u in ((-.95, -1.05), (.95, -1.05), (0, 1.05)):
            M.fill(rrect(.6, .7, .05, 1, k["x"] + x, k["u"] + u).at(0), (), IDENT, zt, 1)
        for sx in (-1, 1):
            for sy in (-1, 1):
                M.fill(rrect(.9, .95, .05, 1, k["x"] + sx * 1.75, k["u"] + SW.LED_Y + sy * .8).at(0), (), IDENT, zt, 1)
    # tented vias read as tiny dots
    rnd = random.Random(7)
    for k in L.KEYS:
        for _ in range(3):
            x, u = k["x"] + rnd.choice((-9.525, 9.525)) + rnd.uniform(-1.6, 1.6), k["u"] + rnd.uniform(-6, 6)
            if abs(x) < C.PCB_X - 2:
                for z, s in ((zt, 1), (zb, -1)):
                    M.fill(circle(.30, 12, x, u).at(0), [circle(.13, 8, x, u).at(0)], IDENT, z, s)
    return M


def chip(w, d, h, pins, pitch, lead=.45, r=.14):
    """Generic IC. 0 body, 1 leads, 2 marking. pins per long side; QFN if lead = 0."""
    M = Mesh()
    b = rrect(w, d, r, 2)
    M.loft(b, profile([(-.12, h), (-.04, h), (0, h * .55), (0, .08), (-.1, .04)], [0, .03, 0, 0, 0], 1, 1))
    M.fill(b.at(-.12), (), IDENT, h, 1); M.fill(b.at(-.1), (), IDENT, .04, -1)
    sides = 4 if lead == 0 else 2
    for s in range(sides):
        a = s * math.pi * 2 / sides
        ca, sa = round(math.cos(a)), round(math.sin(a))
        for j in range(pins):
            t = (j - (pins - 1) / 2) * pitch
            base = (d if sides == 2 else w) / 2
            y = -(base + (lead / 2 if lead else -.12))
            p = (t * ca - y * sa, t * sa + y * ca)
            ww, dd = pitch * .5, (lead if lead else .3)
            if sa:
                ww, dd = dd, ww
            M.prism(rrect(ww, dd, .03, 1, *p), .16 if lead else .10, 0, mat=1, caps=(True, False), seg=1)
    M.prism(circle(.22, 14, -w / 2 + .7, -d / 2 + .7), h + .004, h - .02, mat=2, caps=(True, False))
    return M


def passive(l=1.0, w=.5, h=.4):
    M = Mesh()
    M.prism(rrect(l * .55, w * .96, .05, 1), h * .94, .02, ('f', .04), seg=1)
    for s in (-1, 1):
        M.prism(rrect(l * .24, w, .06, 2, s * l * .39), h, 0, ('f', .05), mat=1, seg=1)
    return M


def crystal():
    M = Mesh()
    M.prism(rrect(3.2, 2.5, .3, 3), .45, 0, None, None)
    M.prism(rrect(2.9, 2.2, .3, 3), .72, .44, ('f', .1), None, mat=1, caps=(True, False), seg=2)
    return M


def silk_lines():
    M = Mesh()
    zt, zb = C.PCB_TOP + .030, C.PCB_BOT - .030
    for k in L.KEYS:
        for sx in (-1, 1):
            for sy in (-1, 1):
                x, u = k["x"] + sx * 7.3, k["u"] + sy * 7.3
                ribbon(M, [(x - sx * 1.6, u), (x, u), (x, u - sy * 1.6)], .15, zt)
    for (cx, cy), (w, d) in [(MCU, (9.6, 9.6))] + [(m, (6.4, 7.6)) for m in MUX]:
        a, b = w / 2, d / 2
        ribbon(M, [(cx - a, cy - b + 1.2), (cx - a, cy + b), (cx + a, cy + b), (cx + a, cy - b), (cx - a + 1.2, cy - b)], .15, zb, -1)
    return M


# --------------------------------------------------------------- stabilisers --
WIRE_PIVOT = (-8.62, 1.02)      # y and w of the wire bar: it turns about its own axis


def stab_housing():
    """Screw-in stabiliser body, origin on the plate top at the stem axis.
    Stacked closed blocks leave a slot for the stem and a front channel in
    which the wire swings. 0 nylon, 1 steel screw."""
    M = Mesh()
    zc, zt = -2.4, 1.9
    lo, up, slot = rrect(6.7, 13.4, .6, 4, 0, -.4), rrect(6.7, 10.6, .7, 4, 0, .2), rrect(5.8, 7.9, .5, 4)
    a, b = 3.34, 2.91                    # a hair off the blocks above and below: no shared edges
    channel = rounded_poly([(.85, -7.1), (a, -7.1), (a, 6.3), (-a, 6.3), (-a, -7.1), (-.85, -7.1), (-.85, -3.95), (-b, -3.95),
                            (-b, 3.95), (b, 3.95), (b, -3.95), (.85, -3.95)], [.2, .6, .6, .6, .6, .2, .2, .5, .5, .5, .5, .2], 4)
    M.prism(lo, -4.4, C.PCB_TOP + .01, None, ('c', .15, .04), seg=2)
    M.prism(rrect(6.68, 13.38, .6, 4, 0, -.4), zc, -4.4, None, None, [(slot, None, None)])
    M.prism(channel, zt, zc, None, None)
    M.prism(up, 5.6, zt, ('f', .3), None, [(slot, ('c', .2, .05), None)], seg=3)
    # snap hooks cradling the wire bar
    from geometry.switch import _wedge
    for sx in (-1, 1):
        x0, x1 = sorted((sx * 2.0, sx * 3.2))
        _wedge(M, x0, x1, [(-7.05, .02), (-9.8, .02), (-9.8, .22), (-7.05, .22)])
        _wedge(M, x0, x1, [(-9.795, .225), (-9.795, 1.25), (-9.62, 1.42), (-9.42, 1.3), (-9.42, .225)])
    # board mount: front peg, rear tab and screw
    M.prism(rrect(4.2, 3.0, .6, 4, 0, -7.2), -3.9, C.PCB_TOP + .01, ('c', .2, .05), None, seg=2)
    M.prism(circle(1.42, 24, 0, -7.0), -4.9, -6.5, None, ('c', .3, .06), caps=(False, True), seg=2)
    M.prism(rrect(4.8, 4.2, 1.0, 5, 0, 7.8), -3.7, C.PCB_TOP + .01, ('c', .2, .05), None, seg=2)
    M.prism(circle(1.75, 32, 0, 8.0), -2.95, -3.7, ('f', .22), None, [(rounded_poly([(-1.2, -.2), (1.2, -.2), (1.2, .2), (-1.2, .2)], .05, 2).moved(0, 8.0), None, None)], mat=1, seg=3)
    M.fill(rrect(2.4, .4, .05, 2, 0, 8.0).at(0), (), IDENT, -3.3, 1, 1)
    M.prism(circle(.95, 20, 0, 8.0), -4.9, -6.4, mat=1, caps=(False, True))
    return M


def stab_stem():
    """Slider with an MX cross and a fork that rides on the wire."""
    M = Mesh()
    cross = rounded_poly([(x * SW.MALE, y * SW.MALE) for x, y in CROSS], .17, 4)
    M.prism(cross, C.STEM_TOP, 6.2, ('c', .13, .04), None, caps=(True, False), seg=2)
    M.prism(rrect(3.75, 7.4, .45, 4), 6.25, 2.3, ('f', .2), None, seg=3)
    for sx in (-1, 1):
        M.prism(rrect(.85, 6.6, .3, 3, sx * 1.42), 2.35, .1, None, ('f', .25), caps=(False, True), seg=3)
    return M


def stab_wire(s):
    """1.5 mm wire with real bend radii. Origin on the bar axis = pivot."""
    r, end = 1.9, -WIRE_PIVOT[0]
    c = np.linspace(0, math.pi / 2, 9)
    left = [(-s, end), (-s, end - 4.0)] + [(-s + r - r * math.cos(a), r - r * math.sin(a)) for a in c]
    right = [(-x, u) for x, u in left[::-1]]
    P = np.array(left + [(-s * .5, 0), (0, 0), (s * .5, 0)] + right)
    return Mesh().tube(np.column_stack([P, np.zeros(len(P))]), .75, 14)
