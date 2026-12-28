"""Build the complete AUREL H1 from nothing.

    blender -b --factory-startup -P scripts/assembly/build_master.py -- [--out file.blend] [--no-textile] [--no-internals]
"""
import argparse
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..'))
import bpy
import numpy as np
from mathutils import Matrix, Vector
import config as C
from config import UNIT
from geometry import shapes as S, earcup, cushion, headband, yoke, textile, controls
from geometry.meshlib import obj, curves
from articulation.rig import Rig, flex_modifier
from materials import library


def collections(sc):
    def mk(name, parent):
        c = bpy.data.collections.new(name)
        parent.children.link(c)
        return c
    top = mk('AUREL_H1', sc.collection)
    tree = {'HEADBAND': ('Structure', 'Textile', 'Padding', 'Adjustment'), 'YOKES': ('Left', 'Right'),
            'EARCUP_L': ('Housing', 'Faceplate', 'Cushion', 'Controls', 'Internal'),
            'EARCUP_R': ('Housing', 'Faceplate', 'Cushion', 'Controls', 'Internal'),
            'ACOUSTICS': (), 'ELECTRONICS': (), 'FASTENERS': (), 'ARTICULATION': ()}
    out = {'top': top}
    for k, subs in tree.items():
        out[k] = mk(k, top)
        for s in subs:
            out[f'{k}/{s}'] = mk(f'{k}_{s}', out[k])
    return out


