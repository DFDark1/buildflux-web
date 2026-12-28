"""Checks on the finished images.

    blender -b --factory-startup master.blend -P scripts/verification/check_renders.py -- [--dir renders/final] [--shots 02_Hero,...] [--json out.json]

Every shot   present, at least 2560 x 1440, lossless 8 bit RGB PNG, share of clipped and crushed pixels
All shots    no folder path or computer name stored inside the files
01_Overhead  each legend is located through the camera and its contrast against
             the cap around it is measured (WCAG ratio on the rendered pixels),
             and the colour of every cap top and of the case is sampled
"""
import argparse
import json
import os
import struct
import sys
import time
import numpy as np
import bpy

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
import config as C
from geometry import layout as L82
ap = argparse.ArgumentParser()
ap.add_argument('--dir', default=os.path.join(ROOT, 'renders', 'final'))
ap.add_argument('--shots', default='01_Overhead,02_Hero,03_Side_Profile,04_Macro_Escape,05_Underside')
ap.add_argument('--json')
a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
T0, results, extra = time.time(), [], {}


def check(name, ok, detail=''):
    results.append(dict(name=name, ok=bool(ok), detail=str(detail)))
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail != '' else ''))


def load(path):
    im = bpy.data.images.load(path)
    im.colorspace_settings.name = 'Non-Color'            # keep the display values of the file
    w, h = im.size
    px = np.empty(w * h * im.channels, np.float32); im.pixels.foreach_get(px)
    px = px.reshape(h, w, im.channels)[..., :3]
    bpy.data.images.remove(im)
    return px


def notes(path):
    """Text entries stored next to the pixels, for example the render time."""
    b, o, out = open(path, 'rb').read(), 8, {}
    while o < len(b):
        n, t = struct.unpack('>I4s', b[o:o + 8])
        if t in (b'tEXt', b'iTXt', b'zTXt'):
            k, _, v = b[o + 8:o + 8 + n].partition(b'\0')
            out[k.decode('latin-1')] = v.decode('latin-1')
        o += 12 + n
    return out


def luminance(p):
    l = np.where(p <= .04045, p / 12.92, ((p + .055) / 1.055) ** 2.4)
    return l @ np.array([.2126, .7152, .0722], np.float32)


def grow(m, n):
    for _ in range(n):
        q = m.copy()
        q[1:] |= m[:-1]; q[:-1] |= m[1:]; q[:, 1:] |= m[:, :-1]; q[:, :-1] |= m[:, 1:]
        m = q
    return m


def legends(px):
    sc = bpy.data.scenes['01_Overhead']
    bpy.context.window.scene = sc
    bpy.context.view_layer.update()
    cam = sc.camera
    inv = np.array(cam.matrix_world.inverted())
    H, W = px.shape[:2]
    Y = luminance(px)
    rng = np.random.default_rng(1)
    out = {}
    for o in bpy.data.collections['LEGENDS'].objects:
        me = o.data
        me.calc_loop_triangles()
        co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co)
        co = np.c_[co.reshape(-1, 3), np.ones(len(me.vertices))]
        q = co @ (inv @ np.array(o.matrix_world)).T
        s = cam.data.ortho_scale
        P = np.c_[(q[:, 0] / s + .5) * W, (q[:, 1] / s * W / H + .5) * H]
        t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', t)
        T = P[t.reshape(-1, 3)]
        e1, e2 = T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]
        ar = np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]) / 2
        k = rng.choice(len(T), int(ar.sum() * 25) + 200, p=ar / ar.sum())
        r = np.sqrt(rng.random((len(k), 1))); u = rng.random((len(k), 1))
        S = T[k, 0] * (1 - r) + T[k, 1] * r * (1 - u) + T[k, 2] * r * u
        lo, hi = np.floor(P.min(0)).astype(int) - 8, np.ceil(P.max(0)).astype(int) + 8
        m = np.zeros((hi[1] - lo[1], hi[0] - lo[0]), bool)
        i = np.floor(S).astype(int) - lo
        m[i[:, 1], i[:, 0]] = True
        core = ~grow(~m, 1)
        ring = grow(m, 6) & ~grow(m, 3)
        y = Y[lo[1]:hi[1], lo[0]:hi[0]]
        f, b = float(np.median(y[core if core.sum() > 8 else m])), float(np.median(y[ring]))
        out[o.name[7:]] = dict(contrast=round((max(f, b) + .05) / (min(f, b) + .05), 2), height_px=round(float(np.ptp(P[:, 1])), 1), core_px=int(core.sum()))
    return out


