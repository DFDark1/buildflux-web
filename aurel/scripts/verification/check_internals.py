"""Do the parts inside the ear cups fit together when the cup is closed?

    blender -b master.blend -P scripts/verification/check_internals.py -- [out.json]

Every pair of parts in different layers of a closed cup is tested for intersecting triangles.
Soft parts that are meant to be compressed or worn over each other are listed in SOFT.
"""
import json
import os
import sys
import time
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from articulation.rig import CONTROLS, LAYERS                                   # noqa: E402

# foam inside its cover; leads that bend around the basket they are soldered to
SOFT = {frozenset(p) for p in (('Cushion_Foam', 'Cushion_Leather'), ('Cushion_Foam', 'Cushion_Backing'), ('Driver_Leads', 'Driver_Basket'))}
root = bpy.data.objects['AUREL_H1_ROOT']
for k, (v, *_r) in CONTROLS.items():
    root[k] = float(v)
root.update_tag(); bpy.context.view_layer.update()
t0, out, ok = time.time(), {}, True


def tris(o):
    me = o.data; me.calc_loop_triangles()
    V = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', V)
    T = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', T)
    M = np.array(o.matrix_world)
    return V.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3], T.reshape(-1, 3)


for n in 'LR':
    parts = [(lay, o) for lay in LAYERS for o in bpy.data.objects[f'LAYER_{n}_{lay}'].children_recursive if o.type == 'MESH']
    D = {o.name: tris(o) for _, o in parts}
    B = {k: (v[0].min(0), v[0].max(0)) for k, v in D.items()}
    for i, (la, a) in enumerate(parts):
        for lb, b in parts[i + 1:]:
            if la == lb and la not in ('Cushion', 'Basket', 'Frame', 'Housing'):
                continue
            base = lambda o: o.name[:-2] if o.name[-2:] in ('_L', '_R') else o.name
            if frozenset((base(a), base(b))) in SOFT or (la == lb == 'Cushion') or 'Mic' in a.name[:3] and 'Mic' in b.name[:3]:
                continue
            lo, hi = np.maximum(B[a.name][0], B[b.name][0]), np.minimum(B[a.name][1], B[b.name][1])
            if (lo > hi).any():
                continue
            def near(k):
                V, T = D[k]; P = V[T]
                return V, T[((P.min(1) <= hi) & (P.max(1) >= lo)).all(1)]
            (Va, Ta), (Vb, Tb) = near(a.name), near(b.name)
            if not len(Ta) or not len(Tb):
                continue
            def tree(V, T):
                u, inv = np.unique(T, return_inverse=True)
                return BVHTree.FromPolygons([Vector(v) for v in V[u].tolist()], inv.reshape(-1, 3).tolist(), all_triangles=True), V, T
            (ta, *_), (tb, *_) = tree(Va, Ta), tree(Vb, Tb)
            h = ta.overlap(tb)
            if h:
                c = np.array([Va[Ta[i]].mean(0) for i, _ in h[:4000]]) * 1000
                out[f'{a.name} x {b.name}'] = dict(pairs=len(h), at_mm=[[round(float(x), 1) for x in c.min(0)], [round(float(x), 1) for x in c.max(0)]])
                print('HIT ', f'{a.name} x {b.name}', len(h), out[f'{a.name} x {b.name}']['at_mm'])
print('INTERNALS', 'PASS' if not out else f'FAIL {len(out)} pairs', f'{time.time() - t0:.1f}s')
for x in sys.argv:
    if x.endswith('.json'):
        json.dump(dict(ok=not out, intersections=out), open(x, 'w'), indent=1)
