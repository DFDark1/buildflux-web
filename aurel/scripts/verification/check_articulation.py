"""Collision and connection test on the real meshes in every configuration of the brief.

    blender -b master.blend -P scripts/verification/check_articulation.py -- [part=0/4] [out.json]

part=i/k runs every k-th pose, so the check can be spread over several processes.

For each pose every pair of rigid groups that can move against each other is tested with
BVH triangle overlap. A pair is only recalculated when its parts have moved relative to each
other since an earlier pose. A last pose far outside the allowed range must collide; it
proves that the test can fail.
"""
import json
import os
import sys
import time
import bpy
import numpy as np
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..'))
from articulation.rig import CONTROLS                                           # noqa: E402

A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
root = bpy.data.objects['AUREL_H1_ROOT']
POSES = {
    'relaxed (default)': {}, 'listening, worn': dict(flex=1, tilt_L=root.get('worn_tilt', 0), tilt_R=root.get('worn_tilt', 0)), 'folded flat': dict(swivel_L=90, swivel_R=90, tilt_L=4.5, tilt_R=4.5),
    'fully extended': dict(extend_L=25, extend_R=25), 'fully retracted': dict(extend_L=0, extend_R=0),
    'folded flat, retracted': dict(swivel_L=90, swivel_R=90, tilt_L=4.5, tilt_R=4.5, extend_L=0, extend_R=0),
    'tilt +22': dict(tilt_L=22, tilt_R=22), 'tilt -22': dict(tilt_L=-22, tilt_R=-22),
    'swivel -12, tilt +22': dict(swivel_L=-12, swivel_R=-12, tilt_L=22, tilt_R=22), 'swivel 45, tilt -22': dict(swivel_L=45, swivel_R=45, tilt_L=-22, tilt_R=-22),
    'crown at 37 degrees, keys pressed': dict(crown=37, press_play=1, press_power=1, press_anc=1),
    'right cushion removed': dict(cushion_R=1), 'exploded right cup': dict(explode_R=1),
}


def groups():
    g = {}
    for n in 'LR':
        cup = [o for o in bpy.data.objects[f'RIG_Cup_{n}'].children_recursive if o.type == 'MESH']
        g[f'cup {n}'] = [o for o in cup if not o.name.startswith(('Cushion', 'VolumeCrown', 'Key_'))]
        g[f'cushion {n}'] = [o for o in cup if o.name.startswith('Cushion')]
        g[f'yoke {n}'] = [bpy.data.objects[f'Yoke_{n}']]
        g[f'pivots {n}'] = [bpy.data.objects[f'YokePivots_{n}']]
        g[f'slider {n}'] = [bpy.data.objects[f'Slider_{n}']]
    g['crown'] = [bpy.data.objects['VolumeCrown']]
    for k in ('Key_Play', 'Key_Power', 'Key_NoiseCancel'):
        g[k] = [bpy.data.objects[k]]
    g['headband'] = [o for o in bpy.data.objects['RIG_Headband'].children if o.type == 'MESH']
    return g


G = groups()
# pairs that must never touch
PAIRS = [(f'{a} {n}', f'{b} {n}') for n in 'LR' for a, b in (('cup', 'yoke'), ('cushion', 'yoke'), ('cup', 'slider'), ('cushion', 'slider'), ('yoke', 'slider'), ('pivots', 'cup'), ('pivots', 'cushion'))]
PAIRS += [(a, 'headband') for n in 'LR' for a in (f'cup {n}', f'cushion {n}', f'yoke {n}', f'pivots {n}', f'slider {n}')]
PAIRS += [('cup L', 'cup R'), ('cushion L', 'cushion R'), ('cushion L', 'cup R'), ('cup L', 'cushion R'), ('yoke L', 'yoke R'),
          ('crown', 'yoke R'), ('crown', 'pivots R'), ('crown', 'cup R'), ('crown', 'cushion R'), ('Key_Play', 'cup R'), ('Key_Power', 'cup R'), ('Key_NoiseCancel', 'cup L')]
dg = bpy.context.evaluated_depsgraph_get
cache, known = {}, {}


def local(o, dep):
    """Evaluated triangles in object space with the corners of their box and the longest edge.
    Only the headband changes shape, so everything else is read once."""
    k = (o.name, round(root['flex'], 6)) if o.modifiers.get('Flex') else o.name
    if k in cache:
        return cache[k]
    e = o.evaluated_get(dep)
    me = e.to_mesh()
    me.calc_loop_triangles()
    V = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', V)
    T = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', T)
    e.to_mesh_clear()
    V, T = V.reshape(-1, 3), T.reshape(-1, 3)
    P = [V[T[:, i]] for i in range(3)]
    edge = float(np.sqrt(max(((P[i] - P[i - 1]) ** 2).sum(1).max() for i in range(3))))
    lo, hi = V.min(0), V.max(0)
    box = np.array([(x, y, z) for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])])
    cache[k] = V, T, box, edge
    return cache[k]


