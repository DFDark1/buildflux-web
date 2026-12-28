"""Pictures of the VANTA K75 HE in the sizes the site needs, from the approved scenes.

    python-with-bpy creative/scenes/vanta.py <VANTA-K75 folder> --out <folder> [--threads 3] [name ...]

The two .blend files are opened and never saved. Model, materials, light and cameras stay as they
were approved. Only the shape of the picture and the moment of the film are chosen here.
Finished pictures are skipped.
"""
import argparse
import os
import sys
import time

import bpy

ap = argparse.ArgumentParser()
ap.add_argument('project')
ap.add_argument('--out', required=True)
ap.add_argument('--threads', type=int, default=0)
ap.add_argument('--scale', type=float, default=1, help='smaller pictures for a quick look')
ap.add_argument('--ev', type=float, default=0, help='exposure of the clay picture')
ap.add_argument('names', nargs='*')
a = ap.parse_args()

MASTER, MOTION = (os.path.join(os.path.abspath(a.project), 'blender', 'scenes', f'VANTA_K75_HE_{n}.blend') for n in ('master', 'motion'))
#        name       file    shot or frame  width height samples
SHOTS = [
    # the hero camera with more floor above and below, for windows that are not 16:9
    ('hero', MASTER, '02_Hero', 2880, 2160, 220),
    ('switch', MOTION, 304, 2560, 1440, 160),
    ('inside', MOTION, 504, 2880, 1620, 160),
    ('night', MOTION, 72, 2560, 1440, 160),
    # how a project moves: a model in clay, and what a line drawing needs (creative/scripts/vanta-steps.mjs)
    ('clay', MASTER, '02_Hero', 1600, 1200, 96),
    ('shape', MASTER, '02_Hero', 3200, 2400, 4),
    ('parts', MASTER, '02_Hero', 3200, 2400, 4),
]


def surface(kind):
    """One material for everything: grey clay, the direction of the surface as colour, or a colour per part."""
    m = bpy.data.materials.new(kind)
    m.use_nodes = True
    n, link = m.node_tree.nodes, m.node_tree.links
    n.clear()
    out = n.new('ShaderNodeOutputMaterial')
    if kind == 'clay':
        s = n.new('ShaderNodeBsdfDiffuse')
        s.inputs['Color'].default_value = (.36, .345, .315, 1)
        s.inputs['Roughness'].default_value = 1
        link.new(s.outputs[0], out.inputs['Surface'])
        return m
    s = n.new('ShaderNodeEmission')
    if kind == 'shape':
        geo, scale = n.new('ShaderNodeNewGeometry'), n.new('ShaderNodeVectorMath')
        scale.operation = 'MULTIPLY_ADD'
        scale.inputs[1].default_value = scale.inputs[2].default_value = (.5, .5, .5)
        link.new(geo.outputs['Normal'], scale.inputs[0])
        link.new(scale.outputs[0], s.inputs['Color'])
    else:
        info, noise = n.new('ShaderNodeObjectInfo'), n.new('ShaderNodeTexWhiteNoise')
        noise.noise_dimensions = '1D'
        link.new(info.outputs['Random'], noise.inputs['W'])
        link.new(noise.outputs['Color'], s.inputs['Color'])
    link.new(s.outputs[0], out.inputs['Surface'])
    return m


def shoot(name, blend, moment, w, h, samples):
    out = os.path.join(os.path.abspath(a.out), f'{name}.png')
    if os.path.exists(out):
        return print('SKIP', name, flush=True)
    bpy.ops.wm.open_mainfile(filepath=blend, load_ui=False)
    if isinstance(moment, str):
        sc = bpy.data.scenes[moment]
    else:
        sc = bpy.context.scene
        sc.frame_set(moment)
    r = sc.render
    r.resolution_x, r.resolution_y, r.resolution_percentage = round(w * a.scale), round(h * a.scale), 100
    r.use_stamp = r.use_stamp_note = False
    if a.threads:
        r.threads_mode, r.threads = 'FIXED', a.threads
    sc.cycles.device = 'CPU'
    sc.cycles.samples, sc.cycles.use_adaptive_sampling, sc.cycles.adaptive_threshold = samples, True, .015
    if name in ('clay', 'shape', 'parts'):
        for layer in sc.view_layers:
            layer.material_override = surface(name)
        if name == 'clay':
            sc.view_settings.exposure += a.ev
        else:
            # flat colours without light, only of the keyboard, exactly as they are
            for o in bpy.data.collections['LIGHTING_02'].objects:
                o.hide_render = True
            sc.view_settings.view_transform = 'Raw'
            sc.view_settings.exposure = 0
            sc.cycles.use_denoising, sc.cycles.use_adaptive_sampling = False, False
            r.film_transparent = True
            r.image_settings.file_format, r.image_settings.color_mode = 'PNG', 'RGBA'
    t = time.time()
    part = out.replace('.png', '.part.png')
    r.filepath = part
    bpy.ops.render.render(scene=sc.name, write_still=True)
    os.replace(part, out)
    print(f'DONE {name} {r.resolution_x} x {r.resolution_y} {time.time() - t:.0f}s', flush=True)


os.makedirs(a.out, exist_ok=True)
for s in SHOTS:
    if not a.names or s[0] in a.names:
        shoot(*s)
print('ALL-DONE', flush=True)
