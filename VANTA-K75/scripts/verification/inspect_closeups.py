"""Close-up contact sheets for visual QA. Reads the master file, never saves it.

    blender -b master.blend -P scripts/verification/inspect_closeups.py -- --set exterior --out dir
Sets: exterior, underside, stack, switch, section, board
"""
import argparse
import math
import os
import sys
import numpy as np
import bpy

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
import config as C
from geometry import layout as L
from lighting import studio

ap = argparse.ArgumentParser()
ap.add_argument('--set', default='exterior')
ap.add_argument('--out', default=os.path.join(ROOT, 'renders', 'previews'))
ap.add_argument('--samples', type=int, default=20)
ap.add_argument('--w', type=int, default=640)
ap.add_argument('--h', type=int, default=400)
ap.add_argument('--only', default='')
a = ap.parse_args(sys.argv[sys.argv.index('--') + 1:])

pr = bpy.context.preferences.addons['cycles'].preferences
pr.compute_device_type = 'HIP'; pr.get_devices()
for d in pr.devices:
    d.use = d.type == 'HIP'

prod = bpy.data.collections['VANTA_K75']
sc, li, ca = studio.new_scene('90_Inspect', prod, (a.w, a.h), a.samples)
sc.cycles.adaptive_threshold = .05
sc.world = studio.world('W_Inspect', (.35, .35, .355))
root = bpy.data.objects['VANTA_K75_ROOT']
K = L.BY_ID
W = C.deck_to_world


def key(kid, w=0.0):
    return W(K[kid]['x'], K[kid]['u'], w)


def cam(name, target, az, el, dist, lens=85, ortho=None, clip=None):
    o = studio.camera(ca, name, studio.polar(target, az, el, dist), target, lens, ortho)
    if clip:
        o.data.clip_start = clip * C.UNIT
    return o


sx, su = L.status_cell()
usb = W(C.USB_X, C.USB_MOUTH_U, C.USB_W)
light = lambda n, az, el, lv, t=(0, 0, 15), s=(700, 400), d=800: studio.softbox(li, n, studio.polar(t, az, el, d), t, s, lv)
views, explode = [], 0.0
if a.set == 'exterior':
    light('A', 215, 45, 5); light('B', 330, 30, 4); light('C', 95, 25, 4)
    views = [cam('wordmark', (132, -69, 14.5), 22, 12, 150), cam('status', W(sx, su, 9), 25, 42, 95), cam('usb', usb, 200, 18, 75),
             cam('rear', (-60, 69, 16), 208, 24, 420), cam('corner', (150, -58, 20), 40, 30, 130), cam('space', key('Space', 12), 12, 28, 230)]
elif a.set == 'underside':
    light('A', 215, -45, 5); light('B', 330, -30, 4); light('C', 95, -25, 4)
    views = [cam('foot', (128, -56, 1), 30, -40, 130), cam('screw', (155.8, -62.4, 2), 35, -52, 45), cam('idplate', (0, 0, 1.6), 0.01, -80, 235),
             cam('usb_low', usb, 215, -20, 110)]
elif a.set == 'stack':
    explode = 1.0
    light('A', 215, 40, 5, s=(1100, 800), d=1100); light('B', 330, 25, 4, s=(1100, 800), d=1100); light('C', 95, 15, 4, s=(1100, 800), d=1100); light('D', 20, -35, 3, s=(1100, 800), d=1100)
    c = (0, 0, 50)
    views = [cam('ex_front', c, 28, 16, 1350), cam('ex_rear', c, 205, 20, 1350), cam('ex_side', c, 90, 4, 1250), cam('ex_low', c, 30, -24, 1350)]
elif a.set == 'section':
    x, y, z = key('G')
    sc.render.engine = 'BLENDER_WORKBENCH'
    sh = sc.display.shading
    sh.light, sh.color_type, sh.show_cavity, sh.cavity_type = 'STUDIO', 'MATERIAL', True, 'BOTH'
    sc.display.render_aa = '16'
    # the near clip plane cuts the model exactly through the chosen axis
    views = [cam('sec_x', (x, y, z + 2), 0, 0, 200, ortho=46, clip=200), cam('sec_y', (x, y, z + 2), 90, 0, 400, ortho=46, clip=400),
             cam('sec_full', (K['J']['x'], 0, 20), 90, 0, 400, ortho=146, clip=400), cam('sec_gasket', (112.0, 58, 20), 90, 0, 300, ortho=34, clip=300),
             cam('sec_stab', (K['Enter']['x'] - 11.938, K['Enter']['u'], 22), 90, 0, 400, ortho=46, clip=400), cam('sec_usb', (C.USB_X, 58, 12), 90, 0, 400, ortho=34, clip=400)]
