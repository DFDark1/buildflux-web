"""Choreography of the film: every moving value as a function of time.

The single source for Blender (build_motion.py) and for the browser (export_web.py), so
the rendered preview and the live version cannot drift apart. No bpy in here.
Lengths in millimetres, angles in degrees, time in seconds.

Four scenes, one camera move. Every scene starts exactly where the previous one ends.
"""
import math
import numpy as np
import config as C
from geometry import layout as L

FPS = 24
SCENES = (('power', 'Power on', 0.0), ('switch', 'Magnetic switch', 7.0), ('inside', 'Inside', 16.5), ('colour', 'Colours', 26.0))
END = 36.0
FRAMES = int(round(END * FPS)) + 1

KEYS = [k['id'] for k in L.KEYS]
N = len(KEYS)
X = np.array([k['x'] for k in L.KEYS])
Y = np.array([k['u'] for k in L.KEYS])
SAMPLE = 'K'                    # the key that is lifted out and cut open
IK = KEYS.index(SAMPLE)
LIFT = 80.0                     # height of the raised sample above its seat
FLOAT = 140.0                   # the board floats this high while it is open, clear of the floor


def ramp(t, a, b):
    """0 before a, 1 after b, with zero speed and acceleration at both ends."""
    x = np.clip((np.asarray(t, float) - a) / (b - a), 0.0, 1.0)
    return x * x * x * (x * (x * 6 - 15) + 10)


def bell(t, a, b, c, d):
    return ramp(t, a, b) * (1 - ramp(t, c, d))


# --------------------------------------------------------------------- camera --
HERO = (4.0, -6.0, 11.0, 31.0, 24.0, 960.0, 0.0)        # the approved hero image
_k = C.deck_to_world(L.BY_ID[SAMPLE]['x'], L.BY_ID[SAMPLE]['u'], LIFT + 4.5)      # raised sample
_i = C.deck_to_world(*L.status_cell(), C.TOP_W)                                     # status indicator
#  time   target x, y, z            azimuth elevation distance  shift
#  azimuth 0 = front of the board, 90 = right side. shift moves the picture to the right
#  in fractions of its width and keeps room for a headline on the left.
POSES = [
    (0.0,  *_i,                       60.0, 25.0, 118.0, .00),
    (1.3,  *_i,                       58.5, 25.0, 126.0, .00),
    (6.0,  *HERO),
    (7.4,  *HERO),
    (9.6,  _k[0], _k[1], _k[2],       25.0, 13.0, 205.0, .15),
    (11.2, _k[0], _k[1], _k[2] + 1,   14.0,  6.5, 142.0, .17),
    (14.4, _k[0], _k[1], _k[2] + 1,    7.0,  5.0, 136.0, .17),
    (15.9, 4.0, -8.0, 36.0,           17.0, 17.0, 880.0, .06),
    (17.4, 0.0, 0.0, 118.0,           25.0, 16.0, 1300.0, .10),
    (18.9, 0.0, 0.0, 172.0,           25.0, 14.0, 1480.0, .13),
    (21.4, 0.0, 0.0, 172.0,            4.0, 11.0, 1470.0, .13),
    (23.4, 0.0, 0.0, 170.0,          -17.0, 14.0, 1460.0, .13),
    (24.8, 0.0, -1.0, 158.0,         -25.0, 19.0, 1450.0, .10),
    (25.8, 1.0, -3.0, 58.0,          -25.6, 33.0, 1230.0, .05),
    (27.0, 2.0, -4.0, 12.0,          -25.0, 47.0, 1010.0, .00),
    (32.0, 3.0, -5.0, 12.0,            2.0, 50.0, 985.0, .00),
    (35.0, *HERO),
    (36.0, *HERO),
]
_SMOOTH = .20                   # seconds; rounds the changes of speed between the poses


def _pchip(x, y, q):
    """Monotone cubic interpolation: holds stay holds, no overshoot."""
    h = np.diff(x); d = np.diff(y, axis=0) / h[:, None]
    m = np.zeros_like(y)
    a, b, w1, w2 = d[:-1], d[1:], (2 * h[1:] + h[:-1])[:, None], (h[1:] + 2 * h[:-1])[:, None]
    same = a * b > 0
    with np.errstate(divide='ignore', invalid='ignore'):
        m[1:-1] = np.where(same, (w1 + w2) / (w1 / np.where(same, a, 1) + w2 / np.where(same, b, 1)), 0)
    i = np.clip(np.searchsorted(x, q, 'right') - 1, 0, len(x) - 2)
    s = np.clip((q - x[i]) / h[i], 0, 1)[:, None]
    H = h[i][:, None]
    return ((1 + 2 * s) * (1 - s) ** 2 * y[i] + s * (1 - s) ** 2 * H * m[i] + s * s * (3 - 2 * s) * y[i + 1] + s * s * (s - 1) * H * m[i + 1])


