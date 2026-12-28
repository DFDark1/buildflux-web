"""Checks on the stand-alone switch component (nothing is saved).

    blender -b --factory-startup blender/components/VANTA_HE_switch.blend -P scripts/verification/check_switch.py

file      reopens, no external dependencies, no animation
identity  every mesh equals the one used in the keyboard master
rig       press and exploded view move the right parts by the right distance
"""
import os
import sys
import time
import numpy as np
import bpy

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
import config as C
from assembly.build_switch import TRAVEL

MASTER = os.path.join(ROOT, 'blender', 'scenes', 'VANTA_K75_HE_master.blend')
T0, results, D = time.time(), [], bpy.data
O = D.objects


def check(name, ok, detail=''):
    results.append(bool(ok))
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail != '' else ''))


def verts(me):
    v = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', v)
    return v.reshape(-1, 3)


vl = bpy.context.view_layer
vl.update()
R = O['SWITCH_ROOT']
meshes = [o for o in O if o.type == 'MESH' and o.name in D.collections['VANTA_HE_SWITCH'].all_objects]
ext = [i.filepath for i in D.images if i.source == 'FILE' and not i.packed_file] + [l.filepath for l in D.libraries] + \
      [f.filepath for f in D.fonts if f.filepath not in ('', '<builtin>')]
check('component file opens and needs no external files', D.filepath != '' and not ext, ext or os.path.basename(D.filepath))
check('no animation in the file', not D.actions)
dr = [f for o in O if o.animation_data for f in o.animation_data.drivers]
check('all drivers valid and free of Python', all(f.driver.is_valid and f.driver.is_simple_expression for f in dr), f'{len(dr)} drivers')

# ---------------------------------------------------------------- same meshes as in the keyboard
twin = {o.data.name: {'Keycap_G': 'CAP_R3_1u_alpha', 'Legend_G': 'LEGEND_G'}.get(o.data.name, o.data.name) for o in meshes}
own = {n: verts(D.meshes[n]) for n in twin}
with D.libraries.load(MASTER) as (src, dst):
    missing = [n for n in twin.values() if n not in src.meshes]
    dst.meshes = [n for n in twin.values() if n not in missing]
ref = dict(zip([n for n in twin.values() if n not in missing], dst.meshes))
diff = [n for n, t in twin.items() if t not in ref or own[n].shape != verts(ref[t]).shape or np.abs(own[n] - verts(ref[t])).max() > 1e-7]
check('every mesh equals the one in the keyboard master', not missing and not diff, missing or diff or f'{len(twin)} meshes')


# ---------------------------------------------------------------- rig
def spans():
    """Lowest and highest point of every part in mm."""
    vl.update()
    out = {}
    for o in meshes:
        z = (np.c_[verts(o.data), np.ones(len(o.data.vertices))] @ np.array(o.matrix_world).T)[:, 2] * 1000
        out[o.name] = np.array((z.min(), z.max()))
    return out


def put(**kw):
    for k, v in kw.items():
        R[k] = v
    R.update_tag()
    return spans()


rest = put(press_mm=0.0, explode=0.0)
down = put(press_mm=C.TRAVEL)
moving = {'Keycap_G', 'Legend_G', 'Stem', 'Magnet'}
wrong = [n for n in rest if n != 'Spring' and np.abs(down[n] - rest[n] - (-C.TRAVEL if n in moving else 0)).max() > 2e-3]
check(f'pressing moves cap, legend, stem and magnet by {C.TRAVEL} mm and nothing else', not wrong, wrong or '')
s = down['Spring'] - rest['Spring']
check('spring stays seated and is compressed by the travel', abs(s[0]) < .02 and abs(s[1] + C.TRAVEL) < .05, f'foot {s[0]:+.3f} mm, head {s[1]:+.3f} mm')
gap = [d['Magnet'][0] - d['Hall_Sensor'][1] for d in (rest, down)]
check('magnet never touches the sensor', min(gap) > .3, f'gap {gap[0]:.2f} mm at rest, {gap[1]:.2f} mm pressed')
apart = put(press_mm=0.0, explode=1.0)
part = {'Legend_G': 'Cap', 'Keycap_G': 'Cap', 'Stem': 'Plunger', 'Magnet': 'Plunger', 'Hall_Sensor': 'Sensor', 'RGB_LED': 'LED'}
wrong = [n for n in rest if np.abs(apart[n] - rest[n] - TRAVEL[part.get(n, n)]).max() > 2e-3]
check('exploded view moves every part by its set travel', not wrong, wrong or TRAVEL)
back = put(explode=0.0)
check('everything returns to rest exactly', max(np.abs(back[n] - rest[n]).max() for n in rest) < 1e-4)
print(f'DONE switch {time.time() - T0:.1f}s  {sum(results)}/{len(results)} passed')
