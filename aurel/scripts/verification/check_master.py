"""Structural test of the saved master file.

    blender -b blender/scenes/AUREL_H1_master.blend -P scripts/verification/check_master.py -- [out.json]
"""
import json
import os
import sys
import time
import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..'))
from articulation.rig import CONTROLS, LAYERS                                   # noqa: E402
from lighting.shots import SHOTS                                                # noqa: E402

t0, R = time.time(), []
root = bpy.data.objects['AUREL_H1_ROOT']
parts = [o for o in root.children_recursive if o.type in ('MESH', 'CURVES')]


def check(name, ok, info=''):
    R.append(dict(check=name, ok=bool(ok), info=str(info)))
    print(('PASS ' if ok else 'FAIL ') + f'{name:58s} {info}')


def pose(**k):
    for n, (v, *_r) in CONTROLS.items():
        root[n] = float(k.get(n, v))
    root.location, root.rotation_euler = (0, 0, 0), (0, 0, 0)
    root.update_tag()
    bpy.context.view_layer.update()
    return {o.name: np.array(o.matrix_world) for o in parts}


def moved(a, b, tol=1e-6):
    return {n for n in a if np.abs(a[n] - b[n]).max() > tol}


def under(name):
    return {o.name for o in bpy.data.objects[name].children_recursive if o.type in ('MESH', 'CURVES')}


def box(names):
    lo, hi = np.full(3, 1e9), np.full(3, -1e9)
    for n in names:
        o = bpy.data.objects[n]
        if o.type != 'MESH':
            continue
        V = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', V)
        M = np.array(o.matrix_world); V = V.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
        lo, hi = np.minimum(lo, V.min(0)), np.maximum(hi, V.max(0))
    return lo * 1000, hi * 1000


# --- file ----------------------------------------------------------------------
check('file reopens in this Blender', bool(bpy.data.filepath), f'{bpy.app.version_string}, {os.path.getsize(bpy.data.filepath) / 1e6:.0f} MB')
ext = [i.filepath for i in bpy.data.images if i.source == 'FILE' and not i.packed_file] + [l.filepath for l in bpy.data.libraries] + \
      [f.filepath for f in bpy.data.fonts if f.filepath not in ('', '<builtin>')]
check('no external files needed', not ext, ext or 'all materials procedural')
check('seven photo scenes with camera, light and pose', all(n in bpy.data.scenes and bpy.data.scenes[n].camera and bpy.data.scenes[n].world and 'pose' in bpy.data.scenes[n] for n in SHOTS), len(SHOTS))
check('no keyframes yet', len(bpy.data.actions) == 0)
prod = set(bpy.data.collections['AUREL_H1'].all_objects.keys())
check('every product part hangs on the root', {o.name for o in parts} == {n for n in prod if bpy.data.objects[n].type in ('MESH', 'CURVES')}, f'{len(parts)} parts')
check('scene scale is metric, 1 unit = 1 m', bpy.data.scenes['AUREL_H1'].unit_settings.scale_length == 1.0)

# --- articulation controls --------------------------------------------------------
home = pose()
cupR, cupL = under('RIG_Cup_R'), under('RIG_Cup_L')
m = moved(home, pose(swivel_R=90)); check('swivel right moves cup, yoke and pivots, nothing left', cupR <= m and 'Yoke_R' in m and not m & (cupL | {'Yoke_L', 'Slider_R'}), len(m))
m = moved(home, pose(swivel_L=90)); check('swivel left moves cup, yoke and pivots, nothing right', cupL <= m and 'Yoke_L' in m and not m & (cupR | {'Yoke_R', 'Slider_L'}), len(m))
m = moved(home, pose(tilt_R=10)); check('tilt right moves the cup but not its yoke', m == cupR, len(m))
m = moved(home, pose(tilt_L=10)); check('tilt left moves the cup but not its yoke', m == cupL, len(m))
a = pose(extend_R=0); b = pose(extend_R=25)
d = np.linalg.norm(a['Yoke_R'][:3, 3] - b['Yoke_R'][:3, 3]) * 1000
check('slider travel right about 25 mm', 23 < d < 27, f'{d:.1f} mm chord at the hinge')
m = moved(home, pose(crown=90)); check('crown turns alone', m == {'VolumeCrown'}, m)
for k, o in (('press_play', 'Key_Play'), ('press_power', 'Key_Power'), ('press_anc', 'Key_NoiseCancel')):
    p = pose(**{k: 1}); m = moved(home, p); d = np.linalg.norm(p[o][:3, 3] - home[o][:3, 3]) * 1000
    check(f'{o} travels alone', m == {o}, f'{d:.2f} mm')