def _camera_table(rate=240):
    P = np.array(POSES, float)
    y = P[:, 1:].copy(); y[:, 5] = np.log(y[:, 5])         # distances are interpolated by ratio
    pad = 1.5
    q = np.arange(-pad, END + pad + 1e-9, 1 / rate)
    v = _pchip(P[:, 0], y, np.clip(q, 0, END))
    r = int(4 * _SMOOTH * rate); g = np.exp(-.5 * (np.arange(-r, r + 1) / (_SMOOTH * rate)) ** 2); g /= g.sum()
    v = np.stack([np.convolve(np.pad(c, r, 'edge'), g, 'valid') for c in v.T], 1)
    v[:, 5] = np.exp(v[:, 5])
    return q, v


_CQ, _CV = _camera_table()


def camera(t):
    """target x, y, z, azimuth, elevation, distance, shift"""
    return np.array([np.interp(t, _CQ, c) for c in _CV.T])


def camera_position(p):
    a, e = math.radians(p[3]), math.radians(p[4])
    return np.array([p[0] + p[5] * math.cos(e) * math.sin(a), p[1] - p[5] * math.cos(e) * math.cos(a), p[2] + p[5] * math.sin(e)])


# ------------------------------------------------------------- scene 1, power --
STATUS_ON = (.35, .75, 1.15)
WAVE_T = (1.5, 4.1)             # the light runs from the indicator to the far corner
_ind = L.status_cell()
WAVE_R = float(np.max(np.hypot(X - _ind[0], Y - _ind[1]))) + 45


def status(t):
    return np.array([ramp(t, a, a + .30) for a in STATUS_ON])


def backlight(t):
    """level, radius of the lit area in mm"""
    x = np.clip((t - WAVE_T[0]) / (WAVE_T[1] - WAVE_T[0]), 0, 1)
    return float(1 - ramp(t, 4.4, 6.0)), float(-40 + (WAVE_R + 40) * (x * x * (3 - 2 * x)) ** .85)


# ----------------------------------------------------- scene 2, sample of key K --
RISE, SPLIT = (7.7, 9.3), (9.7, 10.9)
SINK = (14.7, 15.9)
PRESSES = ((11.4, 12.4, 12.7, 13.3), (13.55, 13.78, 13.84, 14.1), (14.16, 14.34, 14.38, 14.6))


def sample(t):
    """lift of the rear half, lift of the front half, field lines 0..1, shown"""
    up = ramp(t, *RISE)
    rear = LIFT * up * (1 - ramp(t, *SINK))
    front = LIFT * up * (1 - ramp(t, *SPLIT))
    return np.array([rear, front, bell(t, 10.8, 11.5, 14.45, 14.8), 1.0 if 7.45 <= t <= 16.15 else 0.0])


# ------------------------------------------------------ scene 3, exploded view --
OPEN, HOLD, CLOSE = 17.5, 21.4, 23.3
#  the board opens from the outside in and closes from the inside out: the outer layer
#  always leads, so no part has to pass through another. (start, duration, spread in x)
_WIN = {
    'KEYCAPS': (.00, 1.35, .85), 'SWITCHES': (.65, 1.35, .55), 'STABILIZERS': (1.25, 1.35, 0), 'DIFFUSER': (1.90, 1.35, 0),
    'UPPER_HOUSING': (1.55, 1.35, 0), 'GASKETS': (2.25, 1.30, 0), 'PLATE': (2.25, 1.30, 0), 'FOAM_PLATE': (2.5, 1.3, 0),
    'PCB': (2.30, 1.30, 0), 'FOAM_CASE': (1.95, 1.35, 0), 'LOWER_HOUSING': (1.35, 1.40, 0), 'FASTENERS': (.45, 1.45, 0),
}
_SPAN = HOLD - OPEN
CLOSE_SPEED = 1.75              # closing is faster than opening
TRAVEL = dict(C.LAYERS, DIFFUSER=40, GASKETS=20)     # in the film the gaskets slide off sideways instead
GASKET_SLIDE = 13.0
_x01 = (X - X.min()) / (X.max() - X.min())


def _part(t, start, dur, delay=0.0):
    a = OPEN + start + delay
    up = ramp(t, a, a + dur)
    # closing: the same movement played backwards, faster
    back = HOLD - (np.asarray(t, float) - CLOSE) * CLOSE_SPEED
    return np.where(np.asarray(t, float) < CLOSE, up, ramp(back, a, a + dur))


def layer(t, name):
    s, d, _ = _WIN[name]
    return float(_part(t, s, d)) * TRAVEL[name]


def screw_drift(d):
    """The screws sit upright in the case, not square to the tilted deck. On their way out they
    follow their holes and then swing in line with the other layers. d: travel in mm (negative)"""
    return d * C.TAN * float(1 - ramp(-d, 34, 92))


def gasket_slide(t):
    return float(_part(t, 3.0, .85)) * GASKET_SLIDE


