"""Render photographs from the master file.

    blender -b master.blend -P scripts/rendering/render.py -- --final [--dry-run]

renders the photographs that are still missing at full quality into renders/final. It can be
stopped at any time: finished pictures are noted together with a code of everything that shapes
them, and the next start renders only what is missing or no longer matches the model.

    blender -b master.blend -P scripts/rendering/render.py -- --shots 01_Hero [--pct 40] [--samples 64]
            [--out DIR] [--relight] [--views Standard,AgX] [--border x0,x1,y0,y1] [--set extend_L=20]
"""
import argparse
import hashlib
import json
import os
import sys
import time
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, os.path.join(HERE, '..'))
from lighting import studio                                                    # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('--shots', default='all')
ap.add_argument('--pct', type=float, default=100)
ap.add_argument('--samples', type=int)
ap.add_argument('--threshold', type=float)
ap.add_argument('--out', default=os.path.join(ROOT, 'renders', 'previews'))
ap.add_argument('--suffix', default='')
ap.add_argument('--relight', action='store_true', help='rebuild light, camera and pose from the scripts')
ap.add_argument('--materials', action='store_true', help='rebuild materials from the scripts')
ap.add_argument('--views', help='extra copies with other view transforms')
ap.add_argument('--border')
ap.add_argument('--set', nargs='*', default=[], help='override pose values')
ap.add_argument('--ev', type=float, default=0.0)
ap.add_argument('--edition', type=float)
ap.add_argument('--raw', action='store_true')
ap.add_argument('--final', action='store_true', help='only the missing photographs, full quality, into renders/final')
ap.add_argument('--dry-run', action='store_true', help='list what would be rendered and stop')
a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])

FINAL = os.path.join(ROOT, 'renders', 'final')
NOTE = os.path.join(ROOT, 'documentation', 'verification', 'final_renders.json')
done, source, code = {}, '', {}
if a.final:
    a.out, a.pct = FINAL, 100
    done = json.load(open(NOTE)) if os.path.exists(NOTE) else {}
    h = hashlib.sha256()
    with open(bpy.data.filepath, 'rb') as fh:
        for block in iter(lambda: fh.read(1 << 22), b''):
            h.update(block)
    source = h.hexdigest()[:16]
    from verification import fingerprint                                       # noqa: E402
    code = fingerprint.photo_codes()

pr = bpy.context.preferences.addons['cycles'].preferences
for kind in ('HIP', 'OPTIX', 'CUDA', 'ONEAPI', 'METAL'):
    try:
        pr.compute_device_type = kind
        pr.get_devices()
        if any(d.type == kind for d in pr.devices):
            break
    except TypeError:
        continue
for d in pr.devices:
    d.use = d.type == pr.compute_device_type
GPU = any(d.use and d.type != 'CPU' for d in pr.devices)

if a.materials:
    from materials import library
    old = {m.name: m for m in bpy.data.materials}
    users = [(o.data, i, s.name) for o in bpy.data.objects if o.type in ('MESH', 'CURVES') for i, s in enumerate(o.data.materials) if s]
    for g in ('AUREL_Palette', 'AUREL_Detail'):
        if g in bpy.data.node_groups:
            bpy.data.node_groups.remove(bpy.data.node_groups[g])
    M = library.build()
    from geometry import internals
    internals.materials(M)
    for data, i, name in users:
        if name in bpy.data.materials:
            data.materials[i] = bpy.data.materials[name]
from lighting import shots                                                      # noqa: E402
names = list(shots.SHOTS) if a.shots == 'all' else [n for n in shots.SHOTS if any(n.startswith(q) for q in a.shots.split(','))]
if a.final:
    names = [n for n in names if done.get(n, {}).get('code') != code[n] or not os.path.exists(os.path.join(FINAL, n + '.png'))]
print('TO RENDER', len(names), names, 'on the graphics card' if GPU else 'on the processor: no supported graphics card found, this is many times slower', flush=True)
if a.dry_run:
    names = []
os.makedirs(a.out, exist_ok=True)
for n in names:
    if a.relight or n not in bpy.data.scenes:
        shots.SHOTS[n](bpy.data.collections['AUREL_H1'])
    sc = bpy.data.scenes[n]
    if a.set:
        p = json.loads(sc['pose'])
        p.update({k: float(v) for k, v in (q.split('=') for q in a.set)})
        sc['pose'] = json.dumps(p)
    bpy.context.window.scene = sc
    studio.apply_pose(sc)
    bpy.context.view_layer.update()
    sc.render.resolution_percentage = 100
    sc.render.resolution_x, sc.render.resolution_y = (int(round(v * a.pct / 100 / 2) * 2) for v in (sc.render.resolution_x, sc.render.resolution_y))
    if a.samples:
        sc.cycles.samples = a.samples
        sc.cycles.adaptive_threshold = .02
    if a.threshold:
        sc.cycles.adaptive_threshold = a.threshold
    if a.edition is not None:
        sc['aurel_edition'] = a.edition
    if a.raw:
        sc.cycles.use_denoising = False
    sc.view_settings.exposure += a.ev
    sc.cycles.device = 'GPU' if GPU else 'CPU'
    if a.border:
        b = [float(v) for v in a.border.split(',')]
        sc.render.use_border, sc.render.use_crop_to_border = True, True
        sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = b
    f = os.path.join(a.out, f'{n}{a.suffix}.png')
    sc.render.filepath = f
    t = time.time()
    bpy.ops.render.render(scene=n, write_still=True)
    for v in (a.views or '').split(','):
        if v:
            v, _, look = v.partition(':')
            sc.view_settings.view_transform = v
            sc.view_settings.look = look or 'None'
            bpy.data.images['Render Result'].save_render(f[:-4] + '_' + (v + look).replace(' ', '') + '.png', scene=sc)
    if a.final:
        with open(f, 'rb+') as fh:                                              # really on disk, even if the computer goes down now
            os.fsync(fh.fileno())
        done[n] = dict(code=code[n], master=source, finished=time.strftime('%Y-%m-%d %H:%M'), minutes=round((time.time() - t) / 60, 1))
        with open(NOTE, 'w') as fh:
            json.dump(done, fh, indent=1); fh.flush(); os.fsync(fh.fileno())
    print(f'RENDER {n} {time.time() - t:.1f}s -> {f}', flush=True)