cush = {o.name for o in bpy.data.objects['LAYER_R_Cushion'].children_recursive}
m = moved(home, pose(cushion_R=1)); check('cushion lifts off as one assembly', m == cush, sorted(cush))
p = pose(explode_R=1); err = 0
for lay, mm in LAYERS.items():
    for o in bpy.data.objects[f'LAYER_R_{lay}'].children_recursive:
        if o.name in home:
            d = (p[o.name][:3, 3] - home[o.name][:3, 3]) * 1000
            err = max(err, abs(d[0] + mm), abs(d[1]), abs(d[2]))
check('exploded layers travel along the cup axis only', err < .01, f'largest deviation {err:.4f} mm')
back = pose(); check('default assembled state returns exactly', not moved(home, back, 1e-9))
ax = []
for n in 'LR':
    v = back[f'YokePivots_{n}'][:3, :3] @ np.array([0, 1, 0]); ax.append(abs(v[0]) + abs(v[2]))
check('tilt axes are level and parallel', max(ax) < 1e-6)

# --- dimensions --------------------------------------------------------------------
lo, hi = box(home); S = hi - lo
check('overall height about 195 mm', abs(S[2] - 195) < 6, f'{S[2]:.1f} mm'); check('overall width about 170 mm', abs(S[0] - 170) < 3, f'{S[0]:.1f} mm')
lo, hi = box({'Housing_R'}); H = hi - lo
check('ear cup 104 x 84 mm', abs(H[2] - 104) < .3 and abs(H[1] - 84) < .3, f'{H[2]:.1f} x {H[1]:.1f} mm')
lo, hi = box(cupR - {'VolumeCrown'}); check('ear cup depth about 52 mm', abs(hi[0] - lo[0] - 52) < 2, f'{hi[0] - lo[0]:.1f} mm')
lo, hi = box({'Cushion_Leather_R'}); check('cushion 21-25 mm', 21 <= hi[0] - lo[0] <= 25, f'{hi[0] - lo[0]:.1f} mm')
lo, hi = box({'Driver_Diaphragm_R', 'Driver_Basket_R'}); check('driver 40 mm', abs(hi[1] - lo[1] - 40) < .5, f'{hi[1] - lo[1]:.1f} mm')
lo, hi = box({'Headband_Bow'}); check('headband 30-36 mm wide', 30 <= hi[1] - lo[1] <= 36, f'{hi[1] - lo[1]:.1f} mm')
lo, hi = box({'VolumeCrown'}); check('crown 10-13 mm', 10 <= hi[2] - lo[2] <= 13, f'{hi[2] - lo[2]:.1f} mm')


def outline(names, flex, z0=140.0, n=300, step=.2):
    """Half width at every height, seen exactly from the side, in mm. Sampled along all edges and threads."""
    w = np.zeros(n)
    for name in names:
        o = bpy.data.objects[name]; me = o.data
        P = me.attributes['position'].data; F = me.attributes['flex_offset'].data
        V, D = np.empty(len(P) * 3, np.float32), np.empty(len(P) * 3, np.float32)
        P.foreach_get('vector', V); F.foreach_get('vector', D)
        M = np.array(o.matrix_world); V = ((V + flex * D).reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]) * 1000
        if o.type == 'MESH':
            E = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', E); E = E.reshape(-1, 2)
            k = np.linspace(0, 1, 9)[:, None, None]
            V = (V[E[:, 0]] * (1 - k) + V[E[:, 1]] * k).reshape(-1, 3)
        i = np.floor((V[:, 2] - z0) / step).astype(int); ok = (i >= 0) & (i < n)
        np.maximum.at(w, i[ok], np.abs(V[ok, 1]))
    return w


for flex, when in ((0, 'at rest'), (1, 'when worn')):
    a, b = outline(['Headband_Bow'], flex), outline(['Headband_BandCore', 'Headband_Piping', 'Headband_Weave'], flex)
    d = (a - b)[(a > 0) & (b > 0)].min()
    check(f'side view: woven band stays behind the bow {when}', d > .2, f'{d:.2f} mm inside, band {2 * b.max():.1f} mm wide')

