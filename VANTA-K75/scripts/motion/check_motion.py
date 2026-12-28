"""Checks of the film (read only).

    blender -b motion.blend -P scripts/motion/check_motion.py -- --part path
    blender -b motion.blend -P scripts/motion/check_motion.py -- --part collide [--share 1/4]

path     camera and channels: start, joins, smoothness, distance to all parts, last picture
collide  no part passes through another while the board opens and while keys are pressed.
         Closing is the opening played backwards, so it needs no test of its own
"""
import argparse
import json
import math
import os
import re
import sys
import time
import numpy as np
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
import config as C
from motion import timeline as T

ap = argparse.ArgumentParser()
ap.add_argument('--part', default='path', choices=('path', 'collide'))
ap.add_argument('--share', default='1/1', help='i/n: test only every n-th frame, starting with the i-th')
ap.add_argument('--tol', type=float, default=.03)
ap.add_argument('--json')
a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:])
T0 = time.time(); sc = bpy.context.scene; O = bpy.data.objects
prod = bpy.data.collections['VANTA_K75']
results = []


def check(name, ok, detail=''):
    results.append(dict(name=name, ok=bool(ok), detail=str(detail)))
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail != '' else ''))


def path():
    dt = 1 / 240
    t = np.arange(0, T.END + dt / 2, dt)
    P = np.array([T.camera(x) for x in t]); pos = np.array([T.camera_position(p) for p in P])
    h = np.array(T.HERO)
    for name, at in (('scene 1 ends on the approved hero view', 6.75), ('the film ends on the approved hero view', T.END)):
        e = np.abs(T.camera(at) - h)
        check(name, e[:3].max() < .05 and e[3:5].max() < .01 and e[5] < .1 and e[6] < 1e-4, f'{e[:3].max():.3f} mm, {e[3:5].max():.4f} deg')
    # what the viewer feels: how fast the picture changes, relative to the distance of the subject
    rel = np.linalg.norm(np.diff(pos, axis=0), axis=1) / dt / P[1:, 5]
    acc = np.abs(np.diff(rel)) / dt
    check('camera speed changes without jerks', acc.max() < 6, f'top speed {rel.max():.2f}, hardest change {acc.max():.2f} per second, at {t[acc.argmax()]:.2f} s')
    joins = [s[2] for s in T.SCENES[1:]]
    check('no pause and no jump at the joins between scenes', all(rel[int(j / dt)] < rel.max() for j in joins), ', '.join(f'{j:g} s: {rel[int(j / dt)]:.2f}' for j in joins))
    # saved keyframes against the timeline
    worst = 0
    for f in range(0, T.FRAMES, 24):
        sc.frame_set(f); M = sc.camera.matrix_world
        worst = max(worst, float(np.linalg.norm(np.array(M.translation) / C.UNIT - T.camera_position(T.camera(f / T.FPS)))))
    check('keyframes in the file equal the timeline', worst < .01, f'{worst:.4f} mm')
    # outer layers always lead
    up = ['STABILIZERS', 'UPPER_HOUSING', 'DIFFUSER', 'PLATE', 'FOAM_PLATE', 'PCB', 'FOAM_CASE', 'LOWER_HOUSING', 'FASTENERS']
    tt = np.arange(T.OPEN - .2, T.CLOSE + 2.6, 1 / 48); bad = 0.0
    for x in tt:
        k = T.keys(x); v = [T.layer(x, n) for n in up]
        bad = max(bad, float(np.max(k[2] - k[1])), float(v[0] - k[2].min()) if k[2].min() < v[0] else 0, float(np.max(np.diff(v))))
    check('layers never overtake each other', bad < 1e-6, f'{bad:.3f} mm')
    e = max(float(np.abs(np.array(T.keys(x)[:3])).max()) for x in (0, 6.75, 16.45, 26.2, 36)) + abs(T.hover(26.2)) + T.sample(16.4)[:2].max()
    check('board is complete and back on the desk between the scenes', e < 1e-6, f'{e:.4f} mm')
    # distance between lens and parts
    near = (1e9, 0, '')
    for f in range(0, T.FRAMES, 12):
        sc.frame_set(f); c = sc.camera.matrix_world.translation
        for o in prod.all_objects:
            if o.type != 'MESH' or o.hide_render:
                continue
            q = o.matrix_world.inverted() @ c
            lo, hi = Vector(o.bound_box[0]), Vector(o.bound_box[6])
            d = (q - Vector([min(max(q[i], lo[i]), hi[i]) for i in range(3)])).length / C.UNIT
            if d < near[0]:
                near = (d, f / T.FPS, o.name)
    check('camera keeps clear of every part', near[0] > 40, f'closest {near[0]:.0f} mm to {near[2]} at {near[1]:.1f} s')
    # nothing sinks into the floor
    low = (1e9, 0)
    for f in range(int(16 * T.FPS), int(26.5 * T.FPS), 3):
        sc.frame_set(f)
        for n in ('FOOT_Front_L', 'FOOT_Rear_R', 'SCREW_01', 'SCREW_08', 'HOUSING_Lower'):
            o = O[n]; z = min((o.matrix_world @ Vector(b)).z for b in o.bound_box) / C.UNIT
            low = min(low, (z, f / T.FPS))
    check('nothing sinks into the floor', low[0] > -.02, f'lowest point {low[0]:.2f} mm at {low[1]:.1f} s')


