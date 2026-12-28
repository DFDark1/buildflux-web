"""Stand-alone master of the VANTA magnetic switch for extreme close-ups.

    blender -b --factory-startup -P scripts/assembly/build_switch.py

It uses the same mesh builders and materials as the keyboard, so both stay identical.
Controls on SWITCH_ROOT:  press_mm 0..3.8   explode 0..1   (no animation is created)
"""
import os
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))

import bpy
import config as C
from assembly.build import driver, prop, FONT_LETTER, FONT_WORD
from geometry import keycaps, layout as L, legends, meshlib as ML, switch as SW
from lighting import studio
from materials import library

# part: travel in mm at explode = 1
TRAVEL = dict(Cap=40, UpperHousing=26, Plunger=13, Spring=3, LowerHousing=0, LED=-9, Sensor=-9)


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    M = library.build()
    col = bpy.data.collections.new('VANTA_HE_SWITCH')
    bpy.context.scene.name = '00_Switch'
    bpy.context.scene.render.use_stamp_filename = False
    bpy.context.scene.collection.children.link(col)
    root = ML.empty('SWITCH_ROOT', col, size=6)
    prop(root, 'press_mm', 0.0, 0.0, C.TRAVEL, 'Key travel in millimetres')
    prop(root, 'explode', 0.0, 0.0, 1.0, 'Exploded view')
    lay = {}
    for n, d in TRAVEL.items():
        lay[n] = ML.empty('PART_' + n, col, root, size=2)
        if d:
            driver(lay[n], 'location', 2, f'e*{d * C.UNIT:.6f}', 'e', root, 'explode')

    def move(o, base=0.0):
        driver(o, 'location', 2, f'{base * C.UNIT:.6f}-p*0.001', 'p', root, 'press_mm')
        return o
    ML.new_object('LowerHousing', SW.lower_housing().to_mesh('SWITCH_LowerHousing', [M['nylon']]), col, lay['LowerHousing'])
    ML.new_object('UpperHousing', SW.upper_housing().to_mesh('SWITCH_UpperHousing', [M['pc']]), col, lay['UpperHousing'])
    pl = move(ML.empty('Plunger', col, lay['Plunger'], size=2))
    ML.new_object('Stem', SW.stem().to_mesh('SWITCH_Stem', [M['stem']]), col, pl)
    ML.new_object('Magnet', SW.magnet().to_mesh('SWITCH_Magnet', [M['nickel']]), col, pl)
    h0, h1 = SW.SPRING['h0'], SW.SPRING['h1']
    sp = ML.new_object('Spring', SW.spring().to_mesh('SWITCH_Spring', [M['steel']]), col, lay['Spring'], (0, 0, h0))
    driver(sp, 'scale', 2, f'1-p/{h1 - h0:.4f}', 'p', root, 'press_mm')
    ML.new_object('Hall_Sensor', SW.sensor().to_mesh('PCB_Hall_Sensor', [M['ic'], M['tin'], M['silk']]), col, lay['Sensor'], (0, 0, C.PCB_TOP + .03))
    ML.new_object('RGB_LED', SW.led().to_mesh('PCB_RGB_LED', [M['ceramic'], M['led'], M['tin']]), col, lay['LED'], (0, SW.LED_Y, C.PCB_TOP + .03))
    k = L.BY_ID['G']
    me, S = keycaps.build(k['width_u'], k['profile'], False)
    cap = move(ML.new_object('Keycap_G', me.to_mesh('Keycap_G', [M['alpha']], auto_normals=True, sharp_deg=44), col, lay['Cap'], (0, 0, C.CAP_SEAT)), C.CAP_SEAT)
    font = legends.LegendFont(FONT_LETTER, FONT_WORD)
    ML.new_object('Legend_G', legends.build('Legend_G', k['legend'], S, font, M['legend']), col, cap)

    sc, li, ca = studio.new_scene('01_Switch_Studio', col, res=(1600, 2000), samples=384)
    sc.world = studio.world('World_Switch', (.012, .012, .0122))
    floor = studio.sweep(li, 'Backdrop_Switch', studio.surface('Studio_Switch', (.028, .0283, .029), .5, .3), z=-26, back=260, radius=400)
    t = (0, 0, 12)
    studio.exclude(studio.softbox(li, 'Key', studio.polar(t, 238, 38, 300), t, (200, 200), 9.0, fade=('x', .3, 1)), floor)
    studio.exclude(studio.softbox(li, 'Fill', studio.polar(t, 72, 18, 300), t, (110, 260), 6.0, fade=('y', .2, 1)), floor)
    studio.softbox(li, 'Front', studio.polar(t, 8, 30, 320), t, (200, 80), 2.5)
    # seen through the clear shell: gives the polycarbonate its bright edges
    studio.exclude(studio.softbox(li, 'Back', studio.polar(t, 196, 12, 300), t, (120, 240), 7.0, fade=('c', .1, 1)), floor)
    studio.softbox(li, 'Backdrop_Glow', (0, 40, 260), (0, 330, 10), (320, 320), 9.0, fade=('c', 0, 1))
    studio.camera(ca, 'CAM_Switch_Closed', studio.polar((0, 0, 4), 28, 22, 240), (0, 0, 4), lens=130, fstop=32, focus=(0, -7, 6))
    sc.camera = studio.camera(ca, 'CAM_Switch_Exploded', studio.polar((0, 0, 16), 30, 14, 410), (0, 0, 16), lens=130)
    studio.viewports((0, 0, 4), 28, 22, 85, near=2)
    bpy.context.view_layer.objects.active = root
    root.select_set(True)
    for m in [m for m in bpy.data.meshes if not m.users]:
        bpy.data.meshes.remove(m)
    for f in [f for f in bpy.data.fonts if f.filepath != '<builtin>']:
        bpy.data.fonts.remove(f)
    for m in [m for m in bpy.data.materials if not m.users]:
        bpy.data.materials.remove(m)


if __name__ == '__main__':
    out = os.path.join(ROOT, 'blender', 'components', 'VANTA_HE_switch.blend')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    build()
    bpy.ops.wm.save_as_mainfile(filepath=out, compress=True)
    print('SAVED', out, round(os.path.getsize(out) / 1e6, 2), 'MB', len(bpy.data.meshes), 'meshes')