# --- microphone holes: a probe along the bore must reach its floor, 1.5 mm down -------
from mathutils import Vector                                                    # noqa: E402
shut, holes = [], 0
for o in parts:
    if not o.name.startswith('Mic_'):
        continue
    h = bpy.data.objects['Housing_' + o.name[4]]; M = h.matrix_world.inverted() @ o.matrix_world
    d = (M.to_3x3() @ Vector((0, 0, -1))).normalized(); holes += 1
    for k in range(9):
        a = k * np.pi / 4; r = .32e-3 if k < 8 else 0.0
        p = M @ Vector((r * np.cos(a), r * np.sin(a), .002))
        hit, q, _n, _i = h.ray_cast(p, d)
        if not hit or not 1.2 < ((q - p).length - .002) * 1000 < 1.7:
            shut.append(o.name); break
check('all microphone holes are open to the bottom', holes == 18 and not shut, f'{holes - len(shut)} of {holes} open')

# --- meshes ------------------------------------------------------------------------
flip, tiny, bad, soft = {}, {}, [], {}
for me in {o.data for o in parts if o.type == 'MESH'}:
    if me.validate(verbose=False):
        bad.append(me.name)
    n = len(me.polygons); L = len(me.loops)
    fn = np.empty(n * 3, np.float32); me.polygons.foreach_get('normal', fn)
    ar = np.empty(n, np.float32); me.polygons.foreach_get('area', ar)
    tot = np.empty(n, np.int32); me.polygons.foreach_get('loop_total', tot)
    cn = np.empty(L * 3, np.float32); me.corner_normals.foreach_get('vector', cn)
    dot = (np.repeat(fn.reshape(-1, 3), tot, 0) * cn.reshape(-1, 3)).sum(1)
    k = int((dot < -.9).sum())                              # a face seen from behind
    if k > 4 or (dot < -.2).mean() > .002:                  # corners at knife edges are harmless
        flip[me.name] = k
    # A real edge turns by many degrees and a smooth surface not at all. Joints that turn just a
    # little are mistakes that show up as thin lines in reflections.
    vi = np.empty(L, np.int32); me.loops.foreach_get('vertex_index', vi); nv = len(me.vertices)
    first = np.zeros(nv, np.int64); first[vi[::-1]] = np.arange(L)[::-1]
    c3 = cn.reshape(-1, 3).astype(np.float64); turn = np.zeros(nv)
    np.maximum.at(turn, vi, np.degrees(np.arccos((c3 * c3[first[vi]]).sum(1).clip(-1, 1))))
    share = ((turn > .25) & (turn < 9)).mean()
    if share > .01:
        soft[me.name] = f'{share:.1%}'
    z = int((ar < 1e-14).sum())
    if z:
        tiny[me.name] = z
check('all meshes valid', not bad, bad or 'ok')
check('surface normals agree with the faces', not flip, flip or 'ok')
check('no zero-area faces', not tiny, tiny or 'ok')
check('no faint shading seams on smooth surfaces', not soft, soft or 'ok')

tri = 0
dep = bpy.context.evaluated_depsgraph_get()
polys = sum(len(o.data.polygons) for o in parts if o.type == 'MESH'); uniq = sum(len(m.polygons) for m in {o.data for o in parts if o.type == 'MESH'})
pts = sum(len(o.data.points) for o in parts if o.type == 'CURVES'); strands = sum(len(o.data.curves) for o in parts if o.type == 'CURVES')
stats = dict(parts=len(parts), helpers=len([o for o in root.children_recursive if o.type == 'EMPTY']), polygons_in_scene=polys, unique_polygons=uniq, threads=strands, thread_points=pts,
             materials=len([m for m in bpy.data.materials if m.name.startswith('AUR_') and 'Studio' not in m.name]), drivers=sum(len(o.animation_data.drivers) for o in bpy.data.objects if o.animation_data))
print('STATS', json.dumps(stats))
ok = all(r['ok'] for r in R)
print(f'MASTER {"PASS" if ok else "FAIL"} {sum(r["ok"] for r in R)}/{len(R)}  {time.time() - t0:.1f}s')
for a in sys.argv:
    if a.endswith('.json'):
        json.dump(dict(checks=R, stats=stats), open(a, 'w'), indent=1)
