"""Automatic geometry checks on the saved master file (read only).

    blender -b master.blend -P scripts/verification/check_geometry.py -- --part mesh
    blender -b master.blend -P scripts/verification/check_geometry.py -- --part collide [--press 3.8]
    blender -b master.blend -P scripts/verification/check_geometry.py -- --part support

mesh     integrity of every unique mesh, layout, alignment, hierarchy
collide  every pair of parts whose bounds touch is tested for interpenetration
support  no part floats: following contacts from part to part always ends at the lower case
"""
import argparse
import heapq
import json
import math
import os
import re
import sys
import time
import numpy as np
import bpy
from mathutils.bvhtree import BVHTree
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
import config as C
from geometry import layout as L

ap = argparse.ArgumentParser()
ap.add_argument('--part', default='mesh', choices=('mesh', 'collide', 'support'))
ap.add_argument('--press', type=float, default=0.0)
ap.add_argument('--tol', type=float, default=0.02, help='mm of overlap treated as contact')
ap.add_argument('--points', type=int, default=10000, help='most vertices tested per pair and direction')
ap.add_argument('--json')
a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:])
T0 = time.time()
O = bpy.data.objects
prod = bpy.data.collections['VANTA_K75']
bpy.context.window.scene = bpy.data.scenes['00_Assembly']
for k in L.KEYS:
    O['CAP_' + k['id']]['press_mm'] = a.press
    O['CAP_' + k['id']].update_tag()
bpy.context.view_layer.update()
inv = O['DECK'].matrix_world.inverted()
results = []


def check(name, ok, detail=''):
    results.append(dict(name=name, ok=bool(ok), detail=str(detail)))
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail != '' else ''))


def arrays(me):
    co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co)
    return co.reshape(-1, 3)


