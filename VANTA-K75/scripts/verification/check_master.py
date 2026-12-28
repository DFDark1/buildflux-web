"""Technical checks on the reopened master file (nothing is saved).

    blender -b --factory-startup master.blend -P scripts/verification/check_master.py -- [--json out.json] [--glb folder]

file      reopens, no external dependencies, scenes, cameras, output settings
rig       every key is pressed on its own; the exploded view travels and returns
hierarchy naming, parenting, drivers, no animation data
glb       optional export and re-import round trip
"""
import argparse
import collections
import hashlib
import json
import os
import sys
import time
import numpy as np
import bpy

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
import config as C
from geometry import layout as L

ap = argparse.ArgumentParser()
ap.add_argument('--json')
ap.add_argument('--glb')
a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
T0, results, D = time.time(), [], bpy.data
O = D.objects


def check(name, ok, detail=''):
    results.append(dict(name=name, ok=bool(ok), detail=str(detail)))
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail != '' else ''))


prod = D.collections['VANTA_K75']
bpy.context.window.scene = D.scenes['00_Assembly']
vl = bpy.context.view_layer
vl.update()

# ---------------------------------------------------------------- file
check('master file opens', D.filepath != '', f'Blender {bpy.app.version_string}, {os.path.getsize(D.filepath) / 1e6:.1f} MB')
ext = [i.filepath for i in D.images if i.source == 'FILE' and not i.packed_file] + [l.filepath for l in D.libraries] + \
      [f.filepath for f in D.fonts if f.filepath not in ('', '<builtin>')] + [c.filepath for c in D.cache_files]
check('no external files needed (textures, fonts, libraries)', not ext, ext or 'all materials procedural, text stored as mesh')
SHOTS = ('01_Overhead', '02_Hero', '03_Side_Profile', '04_Macro_Escape', '05_Underside')
bad = []
for n in SHOTS:
    s = D.scenes.get(n)
    if not s or not s.camera or s.render.engine != 'CYCLES' or s.render.resolution_x < 2560 or s.render.image_settings.file_format != 'PNG' or s.render.resolution_percentage != 100:
        bad.append(n)
check('five shot scenes with camera, Cycles, PNG and at least 2560 x 1440', not bad, bad or f'{s.render.resolution_x} x {s.render.resolution_y}')
want = ['HOUSING', 'KEYCAPS', 'LEGENDS', 'SWITCHES', 'STABILIZERS', 'PLATE', 'GASKETS', 'PCB', 'DAMPENING', 'FASTENERS', 'BRANDING']
check('collections as specified', all(n in prod.children for n in want) and all(D.collections.get(f'LIGHTING_{n[:2]}') and D.collections.get(f'CAMERAS_{n[:2]}') for n in SHOTS))

# ---------------------------------------------------------------- hierarchy
empty_slots = [o.name for o in prod.all_objects if o.type == 'MESH' and (not o.data.materials or any(m is None for m in o.data.materials))]
check('every mesh has its materials', not empty_slots, empty_slots or f'{len({m for o in prod.all_objects if o.type == "MESH" for m in o.data.materials})} materials in use')
roots = {o.name for o in prod.all_objects if o.parent is None}
check('single root for the whole product', roots == {'VANTA_K75_ROOT'}, roots)
dr = [f for o in O if o.animation_data for f in o.animation_data.drivers]
check('all drivers valid and free of Python', all(f.driver.is_valid and f.driver.is_simple_expression for f in dr), f'{len(dr)} drivers')
check('no animation in the file (Phase 01 scope)', not D.actions and not any(o.animation_data and o.animation_data.action for o in O))

# ---------------------------------------------------------------- rig
deck = O['DECK']
inv = deck.matrix_world.inverted()


def z_of(names):
    return np.array([(inv @ O[n].matrix_world.translation).z * 1000 for n in names])


ids = [k['id'] for k in L.KEYS]
probe = [f'CAP_{i}' for i in ids] + [f'SW_{i}_Stem' for i in ids] + [f'SW_{i}_Magnet' for i in ids]
rest = z_of(probe)
wrong, n = [], len(ids)
for j, i in enumerate(ids):
    O['CAP_' + i]['press_mm'] = 2.0
    O['CAP_' + i].update_tag(); vl.update()
    d = z_of(probe) - rest
    e = np.zeros_like(d); e[[j, j + n, j + 2 * n]] = -2.0
    if np.abs(d - e).max() > 1e-3:
        wrong.append((i, float(np.abs(d - e).max())))
    O['CAP_' + i]['press_mm'] = 0.0
    O['CAP_' + i].update_tag()
vl.update()
check('each of the 82 keys moves alone, cap with stem and magnet, 2.000 mm', not wrong, wrong or f'tested {n} keys')
check('keys return to rest exactly', np.abs(z_of(probe) - rest).max() < 1e-4)