SKIP = re.compile(r'(LEGEND_|Silkscreen|Traces|Gold|ID_Text|Wordmark|SAMPLE_|PCB_Cap|PCB_Decoupling|PCB_LED|PCB_Passive|PCB_Status)')
INTENDED = {
    ('HOUSING_Upper', 'SCREW'): 'thread in the bosses', ('PCB_Board', 'PCB_USB_C'): 'solder tabs', ('PCB_Board', 'STAB_Housing'): 'screw in the board',
    ('PLATE_Aluminium', 'SW_LowerHousing'): 'snap clips, which bend in reality',
    ('HOUSING_Lower', 'PCB_USB_C'): 'socket leaves its opening straight up; in reality the board is tilted out',
    ('PLATE_Aluminium', 'STAB_Housing'): 'screw tab is wider than the opening; in reality the plate comes off over it',
    ('FILM_Backlight', 'STAB_Housing'): 'as above',
}


def kind(n):
    n = re.sub(r'^SW_.+_(\w+)$', r'SW_\1', n)
    n = re.sub(r'^(CAP|SCREW|FOOT|GASKET|PCB_Sensor|PCB_Multiplexer|STATUS_Segment)_.*$', r'\1', n)
    return re.sub(r'^STAB_.+_(\w+)$', r'STAB_\1', n)


def collide():
    i, n = (int(x) for x in a.share.split('/'))
    frames = list(range(int(T.OPEN * T.FPS), int(T.HOLD * T.FPS) + 1, 2)) + [int((w + d) * T.FPS) for w in T.WAVES[:1] for d in (.15, .3, .6, .9)]
    frames = frames[i - 1::n]
    obs = [o for o in prod.all_objects if o.type == 'MESH' and not SKIP.search(o.name)]
    base = {}
    for o in obs:
        if o.data.name not in base:
            me = o.data; me.calc_loop_triangles()
            t = np.empty(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('vertices', t)
            co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co)
            base[me.name] = (co.reshape(-1, 3) / C.UNIT, t.reshape(-1, 3).tolist())
    bad, tested, last = {}, 0, {}
    for f in frames:
        sc.frame_set(f); inv = O['DECK'].matrix_world.inverted()
        D, lo, hi, tree = [], [], [], {}
        for o in obs:
            M = np.array(inv @ o.matrix_world); co, tri = base[o.data.name]
            w = co @ M[:3, :3].T + M[:3, 3] / C.UNIT
            D.append((w, tri)); lo.append(w.min(0)); hi.append(w.max(0))
        lo, hi = np.array(lo), np.array(hi)

        def bvh(k):
            if k not in tree:
                tree[k] = BVHTree.FromPolygons(D[k][0].tolist(), D[k][1])
            return tree[k]
        for p in range(len(obs)):
            m = np.all((lo[p] < hi[p + 1:]) & (lo[p + 1:] < hi[p]), axis=1)
            for q in (p + 1 + np.nonzero(m)[0]).tolist():
                pair = tuple(sorted((kind(obs[p].name), kind(obs[q].name))))
                if pair in INTENDED:
                    continue
                # an unchanged relative position was tested before
                key = (p, q); rel = tuple(np.round(lo[q] - lo[p], 3))
                if last.get(key) == rel:
                    continue
                last[key] = rel; tested += 1
                if not bvh(p).overlap(bvh(q)):
                    continue
                for x, y in ((p, q), (q, p)):
                    w = D[x][0]; w = w[np.all((w > lo[y]) & (w < hi[y]), axis=1)]
                    if len(w) > 1500:
                        w = w[np.linspace(0, len(w) - 1, 1500).astype(int)]
                    for v in w:
                        v = Vector(v); c, nr, _, d = bvh(y).find_nearest(v)
                        if d > a.tol and (v - c).dot(nr) < -.92 * d:
                            hits, s, dr = 0, v, Vector((.123, .291, .949)).normalized()
                            while True:
                                h = bvh(y).ray_cast(s, dr)
                                if h[0] is None:
                                    break
                                hits += 1; s = h[0] + dr * 1e-4
                            if hits % 2 and d > bad.get(pair, (0,))[0]:
                                bad[pair] = (round(d, 3), f / T.FPS, obs[p].name, obs[q].name)
    for k, v in bad.items():
        print('  OVERLAP', k, *v)
    check(f'no part passes through another ({len(frames)} moments, {tested} pairs in motion)', not bad, f'{len(bad)} kinds' if bad else '')


dict(path=path, collide=collide)[a.part]()
print(f'DONE {a.part} {time.time() - T0:.1f}s  {sum(r["ok"] for r in results)}/{len(results)} passed')
if a.json:
    json.dump(dict(file=os.path.basename(bpy.data.filepath), checks=results), open(a.json, 'w'), indent=1)