elif a.set == 'stab':
    e = key('Enter', 2)
    for n in ('Enter', 'Quote', 'Semicolon', 'RShift', 'Slash', 'Up', 'Period', 'BracketR', 'Backslash', 'BracketL'):
        for o in [bpy.data.objects.get('CAP_' + n)]:
            if o:
                o.hide_render = True
                for ch in o.children: ch.hide_render = True
    for o in bpy.data.objects:
        if o.name.startswith('SW_Enter'): o.hide_render = False
    light('A', 215, 45, 5); light('B', 330, 45, 5); light('C', 95, 35, 4)
    p = K['Enter']
    views = [cam('stab_front', W(p['x'], p['u'] - 4, 3), 14, 42, 120), cam('stab_macro', W(p['x'] - 11.9, p['u'] - 3, 2), 330, 40, 62)]
elif a.set == 'board':
    explode = 1.0
    light('A', 215, 45, 5); light('B', 330, 30, 4); light('C', 200, -45, 5); light('D', 20, -30, 4)
    p = lambda x, u: W(x, u, C.PCB_TOP - 20)
    for n in ('FOAM_Plate', 'FOAM_Case', 'HOUSING_Lower', 'PLATE_Aluminium'):
        bpy.data.objects[n].hide_render = True
    for o in bpy.data.collections['FASTENERS'].objects:
        o.hide_render = True
    views = [cam('pcb_top', p(-40, 0), 15, 55, 260), cam('pcb_macro', p(K['G']['x'], K['G']['u'] - 2), 20, 48, 60), cam('pcb_usb', p(-125, 52), 200, 40, 110),
             cam('pcb_under', p(-10, 10), 10, -60, 230)]
elif a.set == 'switch':
    # one switch and cap, pulled apart along its axis on a private copy
    prod_lc = sc.collection
    prod_lc.children.unlink(prod)
    tmp = bpy.data.collections.new('SWITCH_DEMO'); prod_lc.children.link(tmp)
    lay = {'Stem': 0, 'Magnet': 0, 'Spring': 0, 'UpperHousing': 0, 'LowerHousing': 0}
    def put(dx, off):
        for part, h in off.items():
            src = bpy.data.objects['SW_G_' + part]
            o = bpy.data.objects.new('D_' + part, src.data); tmp.objects.link(o)
            z = h + (SW0 if part == 'Spring' else 0)
            o.location = (dx * .001, 0, z * .001)
    from geometry.switch import SPRING
    SW0 = SPRING['h0']
    put(0, lay)
    put(26, {'LowerHousing': -12, 'Spring': 1, 'Magnet': 3, 'Stem': 14, 'UpperHousing': 24})
    light('A', 215, 45, 4, (0, 0, 0), (200, 160), 200); light('B', 330, 25, 3, (0, 0, 0), (200, 160), 200); light('C', 95, 20, 4, (0, 0, 0), (200, 160), 200)
    views = [cam('sw_front', (0, 0, 2.2), 30, 22, 52), cam('sw_top', (0, 0, 5), 200, 48, 48), cam('sw_exploded', (26, 0, 8), 28, 18, 118),
             cam('sw_under', (0, 0, -1), 25, -35, 52), cam('sw_stem_under', (26, 0, 18), 25, -32, 44), cam('sw_section', (0, 0, 1.5), 0, 0, 100, ortho=26, clip=100)]
if a.only:
    views = [v for v in views if v.name.split('.')[0] in a.only.split(',')]
root['explode'] = explode
root.update_tag()

tiles = []
for v in views:
    sc.camera = v
    f = os.path.join(a.out, '_tile.png')
    f = f.replace('_tile', '_tile_' + a.set)
    sc.render.filepath = f
    bpy.ops.render.render(scene=sc.name, write_still=True)
    im = bpy.data.images.load(f)
    px = np.empty(a.w * a.h * 4, np.float32); im.pixels.foreach_get(px)
    tiles.append(px.reshape(a.h, a.w, 4)); bpy.data.images.remove(im)
os.remove(f)
cols = 2 if len(tiles) > 1 else 1
rows = math.ceil(len(tiles) / cols)
sheet = np.zeros((rows * a.h, cols * a.w, 4), np.float32); sheet[..., 3] = 1
for i, t in enumerate(tiles):
    r, c = rows - 1 - i // cols, i % cols
    sheet[r * a.h:(r + 1) * a.h, c * a.w:(c + 1) * a.w] = t
out = bpy.data.images.new('sheet', cols * a.w, rows * a.h)
out.pixels.foreach_set(sheet.ravel()); out.file_format = 'PNG'
out.filepath_raw = os.path.join(a.out, f'sheet_{a.set}.png'); out.save()
print('SHEET', out.filepath_raw, [v.name for v in views])
