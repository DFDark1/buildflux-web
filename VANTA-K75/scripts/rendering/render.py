"""Render one or more shots from the master file.

    blender -b master.blend -P scripts/rendering/render.py -- --shots 02_Hero \
            [--pct 40] [--samples 64] [--out dir] [--suffix _v2] [--explode 0..1]
"""
import argparse
import os
import sys
import time
import bpy

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
ap = argparse.ArgumentParser()
ap.add_argument('--shots', default='01_Overhead,02_Hero,03_Side_Profile,04_Macro_Escape,05_Underside')
ap.add_argument('--pct', type=int, default=100)
ap.add_argument('--samples', type=int)
ap.add_argument('--out', default=os.path.join(ROOT, 'renders', 'previews'))
ap.add_argument('--suffix', default='')
ap.add_argument('--explode', type=float)
ap.add_argument('--ev', type=float, default=0.0, help='exposure offset in stops, previews only')
ap.add_argument('--threshold', type=float, help='adaptive sampling threshold')
ap.add_argument('--backlight', type=float, help='override the switch light level')
ap.add_argument('--prefilter', choices=('NONE', 'FAST', 'ACCURATE'))
ap.add_argument('--raw', action='store_true', help='no denoising')
ap.add_argument('--relight', action='store_true', help='recreate the set and materials from the scripts first')
ap.add_argument('--border', help='x0,x1,y0,y1 crop in 0..1')
ap.add_argument('--keep-frame', action='store_true', help='with --border: keep the full image size')
a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])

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
if a.explode is not None:
    r = bpy.data.objects['VANTA_K75_ROOT']
    r['explode'] = a.explode
    r.update_tag()
if a.relight:
    sys.path.insert(0, os.path.join(ROOT, 'scripts'))
    from lighting import studio
    from materials import library
    library.refresh()
for n in a.shots.split(','):
    if a.relight:
        bpy.data.scenes.remove(bpy.data.scenes[n])
        studio.SETS[n](bpy.data.collections['VANTA_K75'])
    sc = bpy.data.scenes[n]
    sc.render.resolution_percentage = a.pct
    sc.view_settings.exposure += a.ev
    if a.samples:
        sc.cycles.samples = a.samples
        sc.cycles.adaptive_threshold = .03
    if a.threshold is not None:
        sc.cycles.adaptive_threshold = a.threshold
        sc.cycles.use_adaptive_sampling = a.threshold > 0
    if a.backlight is not None:
        bpy.data.materials['Polycarbonate_Clear'].node_tree.nodes['BACKLIGHT'].outputs[0].default_value = a.backlight
    if a.prefilter:
        sc.cycles.denoising_prefilter = a.prefilter
    if a.raw:
        sc.cycles.use_denoising = False
    if a.border:
        b = [float(v) for v in a.border.split(',')]
        sc.render.use_border, sc.render.use_crop_to_border = True, not a.keep_frame
        sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = b
    sc.render.filepath = os.path.join(a.out, f'{n}{a.suffix}.png')
    t = time.time()
    bpy.ops.render.render(scene=n, write_still=True)
    print(f'RENDER {n} {time.time() - t:.1f}s -> {sc.render.filepath}')