def build(textiles=True, internals=True, log=print):
    t0 = time.time()
    sc = bpy.context.scene
    sc.unit_settings.system, sc.unit_settings.length_unit = 'METRIC', 'MILLIMETERS'
    sc['aurel_edition'], sc['aurel_far'] = 0.0, 0.0
    col = collections(sc)
    M = library.build()
    rig = Rig(col['ARTICULATION'])
    ch = S.chain()
    p0, p1 = rig.path, rig.open

    # --- headband ------------------------------------------------------------
    def flexed(name, fn, mats, coll, subsurf=0):
        me = fn(p0).build(name, mats, free=False, alt=fn(p1))
        o = obj(name, me, col[coll], rig.headband)
        flex_modifier(o, rig.root)
        return o
    flexed('Headband_Bow', headband.bow, [M['bow'], M['edge'], M['bow'], M['chassis']], 'HEADBAND/Structure')
    flexed('Headband_SpringCore', headband.spring, [M['recess']], 'HEADBAND/Structure')
    flexed('Headband_BandCore', lambda p: headband.band_core(p, inset=.10), [M['core']], 'HEADBAND/Padding')
    flexed('Headband_Piping', textile.piping, [M['leather']], 'HEADBAND/Textile')
    flexed('Headband_Clasps', headband.clasps, [M['yoke'], M['turned'], M['chassis']], 'HEADBAND/Structure')
    if textiles:
        a, b = textile.headband_weave(p0), textile.headband_weave(p1)
        w = curves('Headband_Weave', a[0], a[1], [M['yarn']], {'tone': a[2]}, alt=b[0])
        o = obj('Headband_Weave', w, col['HEADBAND/Textile'], rig.headband); flex_modifier(o, rig.root)
        a, b = textile.headband_fuzz(p0), textile.headband_fuzz(p1)
        w = curves('Headband_Fuzz', a[0], a[1], [M['yarn']], {'tone': a[2]}, alt=b[0])
        o = obj('Headband_Fuzz', w, col['HEADBAND/Textile'], rig.headband); flex_modifier(o, rig.root)
    log(f'headband {time.time() - t0:.1f}s')

    # --- both sides ----------------------------------------------------------
    for s, n in ((1, 'L'), (-1, 'R')):
        r = rig.L if s > 0 else rig.R
        E, Y = f'EARCUP_{n}', 'YOKES/Left' if s > 0 else 'YOKES/Right'
        lean = (0, s * ch['lean'], 0)
        c = rig.path.at(p0.S)[0] - rig.path.at(p0.S)[2] * C.SLIDER_R          # slider arc centre
        q = ch['pivot'] - c
        obj(f'Slider_{n}', yoke.slider(s).build(f'Slider_{n}', [M['housing'], M['edge'], M['blade'], M['accent']]),
            col['HEADBAND/Adjustment'], r['slider'], (s * q[0], 0, q[1]), lean)
        obj(f'Yoke_{n}', yoke.yoke(s).build(f'Yoke_{n}', [M['yoke']]), col[Y], r['swivel'], (0, 0, -C.BARREL_TOP))
        obj(f'YokePivots_{n}', yoke.pivots(s).build(f'YokePivots_{n}', [M['accent'], M['cap'], M['edge']]), col['FASTENERS'], r['swivel'], (0, 0, -C.BARREL_TOP))
        # shell
        part, info = earcup.housing(s)
        obj(f'Housing_{n}', part.build(f'Housing_{n}', [M['housing'], M['edge'], M['recess'], M['recess']]), col[f'{E}/Housing'], r['Housing'])
        fp = earcup.faceplate(s)
        fc = C.RIM_W
        fp.V = [v - np.array([s * fc, 0, 0]) for v in fp.V]
        obj(f'Faceplate_{n}', fp.build(f'Faceplate_{n}', [M['face'], M['edge'], M['recess']]), col[f'{E}/Faceplate'], r['Faceplate'], (s * fc, 0, 0))
        obj(f'FaceplatePosts_{n}', earcup.standoffs(s).build(f'FaceplatePosts_{n}', [M['recess']]), col[f'{E}/Faceplate'], r['Housing'])
        # cushion
        k = (s * C.CUSHION_SHIFT, 0, 0)
        o = obj(f'Cushion_Leather_{n}', cushion.leather(s).build(f'Cushion_Leather_{n}', [M['leather']], free=False), col[f'{E}/Cushion'], r['Cushion'], k)
        m = o.modifiers.new('Subdivision', 'SUBSURF'); m.levels, m.render_levels = 0, 1
        obj(f'Cushion_Binding_{n}', cushion.skirt(s).build(f'Cushion_Binding_{n}', [M['leather']], free=False), col[f'{E}/Cushion'], r['Cushion'], k)
        obj(f'Cushion_Stitches_{n}', cushion.stitches(s).build(f'Cushion_Stitches_{n}', [M['thread']], free=False), col[f'{E}/Cushion'], r['Cushion'], k)
        if textiles:
            a = textile.acoustic_weave(s)
            obj(f'AcousticCloth_{n}', curves(f'AcousticCloth_{n}', a[0], a[1], [M['acoustic']], {'tone': a[2]}), col['ACOUSTICS'], r['Mesh'])
        # controls
        from articulation.rig import drive, empty

        def control(name, key, mesh, mats, prop=None, travel=.45, rot=False):
            R, O = controls.frame(info[key], s)
            e = empty(f'RIG_{name}', col['ARTICULATION'], r['Housing'], O, Matrix(R).to_euler(), 3, 'SINGLE_ARROW')
            x = obj(name, mesh.build(name, mats), col[f'{E}/Controls'], e)
            if rot:
                drive(x, 'rotation_euler', 2, 'a * 0.0174532925', rig.root, a=prop)
            elif prop:
                drive(x, 'location', 2, f'-p * {travel * UNIT}', rig.root, p=prop)
            return x
        if s < 0:
            control('VolumeCrown', 'crown', controls.crown(), [M['knurl'], M['edge'], M['turned'], M['recess']], 'crown', rot=True)
            control('Key_Play', 'pill', controls.button('pill', info['pill'], s, 'play'), [M['key'], M['edge'], M['recess']], 'press_play')
            control('Key_Power', 'power', controls.button('dot', info['power'], s, 'pwr'), [M['key'], M['edge'], M['recess']], 'press_power')
            control('StatusLight', 'led', controls.led_lens(), [M['lens']])
            control('USB_C', 'usb', controls.usb_c(), [M['nickel'], M['tongue'], M['gold'], M['tongue']])
        else:
            control('Key_NoiseCancel', 'pill', controls.button('pill', info['pill'], s, 'anc'), [M['key'], M['edge'], M['recess']], 'press_anc')
        mm = bpy.data.meshes.get('MicInsert') or controls.mic_mesh().build('MicInsert', [M['micmesh']])
        for key in info:
            if key.startswith('mic'):
                R, O = controls.frame(info[key], s)
                obj(f'Mic_{n}_{key[4:]}', mm, col[f'{E}/Controls'], r['Housing'], O, Matrix(R).to_euler())
        if internals:
            from geometry import internals
            internals.assemble(s, n, r, col, M, rig, info)
        log(f'side {n} {time.time() - t0:.1f}s')
    bpy.context.view_layer.update()
    return rig, col