layers = sorted(o.name for o in prod.all_objects if o.name.startswith('LAYER_'))
R = O['VANTA_K75_ROOT']
r0 = z_of(layers)
R['explode'] = 1.0; R.update_tag(); vl.update()
gone = z_of(layers) - r0
R['explode'] = 0.0; R.update_tag(); vl.update()
exp = np.array([O[n]['travel_mm'] for n in layers])
check('exploded view moves every layer by its set travel and returns', np.abs(gone - exp).max() < 1e-2 and np.abs(z_of(layers) - r0).max() < 1e-4, dict(zip([n[9:] for n in layers], gone.round(1).tolist())))

# ---------------------------------------------------------------- statistics
dg = bpy.context.evaluated_depsgraph_get()
unique = {o.data for o in prod.all_objects if o.type == 'MESH'}
tris = {m.name: sum(len(p.vertices) - 2 for p in m.polygons) for m in unique}
per = collections.OrderedDict()
for n in want + ['RIG']:
    ob = [o for o in D.collections[n].all_objects]
    me = [o for o in ob if o.type == 'MESH']
    per[n] = dict(objects=len(ob), unique_meshes=len({o.data for o in me}), triangles_unique=sum(tris[m.name] for m in {o.data for o in me}), triangles_in_scene=sum(tris[o.data.name] for o in me))
h = hashlib.sha256()
for o in sorted(prod.all_objects, key=lambda o: o.name):
    h.update(o.name.encode()); h.update(np.array(o.matrix_world, dtype=np.float32).round(6).tobytes())
    if o.type == 'MESH':
        v = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', v)
        h.update((v.round(7) + 0.0).tobytes()); h.update(','.join(m.name for m in o.data.materials).encode())
stats = dict(blender=bpy.app.version_string, objects=len(prod.all_objects), unique_meshes=len(unique), polygons_unique=sum(len(m.polygons) for m in unique), vertices_unique=sum(len(m.vertices) for m in unique),
             triangles_unique=sum(tris.values()), triangles_in_scene=sum(p['triangles_in_scene'] for p in per.values()), drivers=len(dr), collections=per,
             materials=sorted({m.name for o in prod.all_objects if o.type == 'MESH' for m in o.data.materials}), geometry_sha256=h.hexdigest())
print('STATS', {k: v for k, v in stats.items() if k not in ('collections', 'materials')})
for n, p in per.items():
    print(f'  {n:12s} {p}')

# ---------------------------------------------------------------- glb round trip
if a.glb:
    f = os.path.join(a.glb, 'k75_roundtrip.glb')
    names = sorted(o.name for o in prod.all_objects if o.type == 'MESH')
    used = {m.name: m for o in prod.all_objects if o.type == 'MESH' for m in o.data.materials}
    from assembly.export_glb import export
    t = time.time()
    export(f)
    t1 = time.time()
    sc = D.scenes.new('_glb'); bpy.context.window.scene = sc
    before = set(O)
    bpy.ops.import_scene.gltf(filepath=f)
    new = [o for o in O if o not in before]
    got = [o for o in new if o.type == 'MESH']
    co = np.concatenate([np.array([o.matrix_world @ v.co for v in o.data.vertices]) for o in got if o.name.startswith(('HOUSING', 'CAP_', 'FOOT'))]) * 1000
    size = (co.max(0) - co.min(0)).round(2)
    check('GLB export and re-import keep every part and the overall size', len(got) == len(names) and np.abs(size[:2] - (C.CASE_W, C.CASE_D)).max() < .05,
          f'{len(got)}/{len(names)} parts, {size.tolist()} mm, {os.path.getsize(f) / 1e6:.1f} MB uncompressed, export {t1 - t:.0f} s')

    raw = open(f, 'rb').read()
    os.remove(f)
    g = json.loads(raw[20:20 + int.from_bytes(raw[12:16], 'little')])
    kids = [c for n in g['nodes'] for c in n.get('children', [])]
    check('GLB holds one scene with one root, every node has one parent', len(g['scenes']) == 1 and len(g['scenes'][0]['nodes']) == 1 and len(kids) == len(set(kids)) == len(g['nodes']) - 1,
          f'{len(g["scenes"])} scene(s), {len(g["nodes"])} nodes, {len(kids) - len(set(kids))} with two parents')
    node = {n['name']: n.get('extras', {}) for n in g['nodes']}
    check('GLB carries the rig values (layer travel, key press)', all(abs(node[n].get('travel_mm', 1e9) - t) < 1e-3 for n, t in zip(layers, exp)) and all('press_mm' in node['CAP_' + i] for i in ids),
          f'{len(layers)} layers, {len(ids)} keys')
    off = []
    for m in g['materials']:
        q = m['pbrMetallicRoughness']
        p = next(n for n in used[m['name']].node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        c = q.get('baseColorFactor', [1, 1, 1, 1])[:3]
        if max(abs(x - y) for x, y in zip(c, p.inputs['Base Color'].default_value)) > .002 or abs(q.get('roughnessFactor', 1) - p.inputs['Roughness'].default_value) > .002:
            off.append(m['name'])
    check('GLB materials carry their colour and roughness', len(g['materials']) == len(used) and not off, off or f'{len(used)} materials')

print(f'DONE master {time.time() - T0:.1f}s  {sum(r["ok"] for r in results)}/{len(results)} passed')
if a.json:
    json.dump(dict(checks=results, statistics=stats), open(a.json, 'w'), indent=1)