def hover(t):
    return FLOAT * float(ramp(t, 16.4, 18.2) * (1 - ramp(t, 24.6, 26.0)))


# ------------------------------------------------------------ scene 4, colours --
COLOURWAYS = ('Obsidian', 'Chalk', 'Cobalt', 'Obsidian')
WAVES = (27.0, 29.7, 32.4)
SPEED = 235.0                   # mm per second
DIP = 3.0
DOWN, UP = .20, .34             # seconds a key needs down and up again
_dir = np.array([C.GRID_W, -C.GRID_D]) / math.hypot(C.GRID_W, C.GRID_D)
S0 = float(np.min(X * _dir[0] + Y * _dir[1]))
S = X * _dir[0] + Y * _dir[1] - S0       # distance of every key along the diagonal, Esc first


def fronts(t):
    """Position of the three colour fronts along the diagonal, in mm from Esc."""
    return np.array([SPEED * (t - w - DOWN) for w in WAVES])


def keys(t):
    """press, lift of the cap, lift of the switch (mm) and colour phase 0..3 of every key"""
    press, phase = np.zeros(N), np.zeros(N)
    for w in WAVES:
        tau = t - w - S / SPEED
        press += DIP * ramp(tau, 0, DOWN) * (1 - ramp(tau, DOWN, DOWN + UP))
        phase += ramp(tau, DOWN - .05, DOWN + .07)
    press[IK] += C.TRAVEL * max(bell(t, *p) for p in PRESSES)
    s, d, w = _WIN['KEYCAPS']; cap = _part(t, s, d, w * _x01) * TRAVEL['KEYCAPS']
    s, d, w = _WIN['SWITCHES']; sw = _part(t, s, d, w * _x01) * TRAVEL['SWITCHES']
    return press, cap, sw, phase


def share(t, i):
    """How much of the board currently wears colourway i (0..3)."""
    ph = keys(t)[3]
    return float(np.mean(np.clip(1 - np.abs(ph - i), 0, 1)))


# --------------------------------------------------------------------- lights --
#  lamps that also light the floor in the hero image. In the film the floor gets its own copy,
#  which fades when the lens moves away: otherwise the lamp appears as a hard patch in the floor
FLOOR_COPY = ('Overhead_Key', 'Chamfer_Front', 'Chamfer_Right', 'Cap_Fronts')
#  these lamps stay opposite the lens, as if the board stood on a turntable
FOLLOW = ('Floor_Glow', 'Backdrop_Glow', 'Rear_Rim', 'Stack_Plate')


def turn(t):
    """How far the camera has moved round the board and up, compared with the hero view."""
    p = camera(t)
    return p[3] - HERO[3], p[4] - HERO[4]


def lights(t):
    """Level of every lamp relative to the approved hero set, plus the lamps of the film."""
    away = float(bell(t, 7.6, 9.0, 14.7, 16.3))                    # the studio steps back for the sample
    dark, black = 1 - .93 * away, 1 - away
    opened = float(bell(t, 16.6, 18.4, 24.0, 25.8))                 # broad light for the open board
    on = lambda a, b: float(ramp(t, a, b)) * dark
    hint = .045 * float(ramp(t, 1.5, 3.0))                         # outlines of the board in the dark
    v = {
        'Chamfer_Front': on(3.3, 4.6), 'Front_Edge': on(3.5, 4.8), 'Chamfer_Right': on(3.1, 4.4), 'Rear_Rim': hint + (1 - hint) * on(3.9, 5.2),
        'Top_Sheen': on(4.3, 5.8), 'Overhead_Key': on(4.4, 5.9), 'Cap_Fronts': on(4.5, 6.0),
        'Floor_Glow': on(4.2, 6.0) / dark * black, 'Backdrop_Glow': on(4.2, 6.0) / dark * black * (1 + 1.6 * opened), 'World': on(4.2, 6.0),
        'Stack_Key': opened, 'Stack_Rim': opened, 'Stack_Fill': opened, 'Stack_Plate': opened,
    }
    s = float(bell(t, 8.0, 9.4, 14.7, 15.9))
    v.update({'Sample_Key': s, 'Sample_Fill': s, 'Sample_Back': s, 'Sample_Front': s})
    near = 1 - float(ramp(abs(turn(t)[0]), 3, 24))                  # 1 as long as the lens is near the hero position
    v.update({n + '_Floor': v[n] * near for n in FLOOR_COPY})
    return v


def exposure(t):
    """Stops. A light keyboard needs less light than a black one, as in a real studio."""
    return -.50 * share(t, 1) - .05 * share(t, 2)


LIGHTS = tuple(lights(0.0))


def times():
    return np.arange(FRAMES) / FPS


def focus(t):
    """Focus distance as a fraction of the camera distance: hero depth of field, sample cut face."""
    return .9465 + (1 - .9465) * float(bell(t, 7.6, 9.4, 14.8, 16.6))
