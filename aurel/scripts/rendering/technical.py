"""Technical inspection sheets: orthographic clay views and the mechanical configurations.

    blender -b master.blend -P scripts/rendering/technical.py -- [clay] [poses]

T01: front, side, rear, top, three-quarter rear, three-quarter front.
T02: relaxed, worn, extended by 25 mm, flat for travel, cushion removed, right cup exploded.
"""
import os
import sys
import time
import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, os.path.join(HERE, '..'))
from lighting import studio                                                      # noqa: E402
from lighting.studio import SOFT                                                 # noqa: E402

A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = os.path.join(ROOT, 'renders', 'technical')
os.makedirs(OUT, exist_ok=True)
pr = bpy.context.preferences.addons['cycles'].preferences
pr.compute_device_type = 'HIP' if 'HIP' in [t[0] for t in pr.get_device_types(bpy.context)] else 'NONE'
pr.get_devices()
for d in pr.devices:
    d.use = d.type != 'CPU'
prod = bpy.data.collections['AUREL_H1']
worn = bpy.data.objects['AUREL_H1_ROOT'].get('worn_tilt', 0)


def shoot(name, res, cam, pose=None, clay=False, far=.5):
    s = studio.Set('99_Technical', prod, far=far, res=res, world=(.55, SOFT), samples=96, pose=pose)
    s.camera(**cam)
    s.box('Key', -48, 42, 1300, (700, 700), 6.5, SOFT); s.box('Side', 80, 12, 1100, (300, 1000), 4.0, SOFT); s.box('Back', 176, 60, 1100, (1100, 500), 4.0, SOFT)
    w = s.sc.world.node_tree
    # plain paper background for camera rays
    t = studio.T(w); bg = [n for n in w.nodes if n.type == 'BACKGROUND'][0]; out = [n for n in w.nodes if n.type == 'OUTPUT_WORLD'][0]
    p = t.node('ShaderNodeBackground', ((.80, .775, .73, 1), 1.0)); lp = t.node('ShaderNodeLightPath')
    w.links.new(t.node('ShaderNodeMixShader', (lp.outputs['Is Camera Ray'], bg.outputs[0], p.outputs[0])).outputs[0], out.inputs[0])
    if clay:
        m = bpy.data.materials.get('AUR_Technical_Clay') or bpy.data.materials.new('AUR_Technical_Clay')
        m.use_nodes = True; b = [n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0]
        b.inputs['Base Color'].default_value, b.inputs['Roughness'].default_value = (.52, .50, .47, 1), .55
        s.sc.view_layers[0].material_override = m
    bpy.context.window.scene = s.sc
    studio.apply_pose(s.sc); bpy.context.view_layer.update()
    s.sc.cycles.adaptive_threshold = .02
    f = os.path.join(OUT, name + '.png'); s.sc.render.filepath = f
    t0 = time.time(); bpy.ops.render.render(scene=s.sc.name, write_still=True); print(f'TECH {name} {time.time() - t0:.1f}s')
    return f


def sheet(files, name, cols):
    ims = []
    for f in files:
        im = bpy.data.images.load(f, check_existing=False); w, h = im.size
        ims.append(np.array(im.pixels[:], np.float32).reshape(h, w, 4)[::-1]); bpy.data.images.remove(im)
    h, w = ims[0].shape[:2]; rows = -(-len(ims) // cols); S = np.ones((rows * h, cols * w, 4), np.float32)
    for i, a in enumerate(ims):
        S[(i // cols) * h:(i // cols + 1) * h, (i % cols) * w:(i % cols + 1) * w] = a
    im = bpy.data.images.new(name, cols * w, rows * h); im.pixels.foreach_set(S[::-1].ravel()); im.file_format = 'PNG'; im.filepath_raw = os.path.join(OUT, name + '.png'); im.save()
    for f in files:
        os.remove(f)
    print('SHEET', name, im.size[:])


C0 = (0, 0, 97)
if not A or 'clay' in A:
    V = [('front', 0, 0), ('side', -90, 0), ('rear', 180, 0), ('top', 0, 89.9), ('threequarter', -142, 14), ('threequarter_front', 38, 14)]
    sheet([shoot(f'_clay_{n}', (1000, 1000), dict(target=C0, az=az, el=el, dist=1500, lens=100, ortho=250), clay=True) for n, az, el in V], 'T01_Clay_Orthographic', 3)
if not A or 'poses' in A:
    P = [('relaxed', {}, C0, 38), ('worn', dict(flex=1, tilt_L=worn, tilt_R=worn), (0, 0, 88), 0), ('extended', dict(extend_L=25, extend_R=25, tilt_L=-9.8, tilt_R=-9.8), (0, 0, 88), 0),
         ('flat', dict(swivel_L=90, swivel_R=90, tilt_L=4.5, tilt_R=4.5, extend_L=0, extend_R=0), C0, 180), ('cushion_off', dict(cushion_R=1), (0, 0, 90), 24), ('exploded', dict(explode_R=1, only='R'), (-76, 0, 47), -151)]
    sheet([shoot(f'_pose_{n}', (1000, 1000), dict(target=t, az=az, el=12, dist=1500, lens={'worn': 175, 'exploded': 122}.get(n, 190)), pose=p) for n, p, t, az in P], 'T02_Mechanical_Configurations', 3)