def part_mesh():
    meshes = [m for m in {o.data for o in prod.all_objects if o.type == 'MESH'}]
    flat = re.compile(r'(Silkscreen|Traces|Gold|ID_Text|Wordmark_Front|Engraving)')     # printed or plated films, open on purpose
    degenerate, over, inverted, flipped, openm, loose = {}, {}, [], {}, {}, {}
    vol = {}
    for me in meshes:
        co = arrays(me) * 1000
        fe = np.empty(len(me.loops), int); me.loops.foreach_get('edge_index', fe)
        cnt = np.bincount(fe, minlength=len(me.edges))
        b, o3 = int((cnt == 1).sum()), int((cnt > 2).sum())
        ar = np.empty(len(me.polygons)); me.polygons.foreach_get('area', ar)
        z = int((ar * 1e6 < 1e-9).sum())
        if z: degenerate[me.name] = z
        if o3: over[me.name] = o3
        if int((cnt == 0).sum()): loose[me.name] = int((cnt == 0).sum())
        if b and not flat.search(me.name): openm[me.name] = b
        # signed volume from triangles
        me.calc_loop_triangles()
        tri = np.empty(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('vertices', tri)
        t = co[tri.reshape(-1, 3)]
        v = float(np.einsum('ij,ij->i', t[:, 0], np.cross(t[:, 1], t[:, 2])).sum() / 6)
        vol[me.name] = v
        if not flat.search(me.name) and v <= 0: inverted.append(me.name)
        # shading normals must agree with the faces they belong to
        fn = np.empty(len(me.polygons) * 3); me.polygons.foreach_get('normal', fn)
        cn = np.empty(len(me.loops) * 3); me.corner_normals.foreach_get('vector', cn)
        lt = np.empty(len(me.polygons), int); me.polygons.foreach_get('loop_total', lt)
        d = np.einsum('ij,ij->i', np.repeat(fn.reshape(-1, 3), lt, 0), cn.reshape(-1, 3))
        good = np.repeat(ar * 1e6 > 1e-6, lt)
        bad = int((d[good] < 0).sum())
        if bad: flipped[me.name] = bad
    n = len(meshes)
    check(f'no zero-area faces ({n} unique meshes)', not degenerate, degenerate or '')
    check('no edges shared by more than two faces', not over, over or '')
    check('no loose edges', not loose, loose or '')
    check('solid parts have outward faces (positive volume)', not inverted, inverted or '')
    check('shading normals agree with their faces', not flipped, flipped or '')
    print('INFO meshes with open borders (parts built from interlocking shells):', openm)
    # layout and alignment, measured on the real objects
    P = lambda o: np.array(inv @ o.matrix_world.translation) * 1000
    caps = [o for o in prod.all_objects if o.name.startswith('CAP_')]
    check('82 keycaps, 82 switches, 82 sensors, 82 LEDs', [len(caps)] + [sum(bool(re.match(p, o.name)) for o in prod.all_objects) for p in (r'SW_[^_]+(_[^_]+)?_Stem$', r'PCB_Sensor_', r'PCB_LED_')] == [82] * 4)
    e = max(np.hypot(*(P(O['CAP_' + k['id']])[:2] - (k['x'], k['u']))) for k in L.KEYS)
    check('keycaps sit on their layout position (assembly tolerance 0.05 mm)', e < .05, f'max {e:.3f} mm')
    e = max(np.hypot(*(P(O['PCB_Sensor_' + k['id']]) - P(O[f'SW_{k["id"]}_Magnet']))[:2]) for k in L.KEYS)
    check('every Hall sensor is on its magnet axis', e < .001, f'max {e:.4f} mm')
    from geometry.switch import MAGNET
    s = O['PCB_Sensor_G']; top = (inv @ s.matrix_world @ Vector((0, 0, max(v.co.z for v in s.data.vertices)))).z * 1000
    g = MAGNET['h0'] - top
    check('magnet approaches the sensor without touching', g - C.TRAVEL > .3, f'gap {g:.2f} mm at rest, {g - C.TRAVEL:.2f} mm fully pressed')
    missing = [k['id'] for k in L.KEYS if k['legend'] and not O.get('LEGEND_' + k['id'])]
    check('81 legends present (space bar is blank by design)', not missing and sum(o.name.startswith('LEGEND_') for o in prod.all_objects) == 81, missing or '')
    z = []
    for o in prod.all_objects:
        if o.type == 'MESH':
            M = np.array(o.matrix_world); w = (arrays(o.data) @ M[:3, :3].T + M[:3, 3]) * 1000
            z += [w.min(0), w.max(0)]
    z = np.array(z)
    check('stands on the desk: lowest point at z = 0', abs(z[:, 2].min()) < .01, f'{z[:, 2].min():.4f} mm')
    print(f'INFO overall size {np.ptp(z[:, 0]):.2f} x {np.ptp(z[:, 1]):.2f} x {np.ptp(z[:, 2]):.2f} mm')
    orphan = [o.name for o in prod.all_objects if o.parent is None and o.name != 'VANTA_K75_ROOT']
    check('every part belongs to one hierarchy', not orphan, orphan or '')
    sc = [o.name for o in prod.all_objects if o.type == 'MESH' and max(abs(s - 1) for s in o.matrix_world.to_scale()) > 1e-4]
    check('no hidden object scaling', not sc, sc[:4] or '')
    print('VOLUMES', json.dumps({k: round(v, 2) for k, v in vol.items()}))


# contacts that are meant to be there, with the reason
INTENDED = {
    ('HOUSING_Upper', 'SCREW'): 'thread engagement in the bosses',
    ('PCB_Board', 'PCB_USB_C'): 'solder tabs',
    ('PCB_Board', 'STAB_Housing'): 'stabiliser screw in its board hole',
}


def kind(n):
    n = re.sub(r'^SW_.+_(\w+)$', r'SW_\1', n)
    n = re.sub(r'^(CAP|LEGEND|SCREW|FOOT|GASKET|PCB_Sensor|PCB_LED|PCB_Cap|PCB_Decoupling|PCB_Multiplexer|PCB_Status_LED|STATUS_Segment)_.*$', r'\1', n)
    return re.sub(r'^STAB_.+_(\w+)$', r'STAB_\1', n)


CONTACTS = []


def placed(skip=None):
    """All parts in deck coordinates (mm) with their bounds; search trees are built on demand."""
    obs = [o for o in prod.all_objects if o.type == 'MESH' and not (skip and skip.search(o.name))]
    faces, trees = {}, {}
    data, lo, hi = [], [], []
    for o in obs:
        me = o.data
        if me.name not in faces:
            me.calc_loop_triangles()
            t = np.empty(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('vertices', t)
            faces[me.name] = (arrays(me), t.reshape(-1, 3).tolist())
        co, f = faces[me.name]
        M = np.array(inv @ o.matrix_world)
        w = (co @ M[:3, :3].T + M[:3, 3]) * 1000
        data.append((w, f)); lo.append(w.min(0)); hi.append(w.max(0))

    def tree(i):
        if i not in trees:
            trees[i] = BVHTree.FromPolygons(data[i][0].tolist(), data[i][1])
        return trees[i]
    return obs, data, np.array(lo), np.array(hi), tree


def neighbours(lo, hi, reach=0.0):
    """Pairs of parts whose bounds come closer than reach."""
    for i in range(len(lo)):
        m = np.all((lo[i] < hi[i + 1:] + reach) & (lo[i + 1:] < hi[i] + reach), axis=1)
        yield from ((i, i + 1 + int(j)) for j in np.nonzero(m)[0])


def part_support(reach=.6, limit=.1):
    obs, data, lo, hi, tree = placed()

    def gap(i, j, best):
        """Smallest distance from the vertices of i to the surface of j, if below best."""
        w = data[i][0]
        w = w[np.all((w > lo[j] - best) & (w < hi[j] + best), axis=1)]
        if len(w) > 400:
            w = w[np.linspace(0, len(w) - 1, 400).astype(int)]
        for v in w:
            d = tree(j).find_nearest(v, best)[3]
            best = best if d is None else min(best, d)
            if best < 1e-3:
                break
        return best
    near = {i: [] for i in range(len(obs))}
    for i, j in neighbours(lo, hi, reach):
        g = gap(j, i, gap(i, j, reach))
        if g < reach:
            near[i].append((j, g)); near[j].append((i, g))
    # for every part: the route to the lower case whose widest gap is smallest
    start = next(i for i, o in enumerate(obs) if o.name == 'HOUSING_Lower')
    widest, queue = {start: 0.0}, [(0.0, start)]
    while queue:
        d, i = heapq.heappop(queue)
        for j, g in near[i]:
            if max(d, g) < widest.get(j, math.inf):
                widest[j] = max(d, g)
                heapq.heappush(queue, (widest[j], j))
    order = sorted(((widest.get(i, math.inf), o.name) for i, o in enumerate(obs)), reverse=True)
    check(f'no part floats: contacts lead to the lower case with gaps of {limit} mm at most', order[0][0] < limit + 1e-3,
          f'{len(obs)} parts, widest: ' + ', '.join(f'{n} {d:.3f} mm' for d, n in order[:4]))


def part_collide():
    obs, data, lo, hi, tree = placed(re.compile(r'(LEGEND_|Silkscreen|Traces|Gold|ID_Text|Wordmark)'))
    pairs = list(neighbours(lo, hi))

    def depth(i, j):
        """Deepest vertex of i behind the surface of j, in mm."""
        w = data[i][0]
        w = w[np.all((w > lo[j]) & (w < hi[j]), axis=1)]
        if len(w) > a.points:
            w = w[np.linspace(0, len(w) - 1, a.points).astype(int)]
        best = 0.0
        for v in w:
            p, n, _, d = tree(j).find_nearest(Vector(v))
            if d > best and (Vector(v) - p).dot(n) < -.92 * d:
                # confirm with a second opinion: count surface crossings
                hits, q = 0, Vector(v)
                dr = Vector((.123, .291, .949)).normalized()
                while True:
                    h = tree(j).ray_cast(q, dr)
                    if h[0] is None: break
                    hits += 1; q = h[0] + dr * 1e-4
                if hits % 2:
                    best = d
        return best
    rep = {}
    for i, j in pairs:
        if not tree(i).overlap(tree(j)):
            continue
        k = tuple(sorted((kind(obs[i].name), kind(obs[j].name))))
        d = max(depth(i, j), depth(j, i))
        r = rep.setdefault(k, [0, 0.0, ''])
        r[0] += 1
        if d >= r[1]:
            r[1], r[2] = d, f'{obs[i].name} / {obs[j].name}'
    print(f'INFO {len(obs)} parts, {len(pairs)} close pairs tested, keys pressed {a.press} mm')
    bad = []
    for k, (n, d, ex) in sorted(rep.items(), key=lambda t: -t[1][1]):
        why = INTENDED.get(k)
        state = 'intended' if why else 'contact' if d <= a.tol else 'OVERLAP'
        print(f'  {state:9s} {k[0]} <> {k[1]}  x{n}  depth {d:.3f} mm  ({why or ex})')
        if state == 'OVERLAP': bad.append(k)
        CONTACTS.append(dict(parts=list(k), state=state, pairs=n, deepest_mm=round(d, 4), note=why or ex))
    check(f'no part interpenetrates another by more than {a.tol} mm', not bad, bad or '')


dict(mesh=part_mesh, collide=part_collide, support=part_support)[a.part]()
print(f'DONE {a.part} {time.time() - T0:.1f}s  {sum(r["ok"] for r in results)}/{len(results)} passed')
if a.json:
    out = dict(master=os.path.basename(bpy.data.filepath), checks=results)
    if a.part == 'collide':
        out.update(keys_pressed_mm=a.press, tolerance_mm=a.tol, contacts=CONTACTS)
    json.dump(out, open(a.json, 'w'), indent=1)