def colours(px):
    """Median rendered colour per key group and of the case top, in display values."""
    cam = bpy.data.scenes['01_Overhead'].camera
    inv = np.array(cam.matrix_world.inverted())
    H, W = px.shape[:2]
    s = cam.data.ortho_scale

    def patch(obj, x, y, z, r=3):
        q = inv @ np.array(bpy.data.objects[obj].matrix_world) @ np.array([x * C.UNIT, y * C.UNIT, z * C.UNIT, 1])
        i, j = int((q[0] / s + .5) * W), int((q[1] / s * W / H + .5) * H)
        return np.median(px[j - r:j + r + 1, i - r:i + r + 1].reshape(-1, 3), 0)
    group = {'alpha': [], 'mod': [], 'accent': []}
    for k in L82.KEYS:
        group[k['group']].append(patch('CAP_' + k['id'], 0, -3, 9))        # below the legend
    hw, hd = C.CASE_W / 2 - 4.5, C.CASE_D / 2 - 4.5
    group['case'] = [patch('DECK', x, y, C.TOP_W) for x, y in [(sx * hw, y) for sx in (-1, 1) for y in (-40, 0, 40)] + [(x, sy * hd) for sy in (-1, 1) for x in (-100, 0, 100)]]
    med = {k: np.median(np.array(v), 0) for k, v in group.items()}
    return {k: dict(rendered='#' + ''.join(f'{int(round(c * 255)):02X}' for c in v), specified=C.COLORS['upper' if k == 'case' else k], samples=len(group[k]), luminance=round(float(luminance(v[None])[0]), 4)) for k, v in med.items()}


private = {}
for n in a.shots.split(','):
    f = os.path.join(a.dir, n + '.png')
    if not os.path.exists(f):
        check(f'{n}.png exists', False)
        continue
    with open(f, 'rb') as fh:
        hd = fh.read(33)
    w, h, depth, kind = struct.unpack('>IIBB', hd[16:26])
    leak = [k for k, v in notes(f).items() if k in ('File', 'Hostname') or ':\\' in v or '/home/' in v or '/Users/' in v]
    if leak:
        private[n] = leak
    px = load(f)
    y = luminance(px)
    clip, crush = float((px.min(2) >= 254 / 255).mean() * 100), float((px.max(2) <= 3 / 255).mean() * 100)
    check(f'{n}.png complete', hd[:8] == b'\x89PNG\r\n\x1a\n' and w >= 2560 and h >= 1440 and depth == 8 and kind == 2 and clip < .5 and crush < 5,
          f'{w} x {h}, {os.path.getsize(f) / 1e6:.1f} MB, blown out {clip:.3f} %, pure black {crush:.3f} %, mean luminance {y.mean():.3f}')
    extra[n] = dict(width=w, height=h, mb=round(os.path.getsize(f) / 1e6, 1), clipped_pct=round(clip, 3), black_pct=round(crush, 3), mean_luminance=round(float(y.mean()), 4))
    if n == '01_Overhead':
        L = legends(px)
        lo = sorted(L.items(), key=lambda t: t[1]['contrast'])
        check('all 81 legends legible in the overhead (contrast 4.5:1 or better)', len(L) == 81 and lo[0][1]['contrast'] >= 4.5,
              f'lowest {[(k, v["contrast"]) for k, v in lo[:4]]}, median {np.median([v["contrast"] for v in L.values()]):.1f}, smallest word height {min(v["height_px"] for v in L.values()):.0f} px')
        extra['legend_contrast'] = L
        K = extra['colours'] = colours(px)
        print('INFO rendered colours ' + ', '.join(f'{k} {v["rendered"]} (specified {v["specified"]})' for k, v in K.items()))
        r = K['alpha']['luminance'] / K['mod']['luminance']
        check('charcoal and black keys are clearly apart (luminance ratio 1.5 or better)', r >= 1.5, f'{r:.2f}, palette 2.02')

check('no folder path or computer name stored inside the images', not private, private or '')
print(f'DONE renders {time.time() - T0:.1f}s  {sum(r["ok"] for r in results)}/{len(results)} passed')
if a.json:
    json.dump(dict(checks=results, images=extra), open(a.json, 'w'), indent=1)