POSE_TEXT = '''# Applies the pose stored in the current scene to the headphones.
# Choose a photo scene at the top right, then press the Run button (or Alt+P) and F12.
# In the scene AUREL_H1 it restores the assembled default position.
import bpy, json, math

root = bpy.data.objects["AUREL_H1_ROOT"]
pose = json.loads(bpy.context.scene.get("pose", "{}"))
for key in list(root.keys()):
    ui = root.id_properties_ui(key).as_dict() if isinstance(root[key], (int, float)) else {}
    if "default" in ui and key != "worn_tilt":
        root[key] = float(pose.get(key, ui["default"]))
root.location = [v / 1000 for v in pose.get("location", (0, 0, 0))]
root.rotation_euler = [math.radians(v) for v in pose.get("rotation", (0, 0, 0))]
root.update_tag()
only = pose.get("only")
keep = set(bpy.data.objects["RIG_Cup_" + only].children_recursive) if only else None
for o in root.children_recursive:
    if o.type in {"MESH", "CURVES"}:
        o.hide_render = keep is not None and o not in keep
'''


def tidy(rig):
    """What a person sees when opening the file: the product at arm's length, helpers hidden, controls selected."""
    sc = bpy.data.scenes['AUREL_H1']
    bpy.context.window.scene = sc
    layer = sc.view_layers[0]
    for o in rig.root.children_recursive:
        if o.type == 'EMPTY' and o.name in layer.objects:
            o.hide_set(True, view_layer=layer)
    for o in layer.objects:
        o.select_set(False, view_layer=layer)
    rig.root.select_set(True, view_layer=layer)
    layer.objects.active = rig.root
    rig.root.empty_display_size = .006
    for scr in bpy.data.screens:
        for a in scr.areas:
            if a.type != 'VIEW_3D':
                continue
            v = a.spaces.active
            v.lens, v.clip_start, v.clip_end = 80, .002, 20
            v.shading.type, v.shading.color_type = 'SOLID', 'MATERIAL'
            v.overlay.show_floor = v.overlay.show_axis_x = v.overlay.show_axis_y = False
            r = v.region_3d
            r.view_perspective, r.view_distance, r.view_location = 'PERSP', .62, Vector((0, 0, .095))
            r.view_rotation = Vector((-.60, .77, .20)).to_track_quat('Z', 'Y')
    t = bpy.data.texts.new('AUREL apply pose')
    t.write(POSE_TEXT)


def save(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=path, compress=True)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=os.path.join(C.ROOT, 'blender', 'scenes', 'AUREL_H1_master.blend'))
    ap.add_argument('--no-textile', action='store_true')
    ap.add_argument('--no-internals', action='store_true')
    ap.add_argument('--no-shots', action='store_true')
    a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.name = 'AUREL_H1'
    rig, col = build(not a.no_textile, not a.no_internals)
    if not a.no_shots:
        try:
            from lighting import studio
            studio.build_all(col['top'])
        except ImportError as e:
            print('no shots yet:', e)
    tidy(rig)
    save(os.path.abspath(a.out))
    bad = [o.name for o in bpy.data.objects if o.type == 'MESH' and o.data.validate(verbose=False)]
    print('objects', len(bpy.data.objects), 'invalid meshes', bad)
    print('polygons', sum(len(m.polygons) for m in bpy.data.meshes), 'curve points', sum(len(h.points) for h in bpy.data.hair_curves))
    print(f'MASTER {time.time() - t0:.1f}s  {os.path.getsize(os.path.abspath(a.out)) / 1e6:.1f} MB')