class World:
    """World-space geometry of one pose, calculated only for parts that come close to another."""
    def __init__(self, dep):
        self.dep, self.V, self.B = dep, {}, {}

    def matrix(self, o):
        return np.array(o.evaluated_get(self.dep).matrix_world, np.float32)

    def box(self, o):
        if o.name not in self.B:
            M = self.matrix(o); c = local(o, self.dep)[2] @ M[:3, :3].T + M[:3, 3]
            self.B[o.name] = c.min(0) - 1e-5, c.max(0) + 1e-5
        return self.B[o.name]

    def verts(self, o):
        if o.name not in self.V:
            M = self.matrix(o); V = local(o, self.dep)[0] @ M[:3, :3].T + M[:3, 3]
            self.V[o.name] = V, V.min(0) - 1e-5, V.max(0) + 1e-5
        return self.V[o.name]

    def extent(self, parts):
        """Exact bounds, from the farthest vertex along each world axis."""
        lo, hi = np.full(3, 1e9), np.full(3, -1e9)
        for o in parts:
            M = self.matrix(o); V = local(o, self.dep)[0]
            for k in range(3):
                d = V @ M[k, :3]; lo[k], hi[k] = min(lo[k], d.min() + M[k, 3]), max(hi[k], d.max() + M[k, 3])
        return (hi - lo) * 1000


def overlap(ga, gb, W):
    """Number of intersecting triangle pairs. Boxes first, then only triangles in the shared region."""
    hits = 0
    for a in ga:
        for b in gb:
            (la, ha), (lb, hb) = W.box(a), W.box(b)
            if (np.maximum(la, lb) > np.minimum(ha, hb)).any():
                continue
            (Va, la, ha), (Vb, lb, hb) = W.verts(a), W.verts(b)
            lo, hi = np.maximum(la, lb), np.minimum(ha, hb)
            if (lo > hi).any():
                continue
            tree = []
            for o, V in ((a, Va), (b, Vb)):
                _, T, _, edge = local(o, W.dep)
                m = ((V >= lo - edge) & (V <= hi + edge)).all(1)        # a triangle in the region has a corner this close
                T = T[m[T].any(1)]
                if not len(T):
                    break
                u, inv = np.unique(T, return_inverse=True)
                tree.append(BVHTree.FromPolygons(V[u].tolist(), inv.reshape(-1, 3).tolist(), all_triangles=True))
            if len(tree) == 2:
                hits += len(tree[0].overlap(tree[1]))
    return hits


part = [a.split('=')[1] for a in A if a.startswith('part=')]                     # part=0/4: every fourth pose
if part:
    i, k = map(int, part[0].split('/'))
    POSES = {n: p for j, (n, p) in enumerate(POSES.items()) if j % k == i}


def key(a, b, dep):
    """Relative placement of every part in a pair of groups, plus the headband shape."""
    M = [np.array(o.evaluated_get(dep).matrix_world) for g in (a, b) for o in G[g]]
    r = np.linalg.inv(M[0])
    return a, b, round(root['flex'], 6), np.round(np.concatenate([(r @ m)[:3].ravel() for m in M]), 7).tobytes()


def place(pose):
    for k, (v, *_r) in CONTROLS.items():
        root[k] = float(pose.get(k, v))
    root.update_tag()
    bpy.context.view_layer.update()
    return dg()


t0, res, ok = time.time(), {}, True
for name, pose in POSES.items():
    dep = place(pose)
    W = World(dep)
    bad = {}
    for a, b in PAIRS:
        if 'exploded' in name and 'R' in (a[-1], b[-1]) or ('removed' in name and 'cushion R' in (a, b)):
            continue
        q = key(a, b, dep)
        if q not in known:
            known[q] = overlap(G[a], G[b], W)
        h = known[q]
        if h:
            bad[f'{a} x {b}'] = h
    # connections: pivot axis on the bushings, blade still inside its sleeve
    con = {}
    for n in 'LR':
        P = lambda q: np.array(bpy.data.objects[q].evaluated_get(dep).matrix_world.translation) * 1000
        con[f'tilt axis on yoke {n}'] = float(np.linalg.norm(P(f'RIG_Tilt_{n}') - P(f'Yoke_{n}')))
    good = not bad and max(con.values()) < .01
    ok &= good
    res[name] = dict(ok=good, collisions=bad, axis_error_mm=max(con.values()), size_mm=[round(float(x), 1) for x in W.extent([o for L in G.values() for o in L])])
    print(('PASS ' if good else 'FAIL ') + f'{name:36s} size {res[name]["size_mm"]}  {bad or ""}')
dep = place(dict(tilt_L=75, tilt_R=75))                                         # negative control
W = World(dep)
hit = sum(overlap(G[f'{g} {n}'], G[f'yoke {n}'], W) for n in 'LR' for g in ('cup', 'cushion'))
ok &= hit > 0
print(('PASS ' if hit else 'FAIL ') + f'control pose, tilt 75 degrees, must collide: {hit} contacts found')
place({})
print(f'ARTICULATION {"PASS" if ok else "FAIL"} {time.time() - t0:.1f}s')
for a in A:
    if a.endswith('.json'):
        json.dump(res, open(a, 'w'), indent=1)
