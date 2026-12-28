"""Render the film or a part of it as numbered PNG files. Finished frames are skipped, so an
interrupted run continues where it stopped. Two runs, one of them with --reverse, can share the
work: they meet in the middle.

    blender -b motion.blend -P scripts/motion/render_film.py -- --out folder [--pct 67] [--samples 40]
            [--first 0] [--last 864] [--step 1] [--reverse]
"""
import argparse
import os
import sys
import time
import bpy

ap = argparse.ArgumentParser()
ap.add_argument('--out', required=True)
ap.add_argument('--pct', type=int, default=67, help='of 1920 x 1080; 67 gives 1286 x 724')
ap.add_argument('--width', type=int, help='exact width instead of a percentage')
ap.add_argument('--samples', type=int, default=40)
ap.add_argument('--threshold', type=float, default=.03)
ap.add_argument('--first', type=int, default=0)
ap.add_argument('--last', type=int)
ap.add_argument('--step', type=int, default=1)
ap.add_argument('--reverse', action='store_true', help='start with the last frame')
a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:])

pr = bpy.context.preferences.addons['cycles'].preferences
for kind in ('HIP', 'OPTIX', 'CUDA', 'ONEAPI'):
    try:
        pr.compute_device_type = kind
        pr.get_devices()
        if any(d.type == kind for d in pr.devices):
            break
    except TypeError:
        continue
for d in pr.devices:
    d.use = d.type == pr.compute_device_type
sc = bpy.context.scene; r = sc.render
if a.width:
    r.resolution_x, r.resolution_y, r.resolution_percentage = a.width, a.width * 9 // 16, 100
else:
    r.resolution_percentage = a.pct
r.use_persistent_data = True            # geometry stays on the card between frames
sc.cycles.samples, sc.cycles.adaptive_threshold, sc.cycles.denoising_prefilter = a.samples, a.threshold, 'FAST'
os.makedirs(a.out, exist_ok=True)
todo = [f for f in range(a.first, (sc.frame_end if a.last is None else a.last) + 1, a.step)
        if not os.path.exists(os.path.join(a.out, f'{f:04d}.png'))]
if a.reverse:
    todo.reverse()
t0 = time.time()
for i, f in enumerate(todo):
    if os.path.exists(os.path.join(a.out, f'{f:04d}.png')):
        print('FILM met the other run at frame', f, flush=True)
        break
    sc.frame_set(f)
    part = os.path.join(a.out, f'part_{f:04d}.png')
    r.filepath = part
    bpy.ops.render.render(write_still=True)
    os.replace(part, os.path.join(a.out, f'{f:04d}.png'))
    if i % 24 == 23 or i == len(todo) - 1:
        el = time.time() - t0
        print(f'FILM {i + 1}/{len(todo)}  {el / (i + 1):.2f} s per frame, {el / (i + 1) * (len(todo) - i - 1) / 60:.0f} min left', flush=True)
