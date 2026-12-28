"""Write stand-alone component files for close-up work, cut from the master.

    blender -b blender/scenes/AUREL_H1_master.blend -P scripts/assembly/export_component.py

Result: blender/components/AUREL_H1_driver.blend and AUREL_H1_cushion.blend, each with its
own scene, parts at their assembled position relative to the cup.
"""
import os
import bpy

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
OUT = os.path.join(ROOT, 'blender', 'components')
os.makedirs(OUT, exist_ok=True)
SETS = {'driver': ('Driver_Diaphragm_R', 'Driver_VoiceCoil_R', 'Driver_Basket_R', 'Driver_Magnet_R', 'Driver_Leads_R'),
        'cushion': ('Cushion_Leather_R', 'Cushion_Binding_R', 'Cushion_Stitches_R', 'Cushion_Backing_R', 'Cushion_Foam_R')}
for name, objs in SETS.items():
    sc = bpy.data.scenes.new(f'AUREL_H1_{name}')
    sc.unit_settings.system, sc.unit_settings.length_unit = 'METRIC', 'MILLIMETERS'
    sc['aurel_edition'], sc['aurel_far'] = 0.0, 0.0
    sc.render.engine = 'CYCLES'
    c = bpy.data.collections.new(f'AUREL_{name}')
    sc.collection.children.link(c)
    for n in objs:
        s = bpy.data.objects[n]
        o = bpy.data.objects.new(n[:-2], s.data)
        o.location = s.location
        for m in s.modifiers:
            k = o.modifiers.new(m.name, m.type)
            if m.type == 'SUBSURF':
                k.levels, k.render_levels = m.levels, m.render_levels
        c.objects.link(o)
    f = os.path.join(OUT, f'AUREL_H1_{name}.blend')
    bpy.data.libraries.write(f, {sc}, path_remap='NONE', compress=True)
    print(f'COMPONENT {name} {os.path.getsize(f) / 1e6:.1f} MB')
